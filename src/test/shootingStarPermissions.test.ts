// @vitest-environment node
import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
describe.skipIf(!db)("shooting star authorization", () => {
  afterAll(async () => { await db?.end(); });
  it("lets nobody write the picked list directly and hides it from visitors", async () => {
    if (!db) throw Error("Database required");
    const rows = await db`SELECT has_table_privilege('authenticated','public.shooting_star_creators','INSERT') AS insert, has_table_privilege('authenticated','public.shooting_star_creators','DELETE') AS remove, has_table_privilege('anon','public.shooting_star_creators','SELECT') AS anon`;
    expect(rows[0]).toEqual({ insert: false, remove: false, anon: false });
  });
  it("keeps picking and the candidate list away from visitors and members", async () => {
    if (!db) throw Error("Database required");
    const rows = await db`SELECT has_function_privilege('anon','public.admin_set_shooting_star(uuid,boolean)','EXECUTE') AS anon_pick, has_function_privilege('anon','public.admin_shooting_stars()','EXECUTE') AS anon_list, has_function_privilege('anon','public.shooting_star_candidates(text)','EXECUTE') AS anon_candidates, has_function_privilege('authenticated','public.shooting_star_candidates(text)','EXECUTE') AS member_candidates`;
    expect(rows[0]).toEqual({ anon_pick: false, anon_list: false, anon_candidates: false, member_candidates: false });
  });
  it("refuses a pick from anyone who is not a signed-in administrator", async () => {
    if (!db) throw Error("Database required");
    await expect(db`SELECT public.admin_set_shooting_star(gen_random_uuid(), true)`).rejects.toThrow(/Administrator access required|permission denied for function/);
  });
});
