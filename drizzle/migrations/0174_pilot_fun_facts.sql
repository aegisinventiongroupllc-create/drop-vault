CREATE OR REPLACE FUNCTION public.pilot_facts_ok(_facts jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT jsonb_typeof(_facts) = 'object' AND NOT EXISTS (
    SELECT 1 FROM jsonb_each(_facts) f
    WHERE f.key NOT IN ('game','since','snack','song','talent') OR jsonb_typeof(f.value) <> 'string'
       OR char_length(f.value #>> '{}') NOT BETWEEN 1 AND 40 OR (f.value #>> '{}') ~* '(https?://|www\.)' OR (f.value #>> '{}') ~ '[[:cntrl:]]')
$$;

ALTER TABLE public.account_preferences
  ADD COLUMN pilot_facts jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD CONSTRAINT account_preferences_pilot_facts_ok CHECK (public.pilot_facts_ok(pilot_facts));
COMMENT ON COLUMN public.account_preferences.pilot_facts IS 'Game fun facts the member chose to share with fans and creators they meet in DTT Space Galaxy.';

CREATE OR REPLACE FUNCTION public.save_my_pilot_facts(_facts jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _clean jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'SIGN_IN_REQUIRED'; END IF;
  IF _facts IS NULL OR jsonb_typeof(_facts) <> 'object' THEN RETURN false; END IF;
  SELECT COALESCE(jsonb_object_agg(f.key, f.text), '{}'::jsonb) INTO _clean
    FROM (SELECT e.key, btrim(regexp_replace(e.value #>> '{}', '[[:cntrl:]]+', ' ', 'g')) AS text
            FROM jsonb_each(_facts) e WHERE jsonb_typeof(e.value) = 'string') f
   WHERE f.text <> '';
  IF NOT public.pilot_facts_ok(_clean) THEN RETURN false; END IF;
  UPDATE public.account_preferences SET pilot_facts = _clean, updated_at = now() WHERE user_id = auth.uid();
  RETURN FOUND;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_my_pilot_facts(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_my_pilot_facts(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.space_meet_sync(_room text, _handle text, _craft text, _look text, _after bigint, _hidden boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _uid uuid := auth.uid(); _tags text[]; _pilots jsonb; _messages jsonb; _creator boolean; _me public.space_meet_presence; _queue bigint := 0; _talk text;
BEGIN
  IF NOT public.space_meet_account_ok(_uid) THEN RETURN jsonb_build_object('state', 'signin'); END IF;
  IF NOT public.space_meet_allowed(_uid) THEN RETURN jsonb_build_object('state', 'verify'); END IF;
  IF _room IS NULL OR _room !~ '^([A-Z]{2}|GLOBAL)$' OR _handle IS NULL OR _handle !~ '^[A-Z]{3,8}-[0-9]{2}$' OR _craft IS NULL OR _craft !~ '^[a-z]{2,16}$' THEN
    RETURN jsonb_build_object('state', 'invalid');
  END IF;
  _tags := public.space_meet_tags(_uid);
  IF cardinality(_tags) = 0 THEN RETURN jsonb_build_object('state', 'picks'); END IF;
  _creator := public.space_meet_is_creator(_uid);

  INSERT INTO public.space_meet_presence (user_id, room, handle, craft, look, hidden, last_seen)
  VALUES (_uid, _room, _handle, _craft, CASE WHEN _look IN ('girl','boy') THEN _look END, _creator AND COALESCE(_hidden, false), now())
  ON CONFLICT (user_id) DO UPDATE SET
    partner = CASE WHEN public.space_meet_presence.room = EXCLUDED.room THEN public.space_meet_presence.partner END,
    want = CASE WHEN public.space_meet_presence.room = EXCLUDED.room THEN public.space_meet_presence.want END,
    want_at = CASE WHEN public.space_meet_presence.room = EXCLUDED.room THEN public.space_meet_presence.want_at END,
    room = EXCLUDED.room, handle = EXCLUDED.handle, craft = EXCLUDED.craft, look = EXCLUDED.look, hidden = EXCLUDED.hidden, last_seen = now();

  SELECT * INTO _me FROM public.space_meet_presence WHERE user_id = _uid;
  IF _creator THEN PERFORM public.space_meet_advance(_uid);
  ELSE
    IF _me.partner IS NOT NULL THEN PERFORM public.space_meet_advance(_me.partner); END IF;
    IF _me.want IS NOT NULL THEN PERFORM public.space_meet_advance(_me.want); END IF;
  END IF;
  SELECT * INTO _me FROM public.space_meet_presence WHERE user_id = _uid;
  IF _me.partner IS NOT NULL THEN SELECT handle INTO _talk FROM public.space_meet_presence WHERE user_id = _me.partner; END IF;
  IF _creator THEN
    SELECT count(*) INTO _queue FROM public.space_meet_presence q WHERE q.want = _uid AND q.room = _room AND q.last_seen > now() - interval '20 seconds';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('handle', p.handle, 'craft', p.craft, 'look', p.look, 'creator', p.is_creator, 'me', p.user_id = _uid,
           'busy', p.is_creator AND p.partner IS NOT NULL, 'partner', p.user_id = _me.partner, 'waiting', p.user_id = _me.want,
           'place', CASE WHEN p.user_id = _me.want THEN (SELECT count(*) FROM public.space_meet_presence q
               WHERE q.want = p.user_id AND q.room = _room AND q.last_seen > now() - interval '20 seconds' AND (q.want_at, q.user_id) <= (_me.want_at, _uid)) END,
           'about', CASE WHEN NOT p.is_creator AND (_creator OR p.user_id = _uid) THEN (SELECT jsonb_build_object('bio', a.pilot_bio, 'interests', a.pilot_interests, 'age', a.pilot_age_range) FROM public.account_preferences a WHERE a.user_id = p.user_id) END,
           'facts', (SELECT f.pilot_facts FROM public.account_preferences f WHERE f.user_id = p.user_id),
           'link', CASE WHEN p.is_creator THEN (SELECT pr.display_name FROM public.profiles pr WHERE pr.user_id = p.user_id AND pr.display_name ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$') END)
           ORDER BY (p.user_id = _uid) DESC, (p.user_id = _me.partner) DESC, p.is_creator DESC, p.handle), '[]'::jsonb)
    INTO _pilots
    FROM (SELECT s.*, public.space_meet_is_creator(s.user_id) AS is_creator FROM public.space_meet_presence s
           WHERE s.room = _room AND s.last_seen > now() - interval '20 seconds' ORDER BY s.last_seen DESC LIMIT 40) p
   WHERE p.user_id = _uid OR p.user_id = _me.partner
      OR (NOT p.hidden AND public.space_meet_tags(p.user_id) && _tags AND public.space_meet_visible(_uid, p.user_id));

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', m.id, 'handle', m.handle, 'look', m.look, 'kind', m.kind, 'body', m.body, 'at', m.created_at, 'mine', m.sender_id = _uid, 'private', m.to_id IS NOT NULL) ORDER BY m.id), '[]'::jsonb)
    INTO _messages
    FROM (SELECT * FROM public.space_meet_messages x
           WHERE x.room = _room AND x.id > COALESCE(_after, 0) AND x.created_at > now() - interval '15 minutes'
             AND ((x.to_id IS NULL AND NOT _creator AND (x.sender_id = _uid OR (public.space_meet_tags(x.sender_id) && _tags AND public.space_meet_visible(_uid, x.sender_id))))
               OR (_me.partner IS NOT NULL AND ((x.sender_id = _uid AND x.to_id = _me.partner) OR (x.sender_id = _me.partner AND x.to_id = _uid))))
           ORDER BY x.id DESC LIMIT 50) m;

  RETURN jsonb_build_object('state', 'ok', 'creator', _creator, 'hidden', _me.hidden, 'talk', _talk, 'queue', _queue, 'pilots', _pilots, 'messages', _messages);
END $function$;
