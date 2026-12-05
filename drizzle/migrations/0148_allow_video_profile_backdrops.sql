DROP POLICY "Owner backdrop uploads" ON storage.objects;
CREATE POLICY "Owner backdrop uploads" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'profile-backdrops'
  AND (storage.foldername(name))[1] = (auth.uid())::text
  AND name ~ '^[0-9a-f-]{36}/backdrop-[0-9a-f-]{36}\.(jpg|mp4)$'
  AND ((NOT public.has_role(auth.uid(), 'creator'::public.app_role)) OR public.can_upload_creator_media(auth.uid()))
);

CREATE OR REPLACE FUNCTION public.set_my_profile_backdrop(_design text DEFAULT NULL::text, _path text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF _design IS NOT NULL AND _design NOT IN ('beach','gaming','cars','spring','summer','autumn','winter','satin','cluster','deepfield','milkyway','blueMeteor','crescent','cosmicGold','violetWorld','celestialStorm','goldenMoon') THEN RAISE EXCEPTION 'Unknown design'; END IF;
 IF _path IS NOT NULL THEN
  IF _design IS NOT NULL OR split_part(_path,'/',1)<>u::text OR _path !~ '^[0-9a-f-]{36}/backdrop-[0-9a-f-]{36}\.(jpg|mp4)$' THEN RAISE EXCEPTION 'Invalid owned image'; END IF;
  IF public.has_role(u,'creator') AND NOT public.can_upload_creator_media(u) THEN RAISE EXCEPTION 'Creator identity approval required'; END IF;
  IF NOT EXISTS(
    SELECT 1 FROM storage.objects
    WHERE bucket_id='profile-backdrops' AND name=_path AND owner_id=u::text
      AND (
        (_path ~ '\.jpg$' AND metadata->>'mimetype'='image/jpeg' AND (metadata->>'size')::bigint BETWEEN 1 AND 5242880)
        OR (_path ~ '\.mp4$' AND metadata->>'mimetype'='video/mp4' AND (metadata->>'size')::bigint BETWEEN 1 AND 15728640)
      )
  ) THEN RAISE EXCEPTION 'Upload a valid owned photo or video first'; END IF;
 END IF;
 INSERT INTO public.profile_backdrop_settings(user_id,design_id,upload_path) VALUES(u,_design,_path) ON CONFLICT(user_id) DO UPDATE SET design_id=EXCLUDED.design_id,upload_path=EXCLUDED.upload_path,updated_at=now();
END $function$;