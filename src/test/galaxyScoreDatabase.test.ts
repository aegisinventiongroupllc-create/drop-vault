// @vitest-environment node
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { CLEAN_TEMP_SCHEMA_SQL } from "./tempSchemaCleanup";

const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
afterAll(async () => { await db?.end(); });

describe.skipIf(!db)("game score records", () => {
  it("counts only realistic flights from confirmed accounts in good standing, up to 100 a day", async () => {
    const rollback = Error("rollback game score fixture");
    await db!.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      await sql.unsafe(`CREATE TEMP TABLE galaxy_flight_starts(LIKE public.galaxy_flight_starts INCLUDING DEFAULTS);
        CREATE TEMP TABLE galaxy_pilot_records(LIKE public.galaxy_pilot_records INCLUDING DEFAULTS);
        CREATE UNIQUE INDEX ON pg_temp.galaxy_pilot_records(user_id,country);
        CREATE TEMP TABLE account_preferences(LIKE public.account_preferences INCLUDING DEFAULTS);
        CREATE TEMP TABLE galaxy_flight_log(user_id uuid, country text, kills integer, won boolean, flown_seconds integer, recorded_at timestamptz DEFAULT now());
        CREATE FUNCTION pg_temp.space_meet_account_ok(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.good')='true' $$;`);
      const [row] = await sql`SELECT pg_get_functiondef('public.record_galaxy_flight(text,integer,boolean)'::regprocedure) d`;
      let definition = String(row.d).split("auth.uid()").join("nullif(current_setting('request.jwt.claim.sub'),'')::uuid").replace("SECURITY DEFINER", "");
      for (const object of ["record_galaxy_flight", "galaxy_flight_starts", "galaxy_pilot_records", "account_preferences", "galaxy_flight_log", "space_meet_account_ok"]) definition = definition.split(`public.${object}`).join(`pg_temp.${object}`);
      await sql.unsafe(definition);
      const pilot = crypto.randomUUID();
      await sql`SELECT set_config('request.jwt.claim.sub',${pilot},true),set_config('test.good','true',true)`;
      /** One attempt: a flight begun `seconds` ago, with the last record made long enough ago not to matter. */
      const fly = async (seconds: number | null, kills: number, won: boolean) => {
        await sql`UPDATE pg_temp.galaxy_pilot_records SET updated_at=now()-interval '1 minute'`;
        await sql`DELETE FROM pg_temp.galaxy_flight_starts`;
        if (seconds !== null) await sql`INSERT INTO pg_temp.galaxy_flight_starts(user_id,started_at) VALUES(${pilot},now()-make_interval(secs=>${seconds}))`;
        return (await sql`SELECT pg_temp.record_galaxy_flight('jp',${kills},${won}) ok`)[0].ok;
      };
      expect(await fly(null, 3, false)).toBe(false);   // never started on the server
      expect(await fly(60, 12, true)).toBe(false);     // a 12-kill win needs at least 70 seconds
      expect(await fly(80, 13, false)).toBe(false);    // more kills than one flight holds
      expect(await fly(80, 5, true)).toBe(false);      // a win needs all 12
      expect(await fly(1900, 2, false)).toBe(false);   // older than half an hour
      await sql`SELECT set_config('test.good','false',true)`;
      expect(await fly(80, 12, true)).toBe(false);     // banned or unconfirmed account
      await sql`SELECT set_config('test.good','true',true)`;
      expect(await sql`SELECT * FROM pg_temp.galaxy_pilot_records`).toHaveLength(0);
      expect(await fly(80, 12, true)).toBe(true);
      expect(await fly(30, 4, false)).toBe(true);
      const [record] = await sql`SELECT country,flights,wins,kills,deaths,best,xp FROM pg_temp.galaxy_pilot_records`;
      expect(record).toEqual({ country: "JP", flights: 2, wins: 1, kills: 16, deaths: 1, best: 12, xp: 1950 });
      expect(await sql`SELECT * FROM pg_temp.galaxy_flight_log`).toHaveLength(2);
      // The same start cannot be recorded twice.
      expect((await sql`SELECT pg_temp.record_galaxy_flight('jp',4,false) ok`)[0].ok).toBe(false);
      // 100 recorded flights in a day is the most that counts; older ones do not.
      await sql`INSERT INTO pg_temp.galaxy_flight_log(user_id,country,kills,won,flown_seconds,recorded_at) SELECT ${pilot},'JP',1,false,60,now()-interval '25 hours' FROM generate_series(1,200)`;
      await sql`INSERT INTO pg_temp.galaxy_flight_log(user_id,country,kills,won,flown_seconds,recorded_at) SELECT ${pilot},'JP',1,false,60,now()-interval '1 hour' FROM generate_series(1,97)`;
      expect(await fly(80, 1, false)).toBe(true);      // the 100th
      expect(await fly(80, 1, false)).toBe(false);     // the 101st
      expect((await sql`SELECT flights FROM pg_temp.galaxy_pilot_records`)[0].flights).toBe(3);
      throw rollback;
    }).catch(error => { if (error !== rollback) throw error; });
  });

  it("keeps the flight log private and scores behind sign-in", async () => {
    const [row] = await db!`SELECT has_table_privilege('authenticated','public.galaxy_flight_log','SELECT') member, has_table_privilege('anon','public.galaxy_flight_log','SELECT') anon,
      has_function_privilege('anon','public.record_galaxy_flight(text,integer,boolean)','EXECUTE') anon_score`;
    expect(row).toEqual({ member: false, anon: false, anon_score: false });
  });
});

describe.skipIf(!db)("banned accounts and feed video files", () => {
  it("refuses feed files to a banned account even with a pass", async () => {
    const [policy] = await db!`SELECT qual FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Pass holders and creators read teaser files'`;
    expect(policy.qual).toContain("NOT caller_is_banned()");
    const rollback = Error("rollback ban fixture");
    await db!.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      await sql.unsafe("CREATE TEMP TABLE account_bans(LIKE public.account_bans INCLUDING DEFAULTS)");
      const [row] = await sql`SELECT pg_get_functiondef('public.caller_is_banned()'::regprocedure) d`;
      await sql.unsafe(String(row.d).split("auth.uid()").join("nullif(current_setting('request.jwt.claim.sub'),'')::uuid").replace("SECURITY DEFINER", "").split("public.").join("pg_temp."));
      const me = crypto.randomUUID();
      await sql`SELECT set_config('request.jwt.claim.sub',${me},true)`;
      await sql`INSERT INTO pg_temp.account_bans(user_id,reason) VALUES(${crypto.randomUUID()},'fixture')`;
      expect((await sql`SELECT pg_temp.caller_is_banned() banned`)[0].banned).toBe(false);
      await sql`INSERT INTO pg_temp.account_bans(user_id,reason) VALUES(${me},'fixture')`;
      expect((await sql`SELECT pg_temp.caller_is_banned() banned`)[0].banned).toBe(true);
      throw rollback;
    }).catch(error => { if (error !== rollback) throw error; });
    const [acl] = await db!`SELECT has_function_privilege('anon','public.caller_is_banned()','EXECUTE') anon`;
    expect(acl.anon).toBe(false);
  });
});
