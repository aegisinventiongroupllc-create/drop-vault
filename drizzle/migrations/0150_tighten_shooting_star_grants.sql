REVOKE ALL ON public.shooting_star_creators FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.shooting_star_creators TO authenticated;
GRANT ALL ON public.shooting_star_creators TO service_role;