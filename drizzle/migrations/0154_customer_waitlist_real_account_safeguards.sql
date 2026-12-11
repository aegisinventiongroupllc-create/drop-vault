CREATE TABLE public.disposable_email_domains (
  domain text PRIMARY KEY CHECK (domain = lower(domain) AND domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  added_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.disposable_email_domains TO authenticated;
GRANT ALL ON public.disposable_email_domains TO service_role;
ALTER TABLE public.disposable_email_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY disposable_domains_admin_read ON public.disposable_email_domains FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));

INSERT INTO public.disposable_email_domains(domain) VALUES
('orcagator.com'),('mailinator.com'),('guerrillamail.com'),('guerrillamail.net'),('guerrillamail.org'),('guerrillamail.biz'),('guerrillamail.de'),('guerrillamailblock.com'),('sharklasers.com'),('grr.la'),
('10minutemail.com'),('10minutemail.net'),('temp-mail.org'),('temp-mail.io'),('tempmail.com'),('tempmail.net'),('tempmailo.com'),('tempail.com'),('tempmailaddress.com'),('tempinbox.com'),
('tempr.email'),('throwawaymail.com'),('yopmail.com'),('yopmail.fr'),('yopmail.net'),('trashmail.com'),('trashmail.net'),('trashmail.de'),('getnada.com'),('nada.email'),
('dispostable.com'),('maildrop.cc'),('mailnesia.com'),('mintemail.com'),('fakeinbox.com'),('emailondeck.com'),('mohmal.com'),('moakt.com'),('tmpmail.org'),('tmpmail.net'),
('mailcatch.com'),('spamgourmet.com'),('mytemp.email'),('burnermail.io'),('discard.email'),('spam4.me'),('inboxkitten.com'),('mail.tm'),('mail.gw'),('minuteinbox.com'),
('1secmail.com'),('1secmail.net'),('1secmail.org'),('emailfake.com'),('fakemail.net'),('mailpoof.com'),('luxusmail.org'),('harakirimail.com'),('mailsac.com'),('getairmail.com'),
('crazymailing.com'),('dropmail.me'),('eyepaste.com'),('mailexpire.com'),('incognitomail.org'),('jetable.org'),('spambox.us'),('trbvm.com'),('wegwerfmail.de'),('wegwerfmail.net'),
('zetmail.com'),('fakemailgenerator.com'),('mailtemp.info'),('tempmail.plus'),('emailtemporanea.net');

