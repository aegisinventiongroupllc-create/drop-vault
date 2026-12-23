// @vitest-environment node
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { CLEAN_TEMP_SCHEMA_SQL } from "./tempSchemaCleanup";

const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
afterAll(async () => { await db?.end(); });

describe.skipIf(!db)("daily country Trending", () => {
  it("ranks distinct completed vault buyers first, then distinct hearts, with private scoped results", async () => {
    const rollback = Error("rollback trending fixture");
    await db!.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      for (const table of ["public_profiles", "feed_posts", "account_preferences", "account_bans", "creator_consent_withdrawals", "transactions", "creator_hearts", "feed_post_likes", "creator_paid_followers", "creator_media", "feed_post_comments"]) {
        await sql.unsafe(`CREATE TEMP TABLE ${table}(LIKE public.${table} INCLUDING DEFAULTS)`);
      }
      await sql.unsafe(`CREATE FUNCTION pg_temp.has_role(uuid,public.app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.staff')='true' $$;
        CREATE FUNCTION pg_temp.can_view_feed(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.access')='true' AND current_setting('request.jwt.claim.sub')<>'' $$;`);
      const objects = ["creator_browsing_pages", "matches_browsing_categories", "get_trending_creators", "get_feed_posts", "public_profiles", "feed_posts", "account_preferences", "account_bans", "creator_consent_withdrawals", "transactions", "creator_hearts", "feed_post_likes", "creator_paid_followers", "creator_media", "feed_post_comments", "has_role", "can_view_feed"];
      for (const name of objects.slice(0, 4)) {
        const [row] = await sql`SELECT pg_get_functiondef(oid) d FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=${name}`;
        let definition = String(row.d).split("auth.uid()").join("nullif(current_setting('request.jwt.claim.sub'),'')::uuid").replace("SECURITY DEFINER", "");
        for (const object of objects) definition = definition.split(`public.${object}`).join(`pg_temp.${object}`);
        await sql.unsafe(definition);
      }
      const viewer = crypto.randomUUID();
      await sql`SELECT set_config('request.jwt.claim.sub',${viewer},true),set_config('test.staff','false',true),set_config('test.access','true',true)`;
      await sql`INSERT INTO pg_temp.account_preferences(user_id,email,content_categories) VALUES(${viewer},'fixture',ARRAY['women','adaptive'])`;
      const creators: Record<string, string> = {};
      for (const [name, country, category, tags] of [
        ["Vault", "JP", "women", ["adaptive-creator"]], ["Heart", "JP", "women", []], ["Fill", "JP", "women", []],
        ["OtherCountry", "US", "women", []], ["OtherCategory", "JP", "men", []], ["Quiet", "JP", "women", []], ["Banned", "JP", "women", []], ["Withdrawn", "JP", "women", []], ["NotCreator", "JP", "women", []],
      ] as [string, string, string, string[]][]) {
        const id = creators[name] = crypto.randomUUID();
        await sql`INSERT INTO pg_temp.public_profiles(user_id,display_name,country,vault_side,role,adaptive_tags) VALUES(${id},${name},${country},${category},${name === "NotCreator" ? "customer" : "creator"},${tags})`;
        await sql`INSERT INTO pg_temp.feed_posts(creator_id,country_code,creator_category,caption) VALUES(${id},${country},${category},'fixture')`;
      }
      const buyer = crypto.randomUUID();
      const tx = async (creator: string, who: string, status = "completed", prefix = "unlock-", age = "1 hour") => {
        await sql`INSERT INTO pg_temp.transactions(buyer_id,creator_id,amount_usd,creator_share_usd,platform_share_usd,status,payment_id,created_at) VALUES(${who},${creators[creator]},20,18,2,${status},${prefix + crypto.randomUUID()},now()-${age}::interval)`;
      };
      await tx("Vault", buyer); await tx("Vault", buyer); // one buyer, not two unlock points
      await tx("Heart", crypto.randomUUID());
      await tx("Heart", crypto.randomUUID(), "pending");
      await tx("Heart", crypto.randomUUID(), "completed", "tip-");
      await tx("Heart", crypto.randomUUID(), "completed", "buyout-");
      await tx("Heart", crypto.randomUUID(), "completed", "unlock-", "25 hours");
      await tx("Heart", creators.Heart); // self activity cannot win
      const bannedBuyer = crypto.randomUUID();
      await sql`INSERT INTO pg_temp.account_bans(user_id,reason) VALUES(${bannedBuyer},'fixture'),(${creators.Banned},'fixture')`;
      await tx("Heart", bannedBuyer);
      await sql`INSERT INTO pg_temp.creator_consent_withdrawals(creator_id,kind) VALUES(${creators.Withdrawn},'fixture')`;
      for (const n of ["OtherCountry", "OtherCategory", "Banned", "Withdrawn", "NotCreator"]) await tx(n, crypto.randomUUID());
      const heart = async (name: string, who: string = crypto.randomUUID(), age = "1 hour") => {
        await sql`INSERT INTO pg_temp.creator_hearts(user_id,creator_id,created_at) VALUES(${who},${creators[name]},now()-${age}::interval)`;
      };
      await heart("Vault"); await heart("Vault");
      const repeated = crypto.randomUUID();
      await heart("Heart", repeated);
      const [heartPost] = await sql`SELECT id FROM pg_temp.feed_posts WHERE creator_id=${creators.Heart}`;
      await sql`INSERT INTO pg_temp.feed_post_likes(post_id,user_id) VALUES(${heartPost.id},${repeated})`;
      for (let i = 0; i < 5; i++) await heart("Fill");
      await heart("Quiet", crypto.randomUUID(), "25 hours");
      await heart("Quiet", creators.Quiet); await heart("Quiet", bannedBuyer);
      const list = () => sql`SELECT * FROM pg_temp.get_trending_creators('JP','women',12)`;
      const ranked = await list();
      expect(ranked.map(r => r.display_name)).toEqual(["Vault", "Heart", "Fill"]);
      expect(Object.keys(ranked[0]).sort()).toEqual(["creator_id", "display_name", "trend_rank"]);
      expect(await sql`SELECT * FROM pg_temp.get_trending_creators('JP','women',1)`).toHaveLength(1);
      expect(await sql`SELECT * FROM pg_temp.get_trending_creators('JP','women',0)`).toHaveLength(0);
      expect(await sql`SELECT * FROM pg_temp.get_trending_creators('JP','men',12)`).toHaveLength(0);
      expect((await sql`SELECT display_name FROM pg_temp.get_trending_creators('JP','adaptive',12)`).map(r => r.display_name)).toEqual(["Vault"]);
      // New daily interest can trend an older post: the activity window is not a post-age limit.
      await sql`UPDATE pg_temp.feed_posts SET created_at=now()-interval '8 days' WHERE creator_id=${creators.Vault}`;
      expect((await sql`SELECT display_name FROM pg_temp.get_feed_posts('JP','women','trending',0)`).map(r => r.display_name)).toEqual(["Vault", "Heart", "Fill"]);
      expect(await sql`SELECT * FROM pg_temp.get_feed_posts('JP','women','trending',20)`).toHaveLength(0);
      await sql`UPDATE pg_temp.account_preferences SET content_categories='{}' WHERE user_id=${viewer}`;
      expect(await list()).toHaveLength(0);
      await sql`SELECT set_config('test.access','false',true)`;
      expect(await list()).toHaveLength(0);
      await sql`SELECT set_config('test.access','true',true),set_config('request.jwt.claim.sub','',true)`;
      expect(await list()).toHaveLength(0);
      throw rollback;
    }).catch(error => { if (error !== rollback) throw error; });
  });

  it("denies anonymous execution and publishes no buyer or financial fields", async () => {
    const [row] = await db!`SELECT has_function_privilege('anon','public.get_trending_creators(text,text,integer)','EXECUTE') AS anon,has_function_privilege('authenticated','public.get_trending_creators(text,text,integer)','EXECUTE') AS member,pg_get_function_result('public.get_trending_creators(text,text,integer)'::regprocedure) AS result`;
    expect(row.anon).toBe(false);
    expect(row.member).toBe(true);
    expect(row.result).toBe("TABLE(creator_id uuid, display_name text, trend_rank bigint)");
  });
});