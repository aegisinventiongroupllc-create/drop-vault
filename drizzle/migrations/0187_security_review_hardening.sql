-- 1. Banned accounts never hold the administrator role.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT coalesce(EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=_user_id AND r.role=_role)
 AND NOT (_role='admin' AND EXISTS (SELECT 1 FROM public.account_bans b WHERE b.user_id=_user_id))
 AND (
 _user_id=auth.uid() OR auth.role()='service_role'
 OR (EXISTS (SELECT 1 FROM public.user_roles a WHERE a.user_id=auth.uid() AND a.role='admin')
     AND NOT EXISTS (SELECT 1 FROM public.account_bans b WHERE b.user_id=auth.uid()))
 OR (_role IN ('creator','customer') AND EXISTS (SELECT 1 FROM public.public_profiles p WHERE p.user_id=_user_id AND p.role=_role::text))
 ),false);
$function$;

-- 2. A creator counts for adult access only after a human approved their adult ID.
CREATE OR REPLACE FUNCTION public.creator_adult_approved(_uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT _uid IS NOT NULL
  AND (_uid = auth.uid() OR auth.role() = 'service_role')
  AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=_uid AND r.role='creator')
  AND NOT EXISTS (SELECT 1 FROM public.account_bans WHERE user_id=_uid)
  AND EXISTS (SELECT 1 FROM public.profiles WHERE user_id=_uid AND verification_status='approved')
  AND COALESCE((SELECT status='approved' AND reviewed_at IS NOT NULL AND reviewer_id IS NOT NULL AND identity_confirmed
      AND date_of_birth<=(current_date-interval '18 years')::date AND date_of_birth>=(current_date-interval '120 years')::date
    FROM public.creator_verifications WHERE user_id=_uid ORDER BY submitted_at DESC,id DESC LIMIT 1),false)
