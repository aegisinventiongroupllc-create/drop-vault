ALTER TABLE public.account_preferences
  ADD COLUMN pilot_bio text,
  ADD COLUMN pilot_interests text[] NOT NULL DEFAULT '{}',
  ADD COLUMN pilot_age_range text,
  ADD CONSTRAINT account_preferences_pilot_bio_ok CHECK (pilot_bio IS NULL OR (char_length(pilot_bio) BETWEEN 1 AND 160 AND pilot_bio !~* '(https?://|www\.)' AND pilot_bio !~ '[[:cntrl:]]')),
  ADD CONSTRAINT account_preferences_pilot_interests_ok CHECK (pilot_interests <@ ARRAY['gaming','music','fitness','travel','movies','sports','cars','food']::text[] AND cardinality(pilot_interests) <= 8 AND array_position(pilot_interests, NULL) IS NULL),
  ADD CONSTRAINT account_preferences_pilot_age_ok CHECK (pilot_age_range IS NULL OR pilot_age_range IN ('18-24','25-34','35-44','45-54','55+'));

CREATE OR REPLACE FUNCTION public.save_my_pilot_card(_bio text, _interests text[], _age text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _text text := NULLIF(btrim(regexp_replace(COALESCE(_bio, ''), '[[:cntrl:]]+', ' ', 'g')), '');
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'SIGN_IN_REQUIRED'; END IF;
  UPDATE public.account_preferences SET pilot_bio = _text,
    pilot_interests = COALESCE((SELECT array_agg(DISTINCT i ORDER BY i) FROM unnest(_interests) i), '{}'),
    pilot_age_range = NULLIF(_age, ''), updated_at = now()
  WHERE user_id = auth.uid();
  RETURN FOUND;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_my_pilot_card(text, text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_my_pilot_card(text, text[], text) TO authenticated;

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
