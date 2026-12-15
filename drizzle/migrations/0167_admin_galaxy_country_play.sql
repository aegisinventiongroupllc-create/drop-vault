CREATE OR REPLACE FUNCTION public.admin_galaxy_country_play()
 RETURNS TABLE(country text, gamers bigint, flights bigint, wins bigint, kills bigint, last_played timestamptz)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT upper(r.country), count(*), COALESCE(sum(r.flights), 0)::bigint, COALESCE(sum(r.wins), 0)::bigint,
         COALESCE(sum(r.kills), 0)::bigint, max(r.updated_at)
  FROM public.galaxy_pilot_records r
  WHERE r.country IS NOT NULL
  GROUP BY upper(r.country)
  ORDER BY COALESCE(sum(r.flights), 0) DESC, count(*) DESC, upper(r.country)
  LIMIT 300
$function$;
REVOKE ALL ON FUNCTION public.admin_galaxy_country_play() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_galaxy_country_play() TO service_role;