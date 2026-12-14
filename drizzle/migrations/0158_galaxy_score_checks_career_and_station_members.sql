ALTER TABLE public.galaxy_pilot_records
  ADD COLUMN deaths integer NOT NULL DEFAULT 0,
  ADD COLUMN xp integer NOT NULL DEFAULT 0;

-- When a signed-in pilot's current flight began. Written only by begin_galaxy_flight, read and cleared only by record_galaxy_flight.
CREATE TABLE public.galaxy_flight_starts (
  user_id uuid PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.galaxy_flight_starts TO service_role;
ALTER TABLE public.galaxy_flight_starts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.begin_galaxy_flight()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RETURN false; END IF;
  INSERT INTO public.galaxy_flight_starts (user_id, started_at) VALUES (_uid, now())
  ON CONFLICT (user_id) DO UPDATE SET started_at = now();
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.begin_galaxy_flight() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.begin_galaxy_flight() TO authenticated, service_role;

-- A flight holds 12 interceptors (waves of 3, 4 and 5). A win means all 12 are down. The server works out deaths and experience itself.
CREATE OR REPLACE FUNCTION public.record_galaxy_flight(_country text, _kills integer, _won boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _code text := upper(btrim(coalesce(_country, '')));
  _score integer := coalesce(_kills, -1);
  _win boolean := coalesce(_won, false);
  _began timestamptz;
  _flown interval;
  _role text;
BEGIN
  IF _uid IS NULL OR _code !~ '^[A-Z]{2}$' THEN RETURN false; END IF;
  IF _score < 0 OR _score > 12 OR (_win AND _score <> 12) THEN RETURN false; END IF;
  -- The flight must have been started here, and each start can be recorded once.
  DELETE FROM public.galaxy_flight_starts WHERE user_id = _uid RETURNING started_at INTO _began;
  IF _began IS NULL THEN RETURN false; END IF;
  _flown := now() - _began;
  -- No real flight ends sooner than this, and none lasts longer than half an hour.
  IF _flown < make_interval(secs => 5 + 3 * _score) OR _flown > interval '30 minutes' THEN RETURN false; END IF;
  -- One finished flight at most every 20 seconds per pilot.
  IF EXISTS (SELECT 1 FROM public.galaxy_pilot_records WHERE user_id = _uid AND updated_at > now() - interval '20 seconds') THEN RETURN false; END IF;
  SELECT CASE WHEN account_type IN ('creator', 'customer') THEN account_type END INTO _role FROM public.account_preferences WHERE user_id = _uid;
  INSERT INTO public.galaxy_pilot_records (user_id, country, pilot_role, flights, wins, kills, best, deaths, xp)
  VALUES (_uid, _code, _role, 1, CASE WHEN _win THEN 1 ELSE 0 END, _score, _score, CASE WHEN _win THEN 0 ELSE 1 END, 50 + 100 * _score + CASE WHEN _win THEN 250 ELSE 0 END)
  ON CONFLICT (user_id, country) DO UPDATE SET
    pilot_role = EXCLUDED.pilot_role,
    flights = public.galaxy_pilot_records.flights + 1,
    wins = public.galaxy_pilot_records.wins + EXCLUDED.wins,
    kills = public.galaxy_pilot_records.kills + EXCLUDED.kills,
    best = greatest(public.galaxy_pilot_records.best, EXCLUDED.best),
    deaths = public.galaxy_pilot_records.deaths + EXCLUDED.deaths,
    xp = public.galaxy_pilot_records.xp + EXCLUDED.xp,
    updated_at = now();
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.record_galaxy_flight(text, integer, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_galaxy_flight(text, integer, boolean) TO authenticated, service_role;

-- Active members per country for the game's country stations: confirmed accounts that signed in during the last 30 days. Totals only.
CREATE OR REPLACE FUNCTION public.galaxy_station_population()
RETURNS TABLE(country text, members bigint, creators bigint, fans bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT upper(p.country), count(*), count(*) FILTER (WHERE p.role = 'creator'), count(*) FILTER (WHERE p.role <> 'creator' OR p.role IS NULL)
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.user_id
  WHERE p.country ~* '^[a-z]{2}$' AND u.email_confirmed_at IS NOT NULL AND u.last_sign_in_at > now() - interval '30 days'
  GROUP BY upper(p.country)
  ORDER BY count(*) DESC, upper(p.country)
  LIMIT 300
$$;
REVOKE EXECUTE ON FUNCTION public.galaxy_station_population() FROM public;
GRANT EXECUTE ON FUNCTION public.galaxy_station_population() TO anon, authenticated, service_role;