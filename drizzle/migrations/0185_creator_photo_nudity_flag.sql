ALTER TABLE public.creator_profile_photos
  ADD COLUMN IF NOT EXISTS shows_nudity boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS nudity_set_by_admin boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.guard_creator_photo_nudity()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ BEGIN
 IF auth.role() = 'service_role' OR (auth.uid() IS NOT NULL AND public.has_role(auth.uid(),'admin')) THEN RETURN NEW; END IF;
 IF TG_OP = 'INSERT' THEN NEW.nudity_set_by_admin := false; RETURN NEW; END IF;
 NEW.nudity_set_by_admin := OLD.nudity_set_by_admin;
 IF OLD.nudity_set_by_admin THEN NEW.shows_nudity := OLD.shows_nudity; END IF;
 RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS guard_creator_photo_nudity ON public.creator_profile_photos;
CREATE TRIGGER guard_creator_photo_nudity BEFORE INSERT OR UPDATE ON public.creator_profile_photos
 FOR EACH ROW EXECUTE FUNCTION public.guard_creator_photo_nudity();

CREATE OR REPLACE FUNCTION public.creator_photo_shows_nudity(_path text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$ SELECT EXISTS(SELECT 1 FROM public.creator_profile_photos c WHERE c.storage_path = _path AND c.shows_nudity) $function$;
REVOKE ALL ON FUNCTION public.creator_photo_shows_nudity(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.creator_photo_shows_nudity(text) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Nudity portraits need a verified adult" ON public.creator_profile_photos;
CREATE POLICY "Nudity portraits need a verified adult" ON public.creator_profile_photos AS RESTRICTIVE FOR SELECT TO authenticated
 USING (NOT shows_nudity OR creator_id = (SELECT auth.uid()) OR public.can_view_feed((SELECT auth.uid())));
DROP POLICY IF EXISTS "Signed-out visitors never get nudity portraits" ON public.creator_profile_photos;
CREATE POLICY "Signed-out visitors never get nudity portraits" ON public.creator_profile_photos AS RESTRICTIVE FOR SELECT TO anon
 USING (NOT shows_nudity);

DROP POLICY IF EXISTS "Nudity portrait files need a verified adult" ON storage.objects;
CREATE POLICY "Nudity portrait files need a verified adult" ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
 USING (bucket_id <> 'creator-profile-photos'
   OR owner_id = (SELECT auth.uid())::text
   OR public.can_view_feed((SELECT auth.uid()))
   OR NOT public.creator_photo_shows_nudity(name));
DROP POLICY IF EXISTS "Signed-out visitors never get nudity portrait files" ON storage.objects;
CREATE POLICY "Signed-out visitors never get nudity portrait files" ON storage.objects AS RESTRICTIVE FOR SELECT TO anon
 USING (bucket_id <> 'creator-profile-photos' OR NOT public.creator_photo_shows_nudity(name));

CREATE OR REPLACE FUNCTION public.admin_set_creator_photo_nudity(_creator uuid, _shows boolean)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE n integer; BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator account required' USING ERRCODE='42501'; END IF;
 UPDATE public.creator_profile_photos SET shows_nudity = _shows, nudity_set_by_admin = _shows WHERE creator_id = _creator;
 GET DIAGNOSTICS n = ROW_COUNT;
 RETURN n;
END $function$;
REVOKE ALL ON FUNCTION public.admin_set_creator_photo_nudity(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_creator_photo_nudity(uuid, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.shooting_star_candidates(_country text DEFAULT NULL::text)
 RETURNS TABLE(display_name text, country text, photo_path text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT p.display_name, p.country, c.storage_path
  FROM public.shooting_star_creators s
  JOIN public.profiles p ON p.user_id = s.creator_id
  JOIN public.creator_profile_photos c ON c.creator_id = s.creator_id AND c.is_active AND NOT c.shows_nudity
  WHERE public.creator_is_star_eligible(s.creator_id)
    AND public.content_is_cleared('creator-profile-photos', c.storage_path)
    AND p.display_name ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$'
  ORDER BY (_country IS NOT NULL AND upper(p.country) = upper(_country)) DESC, random()
  LIMIT 12
$function$;

CREATE OR REPLACE FUNCTION public.shooting_star_photo(_handle text)
 RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT c.storage_path
  FROM public.shooting_star_creators s
  JOIN public.profiles p ON p.user_id = s.creator_id
  JOIN public.creator_profile_photos c ON c.creator_id = s.creator_id AND c.is_active AND NOT c.shows_nudity
  WHERE p.display_name = _handle
    AND _handle ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$'
    AND public.creator_is_star_eligible(s.creator_id)
    AND public.content_is_cleared('creator-profile-photos', c.storage_path)
  ORDER BY s.creator_id
  LIMIT 1
$function$;