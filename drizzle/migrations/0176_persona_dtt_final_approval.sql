ALTER TABLE public.persona_inquiries
  ADD COLUMN dtt_decision text CHECK (dtt_decision IN ('approved','rejected')),
  ADD COLUMN dtt_reviewer_id uuid,
  ADD COLUMN dtt_reviewed_at timestamptz,
  ADD COLUMN dtt_notes text CHECK (dtt_notes IS NULL OR length(dtt_notes) <= 1000);
CREATE INDEX persona_inquiries_review_idx ON public.persona_inquiries (environment, status, checked_at);

CREATE FUNCTION public.reset_persona_dtt_decision() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
  IF NEW.inquiry_id IS DISTINCT FROM OLD.inquiry_id OR NEW.environment IS DISTINCT FROM OLD.environment THEN
    NEW.dtt_decision := NULL; NEW.dtt_reviewer_id := NULL; NEW.dtt_reviewed_at := NULL; NEW.dtt_notes := NULL;
  END IF;
  RETURN NEW; END $$;
CREATE TRIGGER persona_inquiries_reset_decision BEFORE UPDATE ON public.persona_inquiries FOR EACH ROW EXECUTE FUNCTION public.reset_persona_dtt_decision();

CREATE FUNCTION public.review_persona_check(_user uuid, _status text, _notes text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ DECLARE r public.persona_inquiries; BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator sign-in required'; END IF;
  IF _status NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Review unavailable'; END IF;
  IF length(coalesce(_notes,'')) > 1000 THEN RAISE EXCEPTION 'Notes too long'; END IF;
  SELECT * INTO r FROM public.persona_inquiries WHERE user_id = _user FOR UPDATE;
  IF NOT FOUND OR r.environment <> 'live' THEN RAISE EXCEPTION 'Review unavailable'; END IF;
  IF _status = 'approved' AND r.status <> 'approved' THEN RAISE EXCEPTION 'Persona has not passed this person'; END IF;
  IF _status = 'rejected' AND coalesce(length(trim(_notes)),0) = 0 THEN RAISE EXCEPTION 'Review reason required'; END IF;
  UPDATE public.persona_inquiries SET dtt_decision = _status, dtt_reviewer_id = auth.uid(), dtt_reviewed_at = now(), dtt_notes = nullif(trim(_notes),'') WHERE user_id = _user;
  INSERT INTO public.activity_logs(user_id,user_role,action_type,action_detail,metadata,activity_date)
    VALUES(auth.uid(),'admin','persona_dtt_decision','Recorded DTT final decision on a Persona check',jsonb_build_object('account',_user,'status',_status),current_date);
END $$;
REVOKE ALL ON FUNCTION public.review_persona_check(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_persona_check(uuid,text,text) TO authenticated, service_role;

CREATE FUNCTION public.persona_customer_approved(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.persona_inquiries i WHERE i.user_id = _user AND i.environment = 'live' AND i.status = 'approved'
      AND i.dtt_decision = 'approved' AND i.dtt_reviewer_id IS NOT NULL AND i.dtt_reviewed_at IS NOT NULL)
    AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id = _user AND r.role = 'creator') $$;
REVOKE ALL ON FUNCTION public.persona_customer_approved(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.persona_customer_approved(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.customer_identity_approved(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT (EXISTS(SELECT 1 FROM public.dtt_identity_reviews WHERE user_id=_user AND audience='customer' AND status='approved' AND identity_confirmed AND face_confirmed AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL AND document_expires_on>=current_date AND date_of_birth<=(current_date-interval '18 years')::date)
      OR public.persona_customer_approved(_user))
    AND NOT EXISTS(SELECT 1 FROM public.account_bans WHERE user_id=_user); $function$;