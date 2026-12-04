ALTER TABLE public.dtt_identity_reviews ADD COLUMN IF NOT EXISTS real_person_confirmed_at timestamptz;
COMMENT ON COLUMN public.dtt_identity_reviews.real_person_confirmed_at IS 'When the creator attested to being the real person shown in the evidence; null for customers and earlier submissions.';

CREATE OR REPLACE FUNCTION public.submit_dtt_identity(_audience text, _full_name text, _dob date, _front text, _back text, _selfie text, _face text, _expires date, _type text, _country text, _number text, _consent boolean, _real_person boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE result uuid; BEGIN
IF _audience='creator' AND NOT coalesce(_real_person,false) THEN RAISE EXCEPTION 'Real-person confirmation required'; END IF;
result:=public.submit_dtt_identity(_audience,_full_name,_dob,_front,_back,_selfie,_face,_expires,_type,_country,_number,_consent);
IF _audience='creator' THEN UPDATE public.dtt_identity_reviews SET real_person_confirmed_at=now() WHERE id=result AND user_id=auth.uid(); END IF;
RETURN result; END $function$;

REVOKE EXECUTE ON FUNCTION public.submit_dtt_identity(text,text,date,text,text,text,text,date,text,text,text,boolean,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_dtt_identity(text,text,date,text,text,text,text,date,text,text,text,boolean,boolean) TO authenticated, service_role;