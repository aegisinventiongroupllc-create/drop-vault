CREATE FUNCTION public.my_customer_waitlist_eligibility() RETURNS text
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE flag text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 flag := public.customer_waitlist_flag(auth.uid());
 RETURN CASE WHEN flag IN ('email_unconfirmed','disposable_email') THEN flag ELSE NULL END;
END; $function$;
REVOKE EXECUTE ON FUNCTION public.my_customer_waitlist_eligibility() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_customer_waitlist_eligibility() TO authenticated, service_role;