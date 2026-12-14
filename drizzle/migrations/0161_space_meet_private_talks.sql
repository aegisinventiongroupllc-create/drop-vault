ALTER TABLE public.space_meet_presence
  ADD COLUMN hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN partner uuid,
  ADD COLUMN want uuid,
  ADD COLUMN want_at timestamptz;
CREATE INDEX space_meet_presence_want_idx ON public.space_meet_presence (want, want_at) WHERE want IS NOT NULL;
ALTER TABLE public.space_meet_messages ADD COLUMN to_id uuid;

-- Keeps a creator's talk honest: ends it when the other pilot has gone, then starts the next waiting fan in order.
CREATE OR REPLACE FUNCTION public.space_meet_advance(_creator uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _c public.space_meet_presence; _next uuid;
BEGIN
  SELECT * INTO _c FROM public.space_meet_presence WHERE user_id = _creator FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF _c.partner IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.space_meet_presence f
      WHERE f.user_id = _c.partner AND f.partner = _creator AND f.room = _c.room AND f.last_seen > now() - interval '20 seconds') THEN
    UPDATE public.space_meet_presence SET partner = NULL WHERE user_id = _c.partner AND partner = _creator;
    UPDATE public.space_meet_presence SET partner = NULL WHERE user_id = _creator;
    _c.partner := NULL;
  END IF;
  IF _c.partner IS NULL AND NOT _c.hidden AND _c.last_seen > now() - interval '20 seconds' THEN
    SELECT f.user_id INTO _next FROM public.space_meet_presence f
     WHERE f.want = _creator AND f.room = _c.room AND f.partner IS NULL AND f.last_seen > now() - interval '20 seconds'
       AND public.space_meet_allowed(f.user_id) AND public.space_meet_tags(f.user_id) && public.space_meet_tags(_creator)
     ORDER BY f.want_at, f.user_id LIMIT 1;
    IF _next IS NOT NULL THEN
      UPDATE public.space_meet_presence SET partner = _next WHERE user_id = _creator;
      UPDATE public.space_meet_presence SET partner = _creator, want = NULL, want_at = NULL WHERE user_id = _next;
    END IF;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.space_meet_advance(uuid) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.space_meet_sync(text, text, text, text, bigint);
CREATE OR REPLACE FUNCTION public.space_meet_sync(_room text, _handle text, _craft text, _look text, _after bigint, _hidden boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _tags text[]; _pilots jsonb; _messages jsonb; _creator boolean; _me public.space_meet_presence; _queue bigint := 0; _talk text;
BEGIN
  IF NOT public.space_meet_allowed(_uid) THEN RETURN jsonb_build_object('state', 'signin'); END IF;
  IF _room IS NULL OR _room !~ '^([A-Z]{2}|GLOBAL)$' OR _handle IS NULL OR _handle !~ '^[A-Z]{3,8}-[0-9]{2}$' OR _craft IS NULL OR _craft !~ '^[a-z]{2,16}$' THEN
    RETURN jsonb_build_object('state', 'invalid');
  END IF;
  _tags := public.space_meet_tags(_uid);
  IF cardinality(_tags) = 0 THEN RETURN jsonb_build_object('state', 'picks'); END IF;
  _creator := public.has_role(_uid, 'creator');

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
           'link', CASE WHEN p.is_creator THEN (SELECT pr.display_name FROM public.profiles pr WHERE pr.user_id = p.user_id AND pr.display_name ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$') END)
           ORDER BY (p.user_id = _uid) DESC, (p.user_id = _me.partner) DESC, p.is_creator DESC, p.handle), '[]'::jsonb)
    INTO _pilots
    FROM (SELECT s.*, public.has_role(s.user_id, 'creator') AS is_creator FROM public.space_meet_presence s
           WHERE s.room = _room AND s.last_seen > now() - interval '20 seconds' ORDER BY s.last_seen DESC LIMIT 40) p
   WHERE p.user_id = _uid OR p.user_id = _me.partner
      OR (NOT p.hidden AND public.space_meet_tags(p.user_id) && _tags AND public.space_meet_allowed(p.user_id));

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', m.id, 'handle', m.handle, 'look', m.look, 'kind', m.kind, 'body', m.body, 'at', m.created_at, 'mine', m.sender_id = _uid, 'private', m.to_id IS NOT NULL) ORDER BY m.id), '[]'::jsonb)
    INTO _messages
    FROM (SELECT * FROM public.space_meet_messages x
           WHERE x.room = _room AND x.id > COALESCE(_after, 0) AND x.created_at > now() - interval '15 minutes'
             AND ((x.to_id IS NULL AND NOT _creator AND (x.sender_id = _uid OR (public.space_meet_tags(x.sender_id) && _tags AND public.space_meet_allowed(x.sender_id))))
               OR (_me.partner IS NOT NULL AND ((x.sender_id = _uid AND x.to_id = _me.partner) OR (x.sender_id = _me.partner AND x.to_id = _uid))))
           ORDER BY x.id DESC LIMIT 50) m;

  RETURN jsonb_build_object('state', 'ok', 'creator', _creator, 'hidden', _me.hidden, 'talk', _talk, 'queue', _queue, 'pilots', _pilots, 'messages', _messages);
