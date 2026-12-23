CREATE OR REPLACE FUNCTION public.caller_is_banned()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.account_bans WHERE user_id = auth.uid())
$$;
REVOKE ALL ON FUNCTION public.caller_is_banned() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caller_is_banned() TO authenticated, service_role;

ALTER POLICY "Pass holders and creators read teaser files" ON storage.objects
USING (
  bucket_id = 'teasers' AND NOT public.caller_is_banned() AND (
    public.has_active_entry_pass((select auth.uid()))
    OR public.has_role((select auth.uid()), 'creator'::public.app_role)
  )
);

CREATE TABLE public.galaxy_flight_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  country text NOT NULL,
  kills integer NOT NULL,
  won boolean NOT NULL,
  flown_seconds integer NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX galaxy_flight_log_user_recent_idx ON public.galaxy_flight_log (user_id, recorded_at DESC);
GRANT ALL ON public.galaxy_flight_log TO service_role;
ALTER TABLE public.galaxy_flight_log ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.galaxy_flight_log IS 'Service-only audit of recorded game flights, kept 30 days; drives the daily record limit.';

CREATE OR REPLACE FUNCTION public.record_galaxy_flight(_country text, _kills integer, _won boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  -- Records belong to confirmed accounts in good standing.
  IF NOT public.space_meet_account_ok(_uid) THEN RETURN false; END IF;
  _flown := now() - _began;
  -- No real flight ends sooner than this, and none lasts longer than half an hour.
  IF _flown < make_interval(secs => 10 + 5 * _score) OR _flown > interval '30 minutes' THEN RETURN false; END IF;
  -- One finished flight at most every 20 seconds per pilot.
  IF EXISTS (SELECT 1 FROM public.galaxy_pilot_records WHERE user_id = _uid AND updated_at > now() - interval '20 seconds') THEN RETURN false; END IF;
  -- Play is unlimited; only 100 flights a day can count toward records.
  DELETE FROM public.galaxy_flight_log WHERE user_id = _uid AND recorded_at < now() - interval '30 days';
  IF (SELECT count(*) FROM public.galaxy_flight_log WHERE user_id = _uid AND recorded_at > now() - interval '24 hours') >= 100 THEN RETURN false; END IF;
  INSERT INTO public.galaxy_flight_log (user_id, country, kills, won, flown_seconds)
  VALUES (_uid, _code, _score, _win, extract(epoch FROM _flown)::integer);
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
END $function$;