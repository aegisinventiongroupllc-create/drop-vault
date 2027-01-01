CREATE OR REPLACE FUNCTION public.block_banned_unlock()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF (TG_OP = 'INSERT' OR NEW.expires_at > OLD.expires_at) THEN
    IF EXISTS (SELECT 1 FROM public.account_bans WHERE user_id = NEW.customer_id) THEN
      RAISE EXCEPTION 'ACCOUNT_LOCKED';
    END IF;
    -- Adult content opens only to verified adults (owner rule, Jan 1, 2027); creators and administrators pass by role.
    IF NOT public.has_active_entry_pass(NEW.customer_id)
       AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = NEW.customer_id AND r.role IN ('admin','creator')) THEN
      RAISE EXCEPTION 'AGE_VERIFICATION_REQUIRED';
    END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.require_verified_adult_buyout()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_active_entry_pass(NEW.user_id)
     AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = NEW.user_id AND r.role IN ('admin','creator')) THEN
    RAISE EXCEPTION 'AGE_VERIFICATION_REQUIRED';
  END IF;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.require_verified_adult_buyout() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS buyout_requires_verified_adult ON public.user_permanent_library;
CREATE TRIGGER buyout_requires_verified_adult BEFORE INSERT ON public.user_permanent_library
  FOR EACH ROW EXECUTE FUNCTION public.require_verified_adult_buyout();