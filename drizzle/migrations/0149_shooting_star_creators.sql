CREATE TABLE public.shooting_star_creators (
  creator_id uuid PRIMARY KEY,
  picked_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.shooting_star_creators TO authenticated;
GRANT ALL ON public.shooting_star_creators TO service_role;
ALTER TABLE public.shooting_star_creators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read shooting stars" ON public.shooting_star_creators FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.creator_is_star_eligible(_creator uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _creator IS NOT NULL
    AND public.has_role(_creator, 'creator')
    AND EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _creator AND verification_status = 'approved')
    AND COALESCE((SELECT status = 'approved' AND reviewed_at IS NOT NULL AND reviewer_id IS NOT NULL AND identity_confirmed
                  FROM public.creator_verifications WHERE user_id = _creator ORDER BY submitted_at DESC, id DESC LIMIT 1), false)
    AND NOT EXISTS (SELECT 1 FROM public.account_bans WHERE user_id = _creator)
    AND NOT EXISTS (SELECT 1 FROM public.creator_consent_withdrawals WHERE creator_id = _creator)
$$;
REVOKE ALL ON FUNCTION public.creator_is_star_eligible(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creator_is_star_eligible(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_shooting_stars()
RETURNS TABLE(creator_id uuid, display_name text, country text, picked boolean, has_photo boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  RETURN QUERY
  SELECT p.user_id, p.display_name, p.country,
    EXISTS (SELECT 1 FROM public.shooting_star_creators s WHERE s.creator_id = p.user_id),
    EXISTS (SELECT 1 FROM public.creator_profile_photos c WHERE c.creator_id = p.user_id AND c.is_active AND public.content_is_cleared('creator-profile-photos', c.storage_path))
  FROM public.profiles p
  WHERE p.verification_status = 'approved' AND public.creator_is_star_eligible(p.user_id)
  ORDER BY p.verification_reviewed_at DESC NULLS LAST, p.created_at DESC
  LIMIT 500;
END $$;
REVOKE ALL ON FUNCTION public.admin_shooting_stars() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_shooting_stars() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_set_shooting_star(_creator uuid, _on boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF _creator IS NULL OR _on IS NULL THEN RAISE EXCEPTION 'Choose a creator'; END IF;
  IF _on THEN
    IF NOT public.creator_is_star_eligible(_creator) THEN RAISE EXCEPTION 'Only approved creators can be shooting stars'; END IF;
    INSERT INTO public.shooting_star_creators(creator_id, picked_by) VALUES (_creator, auth.uid()) ON CONFLICT (creator_id) DO NOTHING;
  ELSE
    DELETE FROM public.shooting_star_creators WHERE creator_id = _creator;
  END IF;
  RETURN _on;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_shooting_star(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_shooting_star(uuid, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.shooting_star_candidates(_country text DEFAULT NULL)
RETURNS TABLE(display_name text, country text, photo_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT p.display_name, p.country, c.storage_path
  FROM public.shooting_star_creators s
  JOIN public.profiles p ON p.user_id = s.creator_id
  JOIN public.creator_profile_photos c ON c.creator_id = s.creator_id AND c.is_active
  WHERE public.creator_is_star_eligible(s.creator_id)
    AND public.content_is_cleared('creator-profile-photos', c.storage_path)
    AND p.display_name ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$'
  ORDER BY (_country IS NOT NULL AND upper(p.country) = upper(_country)) DESC, random()
  LIMIT 12
$$;
REVOKE ALL ON FUNCTION public.shooting_star_candidates(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shooting_star_candidates(text) TO service_role;