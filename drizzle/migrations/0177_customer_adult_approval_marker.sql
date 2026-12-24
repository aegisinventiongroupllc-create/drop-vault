CREATE TABLE public.customer_adult_approvals (
  user_id uuid PRIMARY KEY,
  approved_at timestamptz NOT NULL DEFAULT now(),
  approved_until date NOT NULL
);
GRANT ALL ON public.customer_adult_approvals TO service_role;
ALTER TABLE public.customer_adult_approvals ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.customer_adult_approvals IS 'Minimal kept marker of a customer adult approval after evidence deletion: account, approval time and expiry only. Service-only; no identity data.';

CREATE OR REPLACE FUNCTION public.finalize_customer_age_review(_id uuid, _encrypted text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE r public.dtt_identity_reviews; BEGIN
IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Service authorization required'; END IF;
IF _encrypted IS NULL OR length(_encrypted) NOT BETWEEN 32 AND 4096 THEN RAISE EXCEPTION 'Encrypted audit required'; END IF;
SELECT * INTO r FROM public.dtt_identity_reviews WHERE id=_id AND audience='customer' AND status IN ('approved','rejected') FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Final customer decision required'; END IF;
IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='dtt-identity-review' AND name IN(r.id_front_path,r.id_back_path,r.selfie_path,r.face_video_path)) THEN RAISE EXCEPTION 'Delete customer evidence before finalizing'; END IF;
IF r.status='approved' THEN
IF NOT r.face_confirmed OR NOT r.identity_confirmed OR r.reviewer_id IS NULL OR NOT public.has_role(r.reviewer_id,'admin') OR r.reviewed_at IS NULL OR r.document_expires_on<current_date OR r.date_of_birth>(current_date-interval '18 years')::date THEN RAISE EXCEPTION 'Human adult approval required'; END IF;
INSERT INTO public.customer_launch_waitlist(user_id,country,language) VALUES(r.user_id,r.country,'en') ON CONFLICT(user_id) DO NOTHING;
INSERT INTO public.customer_adult_approvals(user_id,approved_at,approved_until) VALUES(r.user_id,r.reviewed_at,r.document_expires_on) ON CONFLICT(user_id) DO UPDATE SET approved_at=EXCLUDED.approved_at, approved_until=EXCLUDED.approved_until;
ELSE
DELETE FROM public.customer_adult_approvals WHERE user_id=r.user_id;
END IF;
INSERT INTO public.customer_age_audits(user_id,encrypted_decision) VALUES(r.user_id,_encrypted) ON CONFLICT(user_id) DO UPDATE SET encrypted_decision=EXCLUDED.encrypted_decision;
DELETE FROM public.dtt_identity_reviews WHERE id=r.id AND audience='customer'; END $function$;

CREATE OR REPLACE FUNCTION public.customer_identity_approved(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT (EXISTS(SELECT 1 FROM public.dtt_identity_reviews WHERE user_id=_user AND audience='customer' AND status='approved' AND identity_confirmed AND face_confirmed AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL AND document_expires_on>=current_date AND date_of_birth<=(current_date-interval '18 years')::date)
      OR EXISTS(SELECT 1 FROM public.customer_adult_approvals a WHERE a.user_id=_user AND a.approved_until>=current_date)
      OR public.persona_customer_approved(_user))
    AND NOT EXISTS(SELECT 1 FROM public.account_bans WHERE user_id=_user); $function$;