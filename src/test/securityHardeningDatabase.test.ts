// @vitest-environment node
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
afterAll(async () => { await db?.end(); });

// The sandbox connection cannot act as a visitor or member, so these read the deployed rules themselves.
describe.skipIf(!db)("security hardening rules", () => {
  const definition = async (signature: string) => String((await db!`SELECT pg_get_functiondef(${signature}::regprocedure) d`)[0].d);

  it("does not open adult content to an account that only picked the creator type", async () => {
    const feed = await definition("public.can_view_feed(uuid)");
    expect(feed).toContain("creator_adult_approved");
    expect(feed).not.toContain("'creator'");
    const approved = await definition("public.creator_adult_approved(uuid)");
    for (const needed of ["verification_status='approved'", "identity_confirmed", "reviewer_id IS NOT NULL", "account_bans", "interval '18 years'"]) expect(approved).toContain(needed);
  });

  it("stops treating a banned account as an administrator", async () => {
    expect(await definition("public.has_role(uuid,app_role)")).toMatch(/NOT \(_role='admin' AND EXISTS \(SELECT 1 FROM public\.account_bans/);
  });

  it("stamps visitor-written rows on the server", async () => {
    const triggers = await db!`SELECT c.relname tbl, t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND NOT t.tgisinternal AND t.tgenabled='O' AND t.tgname IN ('pin_client_row_times','pin_market_demand','pin_profile_email')`;
    expect(triggers.map(t => `${t.tbl}:${t.tgname}`).sort()).toEqual([
      "activity_logs:pin_client_row_times", "creator_comments:pin_client_row_times", "creator_hearts:pin_client_row_times", "dmca_requests:pin_client_row_times",
      "fan_messages:pin_client_row_times", "feed_post_comments:pin_client_row_times", "feed_post_likes:pin_client_row_times", "legal_consents:pin_client_row_times",
      "market_demand:pin_market_demand", "profiles:pin_profile_email"]);
    const stamp = await definition("public.pin_client_row_times()");
    for (const needed of ["NEW.created_at := now()", "NEW.status := 'pending'", "NEW.reviewer_id := NULL", "NEW.user_id := auth.uid()", "NEW.email := NULL"]) expect(stamp).toContain(needed);
  });

  it("keeps purchased vault files, unapproved creators' pictures and interest requests behind their rules", async () => {
    const policies = await db!`SELECT polname, pg_get_expr(polqual, polrelid) q, array(SELECT rolname::text FROM pg_roles WHERE oid=ANY(polroles)) roles FROM pg_policy
      WHERE polname IN ('Users can delete own vault files','Users can update own vault files','View own or active creator profile photos','Submit valid market demand','Users can update own profile','Pass holders creators and admins view teaser media','Pass holders and creators read teaser files')`;
    const byName = Object.fromEntries(policies.map(p => [p.polname, p]));
    expect(byName["Users can delete own vault files"].q).toContain("vault_file_is_purchased");
    expect(byName["Users can update own vault files"].q).toContain("vault_file_is_purchased");
    expect(byName["View own or active creator profile photos"].q).toContain("public_profiles");
    expect(byName["Submit valid market demand"].roles).toEqual(["authenticated"]);
    expect(byName["Users can update own profile"].q).toContain("caller_is_banned");
    for (const name of ["Pass holders creators and admins view teaser media", "Pass holders and creators read teaser files"]) {
      expect(byName[name].q).toContain("creator_adult_approved");
      expect(byName[name].q).not.toContain("'creator'");
    }
  });
});
