CREATE OR REPLACE FUNCTION public.admin_lift_ban(_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin required'; END IF;
  IF _user_id IS NULL OR _user_id = auth.uid() THEN
    RAISE EXCEPTION 'Another administrator must review a ban on your own account';
  END IF;
  DELETE FROM public.account_bans WHERE user_id = _user_id;
  RETURN true;
END $function$;