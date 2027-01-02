// @vitest-environment node
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { CLEAN_TEMP_SCHEMA_SQL } from "./tempSchemaCleanup";
const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
// Joining closed for good at launch (see the last test). The older tests still cover the joining rules kept for the 12 saved records, so their private copy is reopened.
const JOIN_CLOSED = "IF now() >= '2027-01-01T05:00:00Z'::timestamptz THEN RAISE EXCEPTION 'Pre-launch joining has closed'";
const JOIN_OPEN = "IF false THEN RAISE EXCEPTION 'Pre-launch joining has closed'";
async function fixture(sql: postgres.TransactionSql) {
  await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
  await sql.unsafe("CREATE TEMP TABLE customer_launch_waitlist (LIKE public.customer_launch_waitlist INCLUDING ALL) ON COMMIT DROP; CREATE TEMP TABLE entry_passes (LIKE public.entry_passes INCLUDING ALL) ON COMMIT DROP;");
  await sql.unsafe("CREATE FUNCTION pg_temp.has_role(uuid,public.app_role) RETURNS boolean LANGUAGE sql AS 'SELECT current_setting(''test.role'') = $2::text'");
  await sql.unsafe("CREATE FUNCTION pg_temp.customer_waitlist_flag(uuid) RETURNS text LANGUAGE sql AS 'SELECT nullif(current_setting(''test.flag'',true),'''')'");
  for (const fn of ["public.my_customer_launch_waitlist(text,text,text)", "public.customer_entry_price(uuid)", "public.admin_customer_launch_waitlist(text,integer)"]) {
    const [row] = await sql`SELECT pg_get_functiondef(${fn}::regprocedure) AS d`;
    await sql.unsafe(row.d.replaceAll("public.my_customer_launch_waitlist", "pg_temp.my_customer_launch_waitlist").replaceAll("public.admin_customer_launch_waitlist", "pg_temp.admin_customer_launch_waitlist").replaceAll("public.customer_entry_price", "pg_temp.customer_entry_price").replaceAll("public.customer_launch_waitlist", "pg_temp.customer_launch_waitlist").replaceAll("public.entry_passes", "pg_temp.entry_passes").replaceAll("public.has_role", "pg_temp.has_role").replaceAll("public.customer_waitlist_flag", "pg_temp.customer_waitlist_flag").replaceAll("auth.uid()", "current_setting('test.user')::uuid").replace(JOIN_CLOSED, JOIN_OPEN));
  }
  await sql`SELECT set_config('test.user',${crypto.randomUUID()},true),set_config('test.role','customer',true)`;
}
describe.skipIf(!db)("customer waiting-list database", () => {
  afterAll(async () => { await db?.end(); });
  it("saves one country per customer without changing the original joining date", async () => {
    if (!db) throw Error("Database required");
    await db.begin(async sql => {
      await fixture(sql);
      const [first] = await sql`SELECT pg_temp.my_customer_launch_waitlist('join','US','en') AS r`;
      const [again] = await sql`SELECT pg_temp.my_customer_launch_waitlist('join','CA','fr') AS r`;
      const [status] = await sql`SELECT pg_temp.my_customer_launch_waitlist('status') AS r`;
      expect(status.r.country).toBe("CA"); expect(status.r.language).toBe("fr"); expect(again.r.joined_at).toBe(first.r.joined_at);
      const [count] = await sql`SELECT count(*)::int AS n FROM pg_temp.customer_launch_waitlist`; expect(count.n).toBe(1);
    });
  });
  it("charges $10 annually for life to pre-launch members and $20 to nonmembers", async () => {
    if (!db) throw Error("Database required");
    await db.begin(async sql => {
      await fixture(sql);
      const [standard] = await sql`SELECT pg_temp.customer_entry_price(current_setting('test.user')::uuid) AS price`; expect(Number(standard.price)).toBe(20);
      await sql`SELECT pg_temp.my_customer_launch_waitlist('join','US','en')`;
      // Only records from before launch keep the old rate; a record made today stays at the standard price.
      const [late] = await sql`SELECT pg_temp.customer_entry_price(current_setting('test.user')::uuid) AS price`; expect(Number(late.price)).toBe(20);
      await sql`UPDATE pg_temp.customer_launch_waitlist SET joined_at='2026-12-31T00:00:00Z'`;
      const [discount] = await sql`SELECT pg_temp.customer_entry_price(current_setting('test.user')::uuid) AS price`; expect(Number(discount.price)).toBe(10);
      await sql`INSERT INTO pg_temp.entry_passes(user_id,payment_id,amount_usd,method,expires_at) VALUES(current_setting('test.user')::uuid,'test-paid',10,'crypto',now()+interval '365 days')`;
      const [renewal] = await sql`SELECT pg_temp.customer_entry_price(current_setting('test.user')::uuid) AS price`; expect(Number(renewal.price)).toBe(10);
    });
  });
  it("accepts every newly listed market and rejects invalid or sanctioned countries", async () => {
    if (!db) throw Error("Database required");
    await db.begin(async sql => {
      await fixture(sql);
      for (const country of ["JP", "ZA", "IN", "NG", "KE", "BR"]) {
        const [saved] = await sql`SELECT pg_temp.my_customer_launch_waitlist('join',${country},'en') AS r`;
        expect(saved.r.country).toBe(country);
      }
      for (const country of ["ZZ", "CU", "IR", "KP", "SY"]) {
        await expect(sql.savepoint(tx => tx`SELECT pg_temp.my_customer_launch_waitlist('join',${country},'en')`)).rejects.toThrow();
      }
    });
  });
  it("refuses unconfirmed and throwaway emails and keeps flagged entries out of the admin count", async () => {
    if (!db) throw Error("Database required");
    await db.begin(async sql => {
      await fixture(sql);
      await sql`SELECT set_config('test.flag','email_unconfirmed',true)`;
      await expect(sql.savepoint(tx => tx`SELECT pg_temp.my_customer_launch_waitlist('join','US','en')`)).rejects.toThrow("Confirmed email required");
      await sql`SELECT set_config('test.flag','disposable_email',true)`;
      await expect(sql.savepoint(tx => tx`SELECT pg_temp.my_customer_launch_waitlist('join','US','en')`)).rejects.toThrow("Permanent email address required");
      await sql`SELECT set_config('test.flag','',true)`;
      await sql`SELECT pg_temp.my_customer_launch_waitlist('join','US','en')`;
      await sql`SELECT set_config('test.role','admin',true)`;
      const [ok] = await sql`SELECT pg_temp.admin_customer_launch_waitlist() AS r`;
      expect(ok.r.total).toBe(1); expect(ok.r.flagged_total).toBe(0); expect(ok.r.countries).toEqual([{ country: "US", total: 1 }]);
      await sql`SELECT set_config('test.flag','disposable_email',true)`;
      const [bad] = await sql`SELECT pg_temp.admin_customer_launch_waitlist() AS r`;
      expect(bad.r.total).toBe(0); expect(bad.r.entries).toEqual([]); expect(bad.r.countries).toEqual([]);
      expect(bad.r.flagged_total).toBe(1); expect(bad.r.flagged[0].reason).toBe("disposable_email");
    });
  });
  it("classifies removed, unconfirmed, throwaway and real accounts", async () => {
    if (!db) throw Error("Database required");
    await db.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      await sql.unsafe("CREATE TEMP TABLE users(id uuid,email text,email_confirmed_at timestamptz,is_anonymous boolean) ON COMMIT DROP; CREATE TEMP TABLE account_bans(user_id uuid) ON COMMIT DROP; CREATE TEMP TABLE disposable_email_domains(domain text) ON COMMIT DROP; INSERT INTO pg_temp.disposable_email_domains VALUES('orcagator.com')");
      await sql.unsafe("CREATE FUNCTION pg_temp.has_role(uuid,public.app_role) RETURNS boolean LANGUAGE sql AS 'SELECT current_setting(''test.role'') = $2::text'");
      for (const fn of ["public.email_is_disposable(text)", "public.customer_waitlist_flag(uuid)"]) {
        const [row] = await sql`SELECT pg_get_functiondef(${fn}::regprocedure) AS d`;
        await sql.unsafe(row.d.replaceAll("public.email_is_disposable", "pg_temp.email_is_disposable").replaceAll("public.customer_waitlist_flag", "pg_temp.customer_waitlist_flag").replaceAll("auth.users", "pg_temp.users").replaceAll("public.account_bans", "pg_temp.account_bans").replaceAll("public.disposable_email_domains", "pg_temp.disposable_email_domains").replaceAll("public.has_role", "pg_temp.has_role"));
      }
      await sql`SELECT set_config('test.role','customer',true)`;
      const flag = async (email: string | null, confirmed: boolean) => {
        const id = crypto.randomUUID();
        await sql`INSERT INTO pg_temp.users VALUES(${id},${email},${confirmed ? new Date() : null},false)`;
        return (await sql`SELECT pg_temp.customer_waitlist_flag(${id}::uuid) AS f`)[0].f;
      };
      expect((await sql`SELECT pg_temp.customer_waitlist_flag(gen_random_uuid()) AS f`)[0].f).toBe("account_removed");
      expect(await flag("fan@gmail.com", false)).toBe("email_unconfirmed");
      expect(await flag("victno52093684@orcagator.com", true)).toBe("disposable_email");
      expect(await flag("x@Mail.OrcaGator.com", true)).toBe("disposable_email");
      expect(await flag("fan@gmail.com", true)).toBeNull();
      expect(await flag("fan@notorcagator.com", true)).toBeNull();
      await sql`SELECT set_config('test.role','creator',true)`;
      expect(await flag("fan@gmail.com", true)).toBe("not_customer");
    });
    const [g] = await db`SELECT has_function_privilege('authenticated','public.customer_waitlist_flag(uuid)','EXECUTE') AS flag,has_table_privilege('anon','public.disposable_email_domains','SELECT') AS list,has_table_privilege('authenticated','public.disposable_email_domains','INSERT') AS write`;
    expect(g.flag).toBe(false); expect(g.list).toBe(false); expect(g.write).toBe(false);
  });
  it("walks an unconfirmed, a throwaway and an approved customer through the real rules together", async () => {
    if (!db) throw Error("Database required");
    await db.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      await sql.unsafe("CREATE TEMP TABLE customer_launch_waitlist (LIKE public.customer_launch_waitlist INCLUDING ALL) ON COMMIT DROP; CREATE TEMP TABLE users(id uuid,email text,email_confirmed_at timestamptz,is_anonymous boolean) ON COMMIT DROP; CREATE TEMP TABLE account_bans(user_id uuid) ON COMMIT DROP; CREATE TEMP TABLE roles(user_id uuid,role text) ON COMMIT DROP; CREATE TEMP TABLE profiles(user_id uuid,email text) ON COMMIT DROP; CREATE TEMP TABLE dtt_identity_reviews(user_id uuid,audience text,status text,identity_confirmed boolean,face_confirmed boolean,reviewer_id uuid,reviewed_at timestamptz,document_expires_on date,date_of_birth date) ON COMMIT DROP;");
      await sql.unsafe("CREATE FUNCTION pg_temp.has_role(uuid,public.app_role) RETURNS boolean LANGUAGE sql AS 'SELECT EXISTS(SELECT 1 FROM pg_temp.roles r WHERE r.user_id=$1 AND r.role=$2::text)'");
      await sql.unsafe("CREATE TEMP TABLE customer_adult_approvals(user_id uuid,approved_until date) ON COMMIT DROP; CREATE FUNCTION pg_temp.persona_customer_approved(uuid) RETURNS boolean LANGUAGE sql AS 'SELECT false'");
      const names = ["persona_customer_approved", "customer_adult_approvals", "email_is_disposable", "customer_waitlist_flag", "customer_identity_approved", "guard_new_customer_ticket", "my_customer_launch_waitlist", "my_customer_waitlist_eligibility", "admin_customer_launch_waitlist", "customer_entry_price", "customer_launch_waitlist", "account_bans", "profiles", "dtt_identity_reviews", "has_role"];
      for (const fn of ["public.email_is_disposable(text)", "public.customer_waitlist_flag(uuid)", "public.customer_identity_approved(uuid)", "public.guard_new_customer_ticket()", "public.my_customer_launch_waitlist(text,text,text)", "public.my_customer_waitlist_eligibility()", "public.admin_customer_launch_waitlist(text,integer)", "public.customer_entry_price(uuid)"]) {
        const [row] = await sql`SELECT pg_get_functiondef(${fn}::regprocedure) AS d`;
        let d = row.d.replaceAll("auth.uid()", "current_setting('test.user')::uuid").replaceAll("auth.users", "pg_temp.users").replace(JOIN_CLOSED, JOIN_OPEN);
        for (const name of names) d = d.replaceAll(`public.${name}`, `pg_temp.${name}`);
        await sql.unsafe(d);
      }
      // The provider list itself is the live one, so last night's domain is checked for real.
      await sql.unsafe("CREATE TRIGGER test_ticket_gate BEFORE INSERT ON pg_temp.customer_launch_waitlist FOR EACH ROW EXECUTE FUNCTION pg_temp.guard_new_customer_ticket()");
      const admin = crypto.randomUUID();
      await sql`INSERT INTO pg_temp.roles VALUES(${admin},'admin')`;
      const account = async (email: string, confirmed: boolean, approved: boolean) => {
        const id = crypto.randomUUID();
        await sql`INSERT INTO pg_temp.users VALUES(${id},${email},${confirmed ? new Date() : null},false)`;
        await sql`INSERT INTO pg_temp.roles VALUES(${id},'customer')`;
        await sql`INSERT INTO pg_temp.profiles VALUES(${id},${email})`;
        if (approved) await sql`INSERT INTO pg_temp.dtt_identity_reviews VALUES(${id},'customer','approved',true,true,${admin},now(),current_date+365,'1990-01-01')`;
        return id;
      };
      const as = (id: string) => sql`SELECT set_config('test.user',${id},true)`;
      const join = () => sql.savepoint(tx => tx`SELECT pg_temp.my_customer_launch_waitlist('join','US','en') AS r`);
      const eligibility = async () => (await sql`SELECT pg_temp.my_customer_waitlist_eligibility() AS r`)[0].r;
      const list = async () => { await as(admin); return (await sql`SELECT pg_temp.admin_customer_launch_waitlist() AS r`)[0].r; };
      // Even with an approved ID, the email rules still refuse the first two.
      const unconfirmed = await account("fan@gmail.com", false, true);
      const throwaway = await account("victno52093684@orcagator.com", true, true);
      const real = await account("realfan@gmail.com", true, true);
      const unreviewed = await account("newfan@gmail.com", true, false);
      await as(unconfirmed); expect(await eligibility()).toBe("email_unconfirmed"); await expect(join()).rejects.toThrow("Confirmed email required");
      await as(throwaway); expect(await eligibility()).toBe("disposable_email"); await expect(join()).rejects.toThrow("Permanent email address required");
      await as(unreviewed); expect(await eligibility()).toBeNull(); await expect(join()).rejects.toThrow("DTT adult identity approval required");
      for (const id of [unconfirmed, throwaway, unreviewed]) expect((await sql`SELECT pg_temp.customer_entry_price(${id}::uuid) AS p`)[0].p).toBe("20");
      await as(real); expect(await eligibility()).toBeNull();
      const [ticket] = await join(); expect(ticket.r.country).toBe("US");
      await sql`UPDATE pg_temp.customer_launch_waitlist SET joined_at='2026-12-31T00:00:00Z'`;
      expect((await sql`SELECT pg_temp.customer_entry_price(${real}::uuid) AS p`)[0].p).toBe("10");
      let seen = await list();
      expect(seen.total).toBe(1); expect(seen.flagged_total).toBe(0); expect(seen.entries.map((e: { email: string }) => e.email)).toEqual(["realfan@gmail.com"]);
      // A counted customer who later switches to a throwaway address, or is banned, leaves the count.
      await sql`UPDATE pg_temp.users SET email='realfan@sub.mailinator.com' WHERE id=${real}`;
      seen = await list(); expect(seen.total).toBe(0); expect(seen.flagged[0].reason).toBe("disposable_email");
      await sql`UPDATE pg_temp.users SET email='realfan@gmail.com' WHERE id=${real}`;
      await sql`INSERT INTO pg_temp.account_bans VALUES(${real})`;
      seen = await list(); expect(seen.total).toBe(0); expect(seen.flagged[0].reason).toBe("banned");
    });
    const [g] = await db`SELECT has_function_privilege('anon','public.my_customer_waitlist_eligibility()','EXECUTE') AS anon,has_function_privilege('authenticated','public.my_customer_waitlist_eligibility()','EXECUTE') AS member`;
    expect(g.anon).toBe(false); expect(g.member).toBe(true);
  });
  it("denies creator joining and non-admin reading and rejects unsupported countries", async () => {
    if (!db) throw Error("Database required");
    await db.begin(async sql => {
      await fixture(sql);
      await expect(sql.savepoint(tx => tx`SELECT pg_temp.admin_customer_launch_waitlist()`)).rejects.toThrow("Administrator account required");
      await expect(sql.savepoint(tx => tx`SELECT pg_temp.my_customer_launch_waitlist('join','ZZ','en')`)).rejects.toThrow();
      await sql`SELECT set_config('test.role','creator',true)`;
      await expect(sql.savepoint(tx => tx`SELECT pg_temp.my_customer_launch_waitlist('join','US','en')`)).rejects.toThrow("Customer account required");
      await sql`SELECT set_config('test.role','admin',true)`;
      const [r] = await sql`SELECT pg_temp.admin_customer_launch_waitlist() AS r`; expect(r.r.total).toBe(0);
    });
    const [r] = await db`SELECT has_table_privilege('anon','public.customer_launch_waitlist','SELECT') AS public_read,has_table_privilege('authenticated','public.customer_launch_waitlist','INSERT') AS write,has_function_privilege('anon','public.admin_customer_launch_waitlist(text,integer)','EXECUTE') AS public_admin`;
    expect(r.public_read).toBe(false); expect(r.write).toBe(false); expect(r.public_admin).toBe(false);
  });
  it("keeps joining closed in the live rule now that launch has passed", async () => {
    if (!db) throw Error("Database required");
    const [row] = await db`SELECT pg_get_functiondef('public.my_customer_launch_waitlist(text,text,text)'::regprocedure) AS d`;
    expect(row.d).toContain(JOIN_CLOSED);
    expect(Date.now()).toBeGreaterThanOrEqual(Date.parse("2027-01-01T05:00:00Z"));
  });
});