$function$;
REVOKE EXECUTE ON FUNCTION public.creator_adult_approved(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.creator_adult_approved(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_view_feed(_uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT auth.uid() IS NOT NULL AND _uid = auth.uid()
  AND NOT EXISTS(SELECT 1 FROM public.account_bans WHERE user_id = auth.uid())
  AND (public.has_role(auth.uid(),'admin') OR public.creator_adult_approved(auth.uid()) OR public.has_active_entry_pass(auth.uid()))
$function$;

ALTER POLICY "Pass holders creators and admins view teaser media" ON public.creator_media
  USING ((bucket = 'teasers'::text) AND (public.has_active_entry_pass((SELECT auth.uid())) OR public.creator_adult_approved((SELECT auth.uid())) OR public.has_role((SELECT auth.uid()), 'admin'::app_role)));

ALTER POLICY "Pass holders and creators read teaser files" ON storage.objects
  USING ((bucket_id = 'teasers'::text) AND (NOT public.caller_is_banned()) AND (public.has_active_entry_pass((SELECT auth.uid())) OR public.creator_adult_approved((SELECT auth.uid()))));

-- 3. Other members only see pictures of approved creators.
ALTER POLICY "View own or active creator profile photos" ON public.creator_profile_photos
  USING ((creator_id = (SELECT auth.uid()))
    OR (is_active = true AND EXISTS (SELECT 1 FROM public.public_profiles p WHERE p.user_id = creator_profile_photos.creator_id AND p.role = 'creator'))
    OR public.has_role((SELECT auth.uid()), 'admin'::app_role));

-- 4. A permanently purchased video file cannot be deleted or overwritten by its creator.
CREATE OR REPLACE FUNCTION public.vault_file_is_purchased(_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT EXISTS (SELECT 1 FROM public.creator_media m JOIN public.user_permanent_library l ON l.video_id = m.id
   WHERE m.bucket = 'vault' AND m.storage_path = _name)
$function$;
REVOKE EXECUTE ON FUNCTION public.vault_file_is_purchased(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vault_file_is_purchased(text) TO authenticated, service_role;

ALTER POLICY "Users can delete own vault files" ON storage.objects TO authenticated
  USING ((bucket_id = 'vault'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND NOT public.vault_file_is_purchased(name));
ALTER POLICY "Users can update own vault files" ON storage.objects TO authenticated
  USING ((bucket_id = 'vault'::text) AND ((auth.uid())::text = (storage.foldername(name))[1]) AND NOT public.vault_file_is_purchased(name));

-- 5. Profiles: suspended accounts cannot edit; the email always mirrors the sign-in email.
ALTER POLICY "Users can update own profile" ON public.profiles
  USING (((SELECT auth.uid()) = user_id) AND NOT (SELECT public.caller_is_banned()))
  WITH CHECK (((SELECT auth.uid()) = user_id) AND NOT (SELECT public.caller_is_banned()));

CREATE OR REPLACE FUNCTION public.pin_profile_email()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(),'') IN ('anon','authenticated') THEN
    NEW.email := coalesce((SELECT lower(u.email) FROM auth.users u WHERE u.id = NEW.user_id),
                          CASE WHEN TG_OP = 'UPDATE' THEN OLD.email ELSE NEW.email END);
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.pin_profile_email() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pin_profile_email ON public.profiles;
CREATE TRIGGER pin_profile_email BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.pin_profile_email();

-- 6. Rows written by visitors and members always carry the real submission time.
CREATE OR REPLACE FUNCTION public.pin_client_row_times()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(),'') IN ('anon','authenticated') THEN
    NEW.created_at := now();
    IF TG_TABLE_NAME = 'activity_logs' THEN
      NEW.activity_date := (now() AT TIME ZONE 'UTC')::date;
    ELSIF TG_TABLE_NAME = 'dmca_requests' THEN
      NEW.status := 'pending'; NEW.reviewer_id := NULL; NEW.reviewed_at := NULL; NEW.admin_notes := NULL; NEW.updated_at := now();
    ELSIF TG_TABLE_NAME = 'legal_consents' THEN
      -- A consent record belongs to the signed-in account; a signed-out one names nobody.
      IF auth.uid() IS NOT NULL THEN
        NEW.user_id := auth.uid();
        NEW.email := lower(auth.jwt()->>'email');
        NEW.username := (SELECT p.display_name FROM public.profiles p WHERE p.user_id = auth.uid());
      ELSE
        NEW.user_id := NULL; NEW.email := NULL; NEW.username := NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.pin_client_row_times() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS pin_client_row_times ON public.creator_hearts;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.creator_hearts FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();
DROP TRIGGER IF EXISTS pin_client_row_times ON public.feed_post_likes;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.feed_post_likes FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();
DROP TRIGGER IF EXISTS pin_client_row_times ON public.feed_post_comments;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.feed_post_comments FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();
DROP TRIGGER IF EXISTS pin_client_row_times ON public.creator_comments;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.creator_comments FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();
DROP TRIGGER IF EXISTS pin_client_row_times ON public.fan_messages;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.fan_messages FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();
DROP TRIGGER IF EXISTS pin_client_row_times ON public.activity_logs;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.activity_logs FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();
DROP TRIGGER IF EXISTS pin_client_row_times ON public.legal_consents;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.legal_consents FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();
DROP TRIGGER IF EXISTS pin_client_row_times ON public.dmca_requests;
CREATE TRIGGER pin_client_row_times BEFORE INSERT ON public.dmca_requests FOR EACH ROW EXECUTE FUNCTION public.pin_client_row_times();

-- 7. Interest requests: signed-in accounts only, real time, real email, once per person and keyword per day.
ALTER POLICY "Submit valid market demand" ON public.market_demand TO authenticated;
REVOKE INSERT ON public.market_demand FROM anon;

CREATE OR REPLACE FUNCTION public.pin_market_demand()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(),'') IN ('anon','authenticated') THEN
    IF auth.uid() IS NULL THEN RETURN NULL; END IF;
    NEW.created_at := now();
    NEW.search_count := 1;
    NEW.keyword := lower(btrim(NEW.keyword));
    NEW.user_email := coalesce((SELECT lower(u.email) FROM auth.users u WHERE u.id = auth.uid()), auth.uid()::text);
    IF EXISTS (SELECT 1 FROM public.market_demand d WHERE d.user_email = NEW.user_email AND d.keyword = NEW.keyword AND d.created_at > now() - interval '24 hours') THEN
      RETURN NULL;
    END IF;
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.pin_market_demand() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS pin_market_demand ON public.market_demand;
CREATE TRIGGER pin_market_demand BEFORE INSERT ON public.market_demand
  FOR EACH ROW EXECUTE FUNCTION public.pin_market_demand();
CREATE INDEX IF NOT EXISTS market_demand_email_keyword_idx ON public.market_demand (user_email, keyword, created_at DESC);