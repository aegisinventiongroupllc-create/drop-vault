// @vitest-environment node
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
describe.skipIf(!db)('feed access privacy', () => {
  afterAll(async () => { await db?.end(); });
  it('uses the deployed rule to preserve self access and reject other accounts', async () => {
    await db!.begin(async sql => {
      const caller = crypto.randomUUID(), other = crypto.randomUUID();
      const [row] = await sql`SELECT pg_get_functiondef('public.can_view_feed(uuid)'::regprocedure) AS definition`;
      // Sandbox tests have no access to managed auth or privileged production functions.
      // Clone the deployed rule into a transaction-local fixture, not the live account tables.
      const body = row.definition.replace('public.can_view_feed(', 'pg_temp.test_feed(').replace('SECURITY DEFINER', '')
        .replaceAll('auth.uid()', "(current_setting('test.caller')::uuid)")
        .replaceAll('public.account_bans', 'pg_temp.test_bans')
        .replaceAll('public.has_role', 'pg_temp.eligible_role').replaceAll('public.has_active_entry_pass', 'pg_temp.eligible_pass');
      await sql.unsafe('CREATE TEMP TABLE test_bans(user_id uuid) ON COMMIT DROP; CREATE OR REPLACE FUNCTION pg_temp.eligible_role(uuid,public.app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$; CREATE OR REPLACE FUNCTION pg_temp.eligible_pass(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;');
      await sql.unsafe(body);
      await sql`SELECT set_config('test.caller',${caller},true)`;
      const [result] = await sql`SELECT pg_temp.test_feed(${caller}::uuid) AS self, pg_temp.test_feed(${other}::uuid) AS other`;
      expect(result).toEqual({ self: true, other: false });
      await sql`INSERT INTO pg_temp.test_bans VALUES(${caller})`;
      expect((await sql`SELECT pg_temp.test_feed(${caller}::uuid) AS allowed`)[0].allowed).toBe(false);
    });
  });
});
