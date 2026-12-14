CREATE OR REPLACE FUNCTION public.get_feed_posts(_country text, _category text, _tab text, _offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, creator_id uuid, country_code text, creator_category text, caption text, media_id uuid, media_path text, media_type text, vault_preview boolean, created_at timestamp with time zone, display_name text, avatar_config jsonb, profile_photo_path text, likes bigint, comments bigint, liked boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 WITH viewer AS (
  SELECT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'creator')) AS staff,
   COALESCE((SELECT CASE WHEN a.content_categories IS NOT NULL THEN a.content_categories
      WHEN a.customer_preference='both' THEN ARRAY['women','men']
      WHEN a.customer_preference IN ('women','men','trans_women','trans_men') THEN ARRAY[a.customer_preference]
      ELSE ARRAY['women'] END
     FROM public.account_preferences a WHERE a.user_id=auth.uid()), ARRAY['women']) AS picks
 )
 SELECT f.id,f.creator_id,f.country_code,f.creator_category,f.caption,f.media_id,m.storage_path,m.media_type,f.vault_preview,f.created_at,p.display_name,p.avatar_config,p.profile_photo_path,
  (SELECT count(*) FROM feed_post_likes l WHERE l.post_id=f.id),(SELECT count(*) FROM feed_post_comments c WHERE c.post_id=f.id),
  EXISTS(SELECT 1 FROM feed_post_likes l WHERE l.post_id=f.id AND l.user_id=auth.uid())
 FROM feed_posts f CROSS JOIN viewer v JOIN public_profiles p ON p.user_id=f.creator_id LEFT JOIN creator_media m ON m.id=f.media_id
 WHERE public.can_view_feed(auth.uid())
  AND (v.staff OR f.creator_category = ANY(v.picks))
  AND (_country IS NULL OR _country='WW' OR f.country_code=upper(_country))
  AND CASE WHEN _category='adaptive' THEN cardinality(COALESCE(p.adaptive_tags,'{}'))>0 ELSE f.creator_category=_category END
  AND (_tab<>'following' OR EXISTS(SELECT 1 FROM creator_paid_followers cf WHERE cf.creator_id=f.creator_id AND cf.customer_id=auth.uid()) OR f.creator_id=auth.uid())
  AND (_tab<>'trending' OR f.created_at>now()-interval '7 days')
 ORDER BY CASE WHEN _tab='trending' THEN (SELECT count(*) FROM feed_post_likes l WHERE l.post_id=f.id) END DESC NULLS LAST, f.created_at DESC
 LIMIT 20 OFFSET GREATEST(0,LEAST(COALESCE(_offset,0),2000)) $function$;