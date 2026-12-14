CREATE TABLE public.space_meet_blocks (
  blocker_id uuid NOT NULL,
  blocked_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE INDEX space_meet_blocks_blocked_idx ON public.space_meet_blocks (blocked_id, blocker_id);
GRANT ALL ON public.space_meet_blocks TO service_role;
ALTER TABLE public.space_meet_blocks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.space_meet_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reporter_id uuid NOT NULL,
  reported_id uuid NOT NULL,
  room text NOT NULL,
  handle text NOT NULL,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX space_meet_reports_reported_idx ON public.space_meet_reports (reported_id, created_at DESC);
CREATE INDEX space_meet_reports_created_idx ON public.space_meet_reports (created_at DESC);
GRANT SELECT ON public.space_meet_reports TO authenticated;
GRANT ALL ON public.space_meet_reports TO service_role;
ALTER TABLE public.space_meet_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read space meeting reports" ON public.space_meet_reports FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

-- A usable account: signed in, confirmed email, not banned.
CREATE OR REPLACE FUNCTION public.space_meet_account_ok(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _uid IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.account_bans b WHERE b.user_id = _uid)
    AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _uid AND u.email_confirmed_at IS NOT NULL)
$$;
REVOKE EXECUTE ON FUNCTION public.space_meet_account_ok(uuid) FROM PUBLIC, anon, authenticated;

-- May meet others: a usable account that DTT has verified. Creators need an approved creator check, fans an approved adult identity check.
CREATE OR REPLACE FUNCTION public.space_meet_allowed(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.space_meet_account_ok(_uid) AND (
    EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _uid AND r.role = 'admin')
    OR (public.space_meet_is_creator(_uid)
        AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = _uid AND p.verification_status = 'approved')
        AND COALESCE((SELECT v.status = 'approved' AND v.reviewed_at IS NOT NULL AND v.reviewer_id IS NOT NULL AND v.identity_confirmed
                        FROM public.creator_verifications v WHERE v.user_id = _uid ORDER BY v.submitted_at DESC, v.id DESC LIMIT 1), false)
        AND NOT EXISTS (SELECT 1 FROM public.creator_consent_withdrawals w WHERE w.creator_id = _uid))
    OR (NOT public.space_meet_is_creator(_uid) AND public.customer_identity_approved(_uid)))
$$;

-- Another pilot may be shown to the viewer: verified, and neither has blocked the other.
CREATE OR REPLACE FUNCTION public.space_meet_visible(_viewer uuid, _other uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.space_meet_allowed(_other)
    AND NOT EXISTS (SELECT 1 FROM public.space_meet_blocks b
                     WHERE (b.blocker_id = _viewer AND b.blocked_id = _other) OR (b.blocker_id = _other AND b.blocked_id = _viewer))
$$;
REVOKE EXECUTE ON FUNCTION public.space_meet_visible(uuid, uuid) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE f record; body text;
BEGIN
  FOR f IN SELECT p.proname, pg_get_functiondef(p.oid) AS def FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('space_meet_sync', 'space_meet_advance', 'space_meet_ask')
  LOOP
    body := f.def;
    IF f.proname = 'space_meet_sync' THEN
      body := replace(body, 'IF NOT public.space_meet_allowed(_uid) THEN RETURN jsonb_build_object(''state'', ''signin''); END IF;',
        'IF NOT public.space_meet_account_ok(_uid) THEN RETURN jsonb_build_object(''state'', ''signin''); END IF;' || E'\n  ' ||
        'IF NOT public.space_meet_allowed(_uid) THEN RETURN jsonb_build_object(''state'', ''verify''); END IF;');
      body := replace(body, 'public.space_meet_allowed(p.user_id)', 'public.space_meet_visible(_uid, p.user_id)');
      body := replace(body, 'public.space_meet_allowed(x.sender_id)', 'public.space_meet_visible(_uid, x.sender_id)');
    ELSIF f.proname = 'space_meet_advance' THEN
      body := replace(body, 'public.space_meet_allowed(f.user_id)', 'public.space_meet_visible(_creator, f.user_id)');
    ELSE
      body := replace(body, 'public.space_meet_allowed(c.user_id)', 'public.space_meet_visible(_uid, c.user_id)');
    END IF;
    IF body = f.def THEN RAISE EXCEPTION 'space meet function % was not updated', f.proname; END IF;
    EXECUTE body;
  END LOOP;
END $$;

-- Block another pilot stopped in the same space and file a report for the administrators.
CREATE OR REPLACE FUNCTION public.space_meet_report(_handle text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _here public.space_meet_presence; _target uuid; _said jsonb;
BEGIN
  IF NOT public.space_meet_allowed(_uid) THEN RETURN false; END IF;
  SELECT * INTO _here FROM public.space_meet_presence WHERE user_id = _uid AND last_seen > now() - interval '60 seconds';
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT c.user_id INTO _target FROM public.space_meet_presence c
   WHERE c.room = _here.room AND c.handle = _handle AND c.user_id <> _uid AND c.last_seen > now() - interval '15 minutes'
   ORDER BY (c.user_id = _here.partner) DESC, c.last_seen DESC LIMIT 1;
  IF _target IS NULL THEN RETURN false; END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('kind', m.kind, 'body', m.body, 'at', m.created_at) ORDER BY m.id), '[]'::jsonb) INTO _said
    FROM (SELECT * FROM public.space_meet_messages x
           WHERE x.room = _here.room AND x.sender_id = _target AND x.created_at > now() - interval '15 minutes' AND (x.to_id IS NULL OR x.to_id = _uid)
           ORDER BY x.id DESC LIMIT 30) m;
  INSERT INTO public.space_meet_reports (reporter_id, reported_id, room, handle, messages) VALUES (_uid, _target, _here.room, _handle, _said);
  INSERT INTO public.space_meet_blocks (blocker_id, blocked_id) VALUES (_uid, _target) ON CONFLICT DO NOTHING;

  UPDATE public.space_meet_presence SET partner = NULL WHERE (user_id = _uid AND partner = _target) OR (user_id = _target AND partner = _uid);
  UPDATE public.space_meet_presence SET want = NULL, want_at = NULL WHERE (user_id = _uid AND want = _target) OR (user_id = _target AND want = _uid);
  IF public.space_meet_is_creator(_uid) THEN PERFORM public.space_meet_advance(_uid); END IF;
  IF public.space_meet_is_creator(_target) THEN PERFORM public.space_meet_advance(_target); END IF;
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.space_meet_report(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.space_meet_report(text) TO authenticated, service_role;