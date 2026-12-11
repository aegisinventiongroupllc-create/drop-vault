// @vitest-environment node
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { CLEAN_TEMP_SCHEMA_SQL } from "./tempSchemaCleanup";
const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
async function fixture(sql: postgres.TransactionSql) {
  await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
  await sql.unsafe("CREATE TEMP TABLE customer_launch_waitlist (LIKE public.customer_launch_waitlist INCLUDING ALL) ON COMMIT DROP; CREATE TEMP TABLE entry_passes (LIKE public.entry_passes INCLUDING ALL) ON COMMIT DROP;");
  await sql.unsafe("CREATE FUNCTION pg_temp.has_role(uuid,public.app_role) RETURNS boolean LANGUAGE sql AS 'SELECT current_setting(''test.role'') = $2::text'");
  await sql.unsafe("CREATE FUNCTION pg_temp.customer_waitlist_flag(uuid) RETURNS text LANGUAGE sql AS 'SELECT nullif(current_setting(''test.flag'',true),'''')'");
  for (const fn of ["public.my_customer_launch_waitlist(text,text,text)", "public.customer_entry_price(uuid)", "public.admin_customer_launch_waitlist(text,integer)"]) {
    const [row] = await sql`SELECT pg_get_functiondef(${fn}::regprocedure) AS d`;
    await sql.unsafe(row.d.replaceAll("public.my_customer_launch_waitlist", "pg_temp.my_customer_launch_waitlist").replaceAll("public.admin_customer_launch_waitlist", "pg_temp.admin_customer_launch_waitlist").replaceAll("public.customer_entry_price", "pg_temp.customer_entry_price").replaceAll("public.customer_launch_waitlist", "pg_temp.customer_launch_waitlist").replaceAll("public.entry_passes", "pg_temp.entry_passes").replaceAll("public.has_role", "pg_temp.has_role").replaceAll("public.customer_waitlist_flag", "pg_temp.customer_waitlist_flag").replaceAll("auth.uid()", "current_setting('test.user')::uuid"));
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
});