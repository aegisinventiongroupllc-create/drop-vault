CREATE OR REPLACE FUNCTION public.start_customer_waitlist_campaign(_actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR NOT public.has_role(_actor,'admin') THEN RAISE EXCEPTION 'Administrator authorization required' USING ERRCODE='42501'; END IF;
 RAISE EXCEPTION 'Payment invitations are retired: customer entry is free';
 END $function$;