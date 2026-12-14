CREATE OR REPLACE FUNCTION public.space_meet_is_creator(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _uid AND r.role = 'creator')
$$;
REVOKE EXECUTE ON FUNCTION public.space_meet_is_creator(uuid) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT pg_get_functiondef(p.oid) AS def FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace
              AND p.proname IN ('space_meet_tags', 'space_meet_sync', 'space_meet_send', 'space_meet_ask', 'space_meet_end', 'space_meet_leave')
  LOOP
    EXECUTE regexp_replace(f.def, 'public\.has_role\(([^,()]+), ''creator''\)', 'public.space_meet_is_creator(\1)', 'g');
  END LOOP;
END $$;