CREATE OR REPLACE FUNCTION public.display_name_available(_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND _name ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$'
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE lower(display_name) = lower(_name) AND user_id <> auth.uid()
    );
$$;
REVOKE ALL ON FUNCTION public.display_name_available(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.display_name_available(text) TO authenticated, service_role;