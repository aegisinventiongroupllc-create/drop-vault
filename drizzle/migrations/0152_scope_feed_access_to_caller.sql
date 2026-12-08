CREATE OR REPLACE FUNCTION public.can_view_feed(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT auth.uid() IS NOT NULL AND _uid = auth.uid()
  AND NOT EXISTS(SELECT 1 FROM public.account_bans WHERE user_id = auth.uid())
  AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'creator') OR public.has_active_entry_pass(auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.can_view_feed(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_view_feed(uuid) TO authenticated, service_role;