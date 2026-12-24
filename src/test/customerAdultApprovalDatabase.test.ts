// @vitest-environment node
import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";

const connection = process.env.SUPABASE_DB_URL;
const database = connection ? postgres(connection, { max: 1, prepare: false, connect_timeout: 30 }) : null;

// A fan's approval must outlive the deletion of their ID, and nothing but DTT's server may touch the kept marker.
describe.skipIf(!database)("kept customer adult approval", () => {
  afterAll(async () => { await database?.end(); });
  const definition = async (name: string) => (await database!`SELECT pg_get_functiondef(p.oid) AS def FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname=${name}`)[0].def as string;
  it("keeps a fan approved after their ID is deleted, until the approval runs out", async () => {
    const check = await definition("customer_identity_approved");
    expect(check).toMatch(/customer_adult_approvals a WHERE a\.user_id=_user AND a\.approved_until>=current_date/);
    // A ban still overrides every route to approval.
    expect(check).toMatch(/\)\s*AND NOT EXISTS\(SELECT 1 FROM public\.account_bans/);
  }, 30000);
  it("writes the marker only for an approved decision and removes it for a declined one", async () => {
    const finalize = await definition("finalize_customer_age_review");
    const approved = finalize.slice(finalize.indexOf("IF r.status='approved'"), finalize.indexOf("ELSE"));
    expect(approved).toMatch(/Human adult approval required/);
    expect(approved).toMatch(/INSERT INTO public\.customer_adult_approvals\(user_id,approved_at,approved_until\) VALUES\(r\.user_id,r\.reviewed_at,r\.document_expires_on\)/);
    expect(finalize.slice(finalize.indexOf("ELSE"))).toMatch(/DELETE FROM public\.customer_adult_approvals WHERE user_id=r\.user_id/);
    expect(finalize).toMatch(/Service authorization required/);
  }, 30000);
  it("never lets members or visitors read or change the marker", async () => {
    const grants = await database!`SELECT grantee FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='customer_adult_approvals' AND grantee IN ('anon','authenticated')`;
    const policies = await database!`SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='customer_adult_approvals'`;
    expect(grants).toHaveLength(0);
    expect(policies).toHaveLength(0);
  }, 30000);
});
