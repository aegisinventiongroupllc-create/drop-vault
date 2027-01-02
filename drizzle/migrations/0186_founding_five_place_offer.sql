CREATE OR REPLACE FUNCTION public.claim_founding_slot(_creator_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _c text; _s text; _slot integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('founding-creator:' || _creator_id::text));
  IF EXISTS (SELECT 1 FROM public.founding_creators WHERE creator_id=_creator_id) THEN RETURN; END IF;
  SELECT v.residence_country,p.vault_side INTO _c,_s
  FROM public.creator_verifications v JOIN public.profiles p ON p.user_id=v.user_id
  WHERE v.user_id=_creator_id AND v.status='approved' AND v.identity_confirmed
    AND v.residence_id_confirmed AND v.residence_reviewed_by IS NOT NULL
    AND v.residence_reviewed_at IS NOT NULL AND v.document_expires_on>=current_date
    AND p.verification_status='approved' AND public.has_role(_creator_id,'creator')
    AND cardinality(p.content_labels)>0
    AND p.content_labels <@ ARRAY['dance','twerking','fitness','cosplay','solo','multiple-performers','non-explicit','penis-visible','vulva-visible','no-genitals-visible']::text[]
    AND array_position(p.content_labels,NULL) IS NULL
  ORDER BY v.reviewed_at DESC,v.id LIMIT 1;
  IF _c IS NULL OR _c !~ '^[A-Z]{2}$' OR _s IS NULL OR _s NOT IN ('women','men','trans_women','trans_men') THEN RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founding:' || _c || ':' || _s));
  IF (SELECT count(*) FROM public.founding_creators WHERE country=_c AND vault_side=_s)>=5 THEN RETURN; END IF;
  SELECT n INTO _slot FROM generate_series(1,5) n
    WHERE NOT EXISTS (SELECT 1 FROM public.founding_creators f WHERE f.country=_c AND f.vault_side=_s AND f.slot=n)
    ORDER BY n LIMIT 1;
  IF _slot IS NULL THEN RETURN; END IF;
  INSERT INTO public.founding_creators(creator_id,country,vault_side,slot,split_creator,split_platform,ends_at)
  VALUES (
    _creator_id,_c,_s,_slot,
    CASE WHEN _slot=1 THEN 100 ELSE 91 END,
    CASE WHEN _slot=1 THEN 0 ELSE 9 END,
    CASE WHEN _slot=1 THEN now()+interval '1 year' ELSE '9999-12-31 00:00:00+00'::timestamptz END
  ) ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.claim_founding_slot(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_founding_slot(uuid) TO service_role;
COMMENT ON FUNCTION public.claim_founding_slot(uuid) IS 'Server-only verified onboarding: five founding places per country and category. New place 1 receives 100% for one year then 95/5 for life; places 2-5 receive 91/9 for life. Existing awards are never rewritten or reallocated.';