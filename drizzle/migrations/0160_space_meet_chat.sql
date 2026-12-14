CREATE TABLE public.space_meet_presence (
  user_id uuid PRIMARY KEY,
  room text NOT NULL,
  handle text NOT NULL,
  craft text NOT NULL,
  look text,
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX space_meet_presence_room_idx ON public.space_meet_presence (room, last_seen DESC);
GRANT ALL ON public.space_meet_presence TO service_role;
ALTER TABLE public.space_meet_presence ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.space_meet_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room text NOT NULL,
  sender_id uuid NOT NULL,
  handle text NOT NULL,
  look text,
  kind text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX space_meet_messages_room_idx ON public.space_meet_messages (room, id);
CREATE INDEX space_meet_messages_created_idx ON public.space_meet_messages (created_at);
GRANT ALL ON public.space_meet_messages TO service_role;
ALTER TABLE public.space_meet_messages ENABLE ROW LEVEL SECURITY;

-- What a member is here for: a creator's own category, or the categories a fan picked. Empty means nothing chosen yet.
CREATE OR REPLACE FUNCTION public.space_meet_tags(_uid uuid)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN public.has_role(_uid, 'creator') THEN
    COALESCE((SELECT ARRAY[p.vault_side] FROM public.profiles p WHERE p.user_id = _uid AND p.vault_side IN ('women','men','trans_women','trans_men')), '{}'::text[])
  ELSE
    COALESCE((SELECT CASE WHEN a.content_categories IS NOT NULL THEN a.content_categories
        WHEN a.customer_preference = 'both' THEN ARRAY['women','men']
        WHEN a.customer_preference IN ('women','men','trans_women','trans_men') THEN ARRAY[a.customer_preference]
        ELSE '{}'::text[] END
      FROM public.account_preferences a WHERE a.user_id = _uid), '{}'::text[])
  END
$$;
REVOKE EXECUTE ON FUNCTION public.space_meet_tags(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.space_meet_allowed(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _uid IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.account_bans b WHERE b.user_id = _uid)
    AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _uid AND u.email_confirmed_at IS NOT NULL)
$$;
REVOKE EXECUTE ON FUNCTION public.space_meet_allowed(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.space_meet_sync(_room text, _handle text, _craft text, _look text, _after bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _tags text[]; _pilots jsonb; _messages jsonb;
BEGIN
  IF NOT public.space_meet_allowed(_uid) THEN RETURN jsonb_build_object('state', 'signin'); END IF;
  IF _room IS NULL OR _room !~ '^([A-Z]{2}|GLOBAL)$' OR _handle IS NULL OR _handle !~ '^[A-Z]{3,8}-[0-9]{2}$' OR _craft IS NULL OR _craft !~ '^[a-z]{2,16}$' THEN
    RETURN jsonb_build_object('state', 'invalid');
  END IF;
  _tags := public.space_meet_tags(_uid);
  IF cardinality(_tags) = 0 THEN RETURN jsonb_build_object('state', 'picks'); END IF;

  INSERT INTO public.space_meet_presence (user_id, room, handle, craft, look, last_seen)
  VALUES (_uid, _room, _handle, _craft, CASE WHEN _look IN ('girl','boy') THEN _look END, now())
  ON CONFLICT (user_id) DO UPDATE SET room = EXCLUDED.room, handle = EXCLUDED.handle, craft = EXCLUDED.craft, look = EXCLUDED.look, last_seen = now();

  SELECT COALESCE(jsonb_agg(jsonb_build_object('handle', p.handle, 'craft', p.craft, 'look', p.look, 'creator', public.has_role(p.user_id, 'creator'), 'me', p.user_id = _uid)
           ORDER BY (p.user_id = _uid) DESC, p.handle), '[]'::jsonb)
    INTO _pilots
    FROM (SELECT * FROM public.space_meet_presence WHERE room = _room AND last_seen > now() - interval '20 seconds' ORDER BY last_seen DESC LIMIT 40) p
   WHERE p.user_id = _uid OR (public.space_meet_tags(p.user_id) && _tags AND public.space_meet_allowed(p.user_id));

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', m.id, 'handle', m.handle, 'look', m.look, 'kind', m.kind, 'body', m.body, 'at', m.created_at, 'mine', m.sender_id = _uid) ORDER BY m.id), '[]'::jsonb)
    INTO _messages
    FROM (SELECT * FROM public.space_meet_messages x
           WHERE x.room = _room AND x.id > COALESCE(_after, 0) AND x.created_at > now() - interval '15 minutes'
             AND (x.sender_id = _uid OR (public.space_meet_tags(x.sender_id) && _tags AND public.space_meet_allowed(x.sender_id)))
           ORDER BY x.id DESC LIMIT 50) m;

  RETURN jsonb_build_object('state', 'ok', 'creator', public.has_role(_uid, 'creator'), 'pilots', _pilots, 'messages', _messages);
END $$;
REVOKE EXECUTE ON FUNCTION public.space_meet_sync(text, text, text, text, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.space_meet_sync(text, text, text, text, bigint) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.space_meet_send(_room text, _kind text, _body text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _here public.space_meet_presence; _text text;
BEGIN
  IF NOT public.space_meet_allowed(_uid) OR cardinality(public.space_meet_tags(_uid)) = 0 THEN RETURN false; END IF;
  -- Only a pilot who is stopped in this room right now can write there, under the handle they are showing.
  SELECT * INTO _here FROM public.space_meet_presence WHERE user_id = _uid AND room = _room AND last_seen > now() - interval '30 seconds';
  IF NOT FOUND THEN RETURN false; END IF;

  IF _kind = 'emoji' THEN
    IF _body IS NULL OR _body NOT IN ('❤️', '😘', '🔥', '😂', '😏') THEN RETURN false; END IF;
    _text := _body;
  ELSIF _kind = 'text' THEN
    _text := btrim(regexp_replace(COALESCE(_body, ''), '[[:cntrl:]]', ' ', 'g'));
    IF char_length(_text) < 1 OR char_length(_text) > 280 OR _text ~* '(https?://|www\.)' THEN RETURN false; END IF;
  ELSIF _kind = 'link' THEN
    -- A creator can only ever share their own page; the handle comes from their saved profile, never from the request.
    IF NOT public.has_role(_uid, 'creator') THEN RETURN false; END IF;
    SELECT p.display_name INTO _text FROM public.profiles p WHERE p.user_id = _uid AND p.display_name ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$';
    IF _text IS NULL THEN RETURN false; END IF;
  ELSE
    RETURN false;
  END IF;

  INSERT INTO public.space_meet_messages (room, sender_id, handle, look, kind, body) VALUES (_room, _uid, _here.handle, _here.look, _kind, _text);
  DELETE FROM public.space_meet_messages WHERE created_at < now() - interval '1 day';
  DELETE FROM public.space_meet_presence WHERE last_seen < now() - interval '1 hour';
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.space_meet_send(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.space_meet_send(text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.space_meet_leave()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  DELETE FROM public.space_meet_presence WHERE user_id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.space_meet_leave() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.space_meet_leave() TO authenticated, service_role;