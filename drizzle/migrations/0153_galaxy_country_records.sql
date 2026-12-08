CREATE TABLE public.galaxy_pilot_records (
  user_id uuid NOT NULL,
  country text NOT NULL,
  pilot_role text,
  flights integer NOT NULL DEFAULT 0,
  wins integer NOT NULL DEFAULT 0,
  kills integer NOT NULL DEFAULT 0,
  best integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, country)
);
GRANT SELECT ON public.galaxy_pilot_records TO authenticated;
GRANT ALL ON public.galaxy_pilot_records TO service_role;
ALTER TABLE public.galaxy_pilot_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Pilots read their own game record" ON public.galaxy_pilot_records FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX galaxy_pilot_records_country_idx ON public.galaxy_pilot_records (country);

CREATE OR REPLACE FUNCTION public.record_galaxy_flight(_country text, _kills integer, _won boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _code text := upper(btrim(coalesce(_country, '')));
  _score integer := least(greatest(coalesce(_kills, 0), 0), 60);
  _role text;
BEGIN
  IF _uid IS NULL OR _code !~ '^[A-Z]{2}$' THEN RETURN false; END IF;
  -- One finished flight at most every 20 seconds per pilot.
  IF EXISTS (SELECT 1 FROM public.galaxy_pilot_records WHERE user_id = _uid AND updated_at > now() - interval '20 seconds') THEN RETURN false; END IF;
  SELECT CASE WHEN account_type IN ('creator', 'customer') THEN account_type END INTO _role FROM public.account_preferences WHERE user_id = _uid;
  INSERT INTO public.galaxy_pilot_records (user_id, country, pilot_role, flights, wins, kills, best)
  VALUES (_uid, _code, _role, 1, CASE WHEN _won THEN 1 ELSE 0 END, _score, _score)
  ON CONFLICT (user_id, country) DO UPDATE SET
    pilot_role = EXCLUDED.pilot_role,
    flights = public.galaxy_pilot_records.flights + 1,
    wins = public.galaxy_pilot_records.wins + EXCLUDED.wins,
    kills = public.galaxy_pilot_records.kills + EXCLUDED.kills,
    best = greatest(public.galaxy_pilot_records.best, EXCLUDED.best),
    updated_at = now();
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.record_galaxy_flight(text, integer, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_galaxy_flight(text, integer, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.galaxy_country_standings()
RETURNS TABLE(country text, pilots bigint, creators bigint, fans bigint, flights bigint, wins bigint, kills bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.country, count(*), count(*) FILTER (WHERE r.pilot_role = 'creator'), count(*) FILTER (WHERE r.pilot_role = 'customer'),
         sum(r.flights)::bigint, sum(r.wins)::bigint, sum(r.kills)::bigint
  FROM public.galaxy_pilot_records r
  GROUP BY r.country
  ORDER BY sum(r.kills) DESC, sum(r.flights) DESC, r.country
  LIMIT 300
$$;
REVOKE EXECUTE ON FUNCTION public.galaxy_country_standings() FROM public;
GRANT EXECUTE ON FUNCTION public.galaxy_country_standings() TO anon, authenticated, service_role;