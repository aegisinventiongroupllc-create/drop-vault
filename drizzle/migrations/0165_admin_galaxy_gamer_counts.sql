CREATE OR REPLACE FUNCTION public.admin_galaxy_gamer_counts()
RETURNS TABLE(country text, gamers bigint, creators bigint, fans bigint, women bigint, men bigint, trans_women bigint, trans_men bigint, both_picks bigint, unpicked bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT upper(r.country),
    count(*),
    count(*) FILTER (WHERE r.pilot_role = 'creator'),
    count(*) FILTER (WHERE r.pilot_role IS DISTINCT FROM 'creator'),
    count(*) FILTER (WHERE r.pilot_role IS DISTINCT FROM 'creator' AND 'women' = ANY(a.content_categories)),
    count(*) FILTER (WHERE r.pilot_role IS DISTINCT FROM 'creator' AND 'men' = ANY(a.content_categories)),
    count(*) FILTER (WHERE r.pilot_role IS DISTINCT FROM 'creator' AND 'trans_women' = ANY(a.content_categories)),
    count(*) FILTER (WHERE r.pilot_role IS DISTINCT FROM 'creator' AND 'trans_men' = ANY(a.content_categories)),
    count(*) FILTER (WHERE r.pilot_role IS DISTINCT FROM 'creator' AND a.content_categories @> ARRAY['women','men']::text[]),
    count(*) FILTER (WHERE r.pilot_role IS DISTINCT FROM 'creator' AND COALESCE(cardinality(a.content_categories), 0) = 0)
  FROM public.galaxy_pilot_records r
  LEFT JOIN public.account_preferences a ON a.user_id = r.user_id
  WHERE r.country IS NOT NULL
  GROUP BY upper(r.country)
  ORDER BY count(*) DESC, upper(r.country)
$$;
REVOKE EXECUTE ON FUNCTION public.admin_galaxy_gamer_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_galaxy_gamer_counts() TO service_role;