END $$;
REVOKE EXECUTE ON FUNCTION public.space_meet_sync(text, text, text, text, bigint, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.space_meet_sync(text, text, text, text, bigint, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.space_meet_send(_room text, _kind text, _body text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _here public.space_meet_presence; _text text; _to uuid; _creator boolean;
BEGIN
  IF NOT public.space_meet_allowed(_uid) OR cardinality(public.space_meet_tags(_uid)) = 0 THEN RETURN false; END IF;
  SELECT * INTO _here FROM public.space_meet_presence WHERE user_id = _uid AND room = _room AND last_seen > now() - interval '30 seconds';
  IF NOT FOUND THEN RETURN false; END IF;
  _creator := public.has_role(_uid, 'creator');
  -- Inside a talk the message goes only to the other pilot in it. A creator writes only inside a talk.
  IF _here.partner IS NOT NULL AND EXISTS (SELECT 1 FROM public.space_meet_presence f WHERE f.user_id = _here.partner AND f.partner = _uid AND f.room = _room AND f.last_seen > now() - interval '30 seconds') THEN
    _to := _here.partner;
  ELSIF _creator THEN RETURN false;
  END IF;

  IF _kind = 'emoji' THEN
    IF _body IS NULL OR _body NOT IN ('❤️', '😘', '🔥', '😂', '😏') THEN RETURN false; END IF;
    _text := _body;
  ELSIF _kind = 'text' THEN
    _text := btrim(regexp_replace(COALESCE(_body, ''), '[[:cntrl:]]', ' ', 'g'));
    IF char_length(_text) < 1 OR char_length(_text) > 280 OR _text ~* '(https?://|www\.)' THEN RETURN false; END IF;
  ELSIF _kind = 'link' THEN
    IF NOT _creator THEN RETURN false; END IF;
    SELECT p.display_name INTO _text FROM public.profiles p WHERE p.user_id = _uid AND p.display_name ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$';
    IF _text IS NULL THEN RETURN false; END IF;
  ELSE
    RETURN false;
  END IF;

  INSERT INTO public.space_meet_messages (room, sender_id, to_id, handle, look, kind, body) VALUES (_room, _uid, _to, _here.handle, _here.look, _kind, _text);
  DELETE FROM public.space_meet_messages WHERE created_at < now() - interval '1 day';
  DELETE FROM public.space_meet_presence WHERE last_seen < now() - interval '1 hour';
  RETURN true;
END $$;

-- A fan asks to talk with a visible creator stopped in the same space: they start at once when the creator is free, otherwise they join the line.
CREATE OR REPLACE FUNCTION public.space_meet_ask(_handle text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _here public.space_meet_presence; _target uuid;
BEGIN
  IF NOT public.space_meet_allowed(_uid) OR public.has_role(_uid, 'creator') THEN RETURN false; END IF;
  SELECT * INTO _here FROM public.space_meet_presence WHERE user_id = _uid AND last_seen > now() - interval '30 seconds';
  IF NOT FOUND OR _here.partner IS NOT NULL THEN RETURN false; END IF;
  SELECT c.user_id INTO _target FROM public.space_meet_presence c
   WHERE c.room = _here.room AND c.handle = _handle AND NOT c.hidden AND c.user_id <> _uid AND c.last_seen > now() - interval '20 seconds'
     AND public.has_role(c.user_id, 'creator') AND public.space_meet_allowed(c.user_id)
     AND public.space_meet_tags(c.user_id) && public.space_meet_tags(_uid)
   ORDER BY c.last_seen DESC LIMIT 1;
  IF _target IS NULL THEN RETURN false; END IF;
  UPDATE public.space_meet_presence SET want = _target, want_at = CASE WHEN want = _target THEN want_at ELSE now() END WHERE user_id = _uid;
  PERFORM public.space_meet_advance(_target);
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.space_meet_ask(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.space_meet_ask(text) TO authenticated, service_role;

-- Either pilot ends the talk, or a fan leaves the line. The creator's next waiting fan then starts.
CREATE OR REPLACE FUNCTION public.space_meet_end()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _other uuid;
BEGIN
  IF _uid IS NULL THEN RETURN; END IF;
  SELECT partner INTO _other FROM public.space_meet_presence WHERE user_id = _uid;
  IF _other IS NOT NULL THEN UPDATE public.space_meet_presence SET partner = NULL WHERE user_id = _other AND partner = _uid; END IF;
  UPDATE public.space_meet_presence SET partner = NULL, want = NULL, want_at = NULL WHERE user_id = _uid;
  IF public.has_role(_uid, 'creator') THEN PERFORM public.space_meet_advance(_uid);
  ELSIF _other IS NOT NULL THEN PERFORM public.space_meet_advance(_other); END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.space_meet_end() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.space_meet_end() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.space_meet_leave()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _other uuid;
BEGIN
  IF _uid IS NULL THEN RETURN; END IF;
  SELECT partner INTO _other FROM public.space_meet_presence WHERE user_id = _uid;
  IF _other IS NOT NULL THEN UPDATE public.space_meet_presence SET partner = NULL WHERE user_id = _other AND partner = _uid; END IF;
  DELETE FROM public.space_meet_presence WHERE user_id = _uid;
  IF _other IS NOT NULL AND public.has_role(_other, 'creator') THEN PERFORM public.space_meet_advance(_other); END IF;
END $$;