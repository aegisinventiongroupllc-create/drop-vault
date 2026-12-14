DROP POLICY IF EXISTS "Admins read space meeting reports" ON public.space_meet_reports;
REVOKE SELECT ON public.space_meet_reports FROM authenticated;