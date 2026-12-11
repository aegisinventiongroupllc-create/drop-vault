REVOKE ALL ON public.disposable_email_domains FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.disposable_email_domains TO authenticated;