CREATE FUNCTION public.email_is_disposable(_email text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
 SELECT EXISTS(SELECT 1 FROM public.disposable_email_domains d WHERE lower(split_part(coalesce(_email,''),'@',2)) = d.domain OR lower(split_part(coalesce(_email,''),'@',2)) LIKE '%.' || d.domain);
$function$;
REVOKE EXECUTE ON FUNCTION public.email_is_disposable(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_is_disposable(text) TO service_role;

CREATE FUNCTION public.customer_waitlist_flag(_user uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
 SELECT CASE
  WHEN NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=_user) THEN 'account_removed'
  WHEN EXISTS(SELECT 1 FROM public.account_bans b WHERE b.user_id=_user) THEN 'banned'
  WHEN NOT public.has_role(_user,'customer') THEN 'not_customer'
  WHEN EXISTS(SELECT 1 FROM auth.users u WHERE u.id=_user AND (u.email IS NULL OR u.email_confirmed_at IS NULL OR coalesce(u.is_anonymous,false))) THEN 'email_unconfirmed'
  WHEN EXISTS(SELECT 1 FROM auth.users u WHERE u.id=_user AND public.email_is_disposable(u.email)) THEN 'disposable_email'
  ELSE NULL END;
$function$;
REVOKE EXECUTE ON FUNCTION public.customer_waitlist_flag(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_waitlist_flag(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.my_customer_launch_waitlist(_action text DEFAULT 'status'::text, _country text DEFAULT NULL::text, _language text DEFAULT 'en'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r public.customer_launch_waitlist; flag text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'customer') THEN RAISE EXCEPTION 'Customer account required' USING ERRCODE='42501'; END IF;
 IF _action='join' THEN
  IF now() >= '2027-01-01T05:00:00Z'::timestamptz THEN RAISE EXCEPTION 'Pre-launch joining has closed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.customer_launch_waitlist WHERE user_id=auth.uid()) THEN
   flag := public.customer_waitlist_flag(auth.uid());
   IF flag='email_unconfirmed' THEN RAISE EXCEPTION 'Confirmed email required before joining'; END IF;
   IF flag='disposable_email' THEN RAISE EXCEPTION 'Permanent email address required before joining'; END IF;
  END IF;
  INSERT INTO public.customer_launch_waitlist(user_id,country,language) VALUES(auth.uid(),upper(_country),lower(_language)) ON CONFLICT(user_id) DO UPDATE SET country=excluded.country,language=excluded.language;
 ELSIF _action <> 'status' THEN RAISE EXCEPTION 'Invalid waiting-list action'; END IF;
 SELECT * INTO r FROM public.customer_launch_waitlist WHERE user_id=auth.uid();
 RETURN CASE WHEN r.user_id IS NULL THEN NULL ELSE jsonb_build_object('country',r.country,'language',r.language,'joined_at',r.joined_at) END;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_customer_launch_waitlist(_country text DEFAULT NULL::text, _offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator account required' USING ERRCODE='42501'; END IF;
 IF _offset<0 THEN RAISE EXCEPTION 'Invalid page'; END IF;
 RETURN (WITH w AS MATERIALIZED (SELECT l.user_id,l.country,l.language,l.joined_at,public.customer_waitlist_flag(l.user_id) AS flag FROM public.customer_launch_waitlist l)
 SELECT jsonb_build_object(
  'total',(SELECT count(*) FROM w WHERE flag IS NULL AND (_country IS NULL OR country=_country)),
  'countries',(SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT country,count(*) AS total FROM w WHERE flag IS NULL GROUP BY country ORDER BY count(*) DESC,country) x),
  'entries',(SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT w.user_id,p.email,w.country,w.language,w.joined_at FROM w LEFT JOIN public.profiles p ON p.user_id=w.user_id WHERE w.flag IS NULL AND (_country IS NULL OR w.country=_country) ORDER BY w.joined_at DESC,w.user_id LIMIT 50 OFFSET _offset) x),
  'flagged_total',(SELECT count(*) FROM w WHERE flag IS NOT NULL),
  'flagged',(SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (SELECT w.user_id,p.email,w.country,w.joined_at,w.flag AS reason FROM w LEFT JOIN public.profiles p ON p.user_id=w.user_id WHERE w.flag IS NOT NULL ORDER BY w.joined_at DESC,w.user_id LIMIT 50) x)));
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_customer_waitlist_campaign_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator account required' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('started',EXISTS(SELECT 1 FROM public.customer_waitlist_campaign),'total',(SELECT count(*) FROM public.customer_launch_waitlist w WHERE public.customer_waitlist_flag(w.user_id) IS NULL),'sent',(SELECT count(*) FROM public.customer_waitlist_delivery WHERE state='sent'),'failed',(SELECT count(*) FROM public.customer_waitlist_delivery WHERE state IN ('failed','suppressed','no_email')),'pending',(SELECT count(*) FROM public.customer_launch_waitlist w JOIN public.customer_waitlist_campaign c ON w.joined_at<=c.started_at LEFT JOIN public.customer_waitlist_delivery d ON d.user_id=w.user_id WHERE public.has_role(w.user_id,'customer') AND public.customer_waitlist_flag(w.user_id) IS NULL AND NOT EXISTS(SELECT 1 FROM public.entry_passes e WHERE e.user_id=w.user_id AND e.status='active' AND e.expires_at>now()) AND (d.user_id IS NULL OR d.state IN ('pending','sending'))));
 END $function$;

CREATE OR REPLACE FUNCTION public.customer_waitlist_campaign_batch()
 RETURNS TABLE(user_id uuid, email text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server authorization required' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(73662901);
 RETURN QUERY WITH candidates AS (
 SELECT w.user_id,p.email FROM public.customer_launch_waitlist w JOIN public.customer_waitlist_campaign c ON w.joined_at<=c.started_at LEFT JOIN public.profiles p ON p.user_id=w.user_id LEFT JOIN public.customer_waitlist_delivery d ON d.user_id=w.user_id
 WHERE public.has_role(w.user_id,'customer') AND public.customer_waitlist_flag(w.user_id) IS NULL AND NOT EXISTS(SELECT 1 FROM public.entry_passes e WHERE e.user_id=w.user_id AND e.status='active' AND e.expires_at>now()) AND (d.user_id IS NULL OR d.state='pending' OR (d.state='sending' AND d.attempted_at<now()-interval '5 minutes')) ORDER BY w.joined_at,w.user_id LIMIT 25
 ), claimed AS (INSERT INTO public.customer_waitlist_delivery(user_id,state,attempted_at) SELECT candidates.user_id,'sending',now() FROM candidates ON CONFLICT ON CONSTRAINT customer_waitlist_delivery_pkey DO UPDATE SET state='sending',attempted_at=now() RETURNING customer_waitlist_delivery.user_id)
 SELECT candidates.user_id,candidates.email FROM candidates JOIN claimed ON claimed.user_id=candidates.user_id;
 END $function$;