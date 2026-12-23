// @vitest-environment node
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { CLEAN_TEMP_SCHEMA_SQL } from "./tempSchemaCleanup";
import { BROWSING_CATEGORIES, matchesBrowsingCategories } from "@/lib/creatorCategories";
const db = process.env.SUPABASE_DB_URL ? postgres(process.env.SUPABASE_DB_URL, { max: 1, prepare: false, connect_timeout: 30 }) : null;
afterAll(async () => { await db?.end(); });
describe.skipIf(!db)("deployed seven-page rules", () => {
  it("matches server and browser choices for all seven pages, including removal and empty picks", async () => {
    await db!.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      for (const name of ["creator_browsing_pages", "matches_browsing_categories"]) {
        const [row] = await sql`SELECT pg_get_functiondef(oid) definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=${name}`;
        await sql.unsafe(String(row.definition).split("public.creator_browsing_pages").join("pg_temp.creator_browsing_pages").split("public.matches_browsing_categories").join("pg_temp.matches_browsing_categories"));
      }
      const cases = ["women", "men", "trans_women", "trans_men"].flatMap(side => [[], ["gay-men"], ["lesbian-women"], ["adaptive-creator"], ["muscle-athletic"], ["gay-men", "mobility-aid-wheelchair-user"]].flatMap(tags => [[], ...BROWSING_CATEGORIES.map(page => [page])].map(picks => ({ side, tags, picks }))));
      const rows = await sql`SELECT x.value fixture,pg_temp.matches_browsing_categories(x.value->>'side',ARRAY(SELECT jsonb_array_elements_text(x.value->'tags')),ARRAY(SELECT jsonb_array_elements_text(x.value->'picks'))) AS matches FROM jsonb_array_elements(${sql.json(cases)}::jsonb) x(value)`;
      for (const row of rows) expect(row.matches).toBe(matchesBrowsingCategories(row.fixture.side, row.fixture.tags, row.fixture.picks));
    });
  });
  it("saves all seven choices only to the caller and rejects unknown choices", async () => {
    await db!.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      await sql.unsafe("CREATE TEMP TABLE account_preferences(LIKE public.account_preferences INCLUDING DEFAULTS INCLUDING CONSTRAINTS)");
      const [row] = await sql`SELECT pg_get_functiondef('public.save_my_content_preferences(text[])'::regprocedure) definition`;
      await sql.unsafe(String(row.definition).split("public.save_my_content_preferences").join("pg_temp.save_my_content_preferences").split("public.account_preferences").join("pg_temp.account_preferences").split("auth.uid()").join("nullif(current_setting('test.caller'),'')::uuid"));
      const caller = crypto.randomUUID(), other = crypto.randomUUID();
      await sql`INSERT INTO pg_temp.account_preferences(user_id,email) VALUES(${caller},'fixture'),(${other},'fixture')`;
      await sql`SELECT set_config('test.caller',${caller},true)`;
      await sql`SELECT pg_temp.save_my_content_preferences(${[...BROWSING_CATEGORIES]}::text[])`;
      expect((await sql`SELECT content_categories FROM pg_temp.account_preferences WHERE user_id=${caller}`)[0].content_categories.sort()).toEqual([...BROWSING_CATEGORIES].sort());
      expect((await sql`SELECT content_categories FROM pg_temp.account_preferences WHERE user_id=${other}`)[0].content_categories).toBeNull();
      await expect(sql.savepoint(tx => tx`SELECT pg_temp.save_my_content_preferences(ARRAY['unknown'])`)).rejects.toThrow("INVALID_CATEGORIES");
      await sql`SELECT pg_temp.save_my_content_preferences('{}'::text[])`;
      expect((await sql`SELECT content_categories FROM pg_temp.account_preferences WHERE user_id=${caller}`)[0].content_categories).toEqual([]);
    });
  });
  it("does not give ordinary members or anonymous visitors access to gamer preference totals", async () => {
    const [row] = await db!`SELECT has_function_privilege('anon','public.admin_galaxy_browsing_counts()','EXECUTE') AS anon,has_function_privilege('authenticated','public.admin_galaxy_browsing_counts()','EXECUTE') AS member`;
    expect(row).toEqual({ anon: false, member: false });
  });
  it("country feeds filter identity and saved picks before pagination, and retain the entry gate", async () => {
    await db!.begin(async sql => {
      await sql.unsafe(CLEAN_TEMP_SCHEMA_SQL);
      await sql.unsafe(`CREATE TEMP TABLE account_preferences(LIKE public.account_preferences INCLUDING DEFAULTS); CREATE TEMP TABLE public_profiles(LIKE public.public_profiles); CREATE TEMP TABLE feed_posts(LIKE public.feed_posts INCLUDING DEFAULTS); CREATE TEMP TABLE creator_media(LIKE public.creator_media INCLUDING DEFAULTS); CREATE TEMP TABLE feed_post_likes(LIKE public.feed_post_likes); CREATE TEMP TABLE feed_post_comments(LIKE public.feed_post_comments); CREATE TEMP TABLE creator_paid_followers(LIKE public.creator_paid_followers); CREATE FUNCTION pg_temp.has_role(uuid,public.app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.staff')='true' $$; CREATE FUNCTION pg_temp.can_view_feed(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.entry')='true' $$;`);
      for (const table of ["transactions", "creator_hearts", "account_bans", "creator_consent_withdrawals"]) await sql.unsafe(`CREATE TEMP TABLE ${table}(LIKE public.${table} INCLUDING DEFAULTS)`);
      const objects = ["creator_browsing_pages", "matches_browsing_categories", "get_trending_creators", "get_feed_posts", "account_preferences", "public_profiles", "feed_posts", "creator_media", "feed_post_likes", "feed_post_comments", "creator_paid_followers", "transactions", "creator_hearts", "account_bans", "creator_consent_withdrawals", "has_role", "can_view_feed"];
      for (const name of objects.slice(0, 4)) {
        const [row] = await sql`SELECT pg_get_functiondef(oid) definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=${name}`;
        let body = String(row.definition).split("auth.uid()").join("current_setting('test.caller')::uuid");
        for (const object of objects) body = body.split(`public.${object}`).join(`pg_temp.${object}`);
        await sql.unsafe(body);
      }
      const caller = crypto.randomUUID();
      await sql`SELECT set_config('test.caller',${caller},true),set_config('test.staff','false',true),set_config('test.entry','true',true)`;
      await sql`INSERT INTO pg_temp.account_preferences(user_id,email,content_categories) VALUES(${caller},'fixture',ARRAY['gay_men'])`;
      await sql.unsafe(`INSERT INTO pg_temp.public_profiles(user_id,display_name,role,vault_side,adaptive_tags) SELECT gen_random_uuid(),'Unlabelled','creator','men','{}'::text[] FROM generate_series(1,25); INSERT INTO pg_temp.feed_posts(creator_id,country_code,creator_category,caption) SELECT user_id,'US','men','Unlabelled' FROM pg_temp.public_profiles;`);
      const labelled = crypto.randomUUID();
      await sql`INSERT INTO pg_temp.public_profiles(user_id,display_name,role,vault_side,adaptive_tags) VALUES(${labelled},'Labelled','creator','trans_men',ARRAY['gay-men'])`;
      await sql`INSERT INTO pg_temp.feed_posts(creator_id,country_code,creator_category,caption,created_at) VALUES(${labelled},'US','trans_men','US match',now()-interval '1 day'),(${labelled},'CA','trans_men','CA match',now())`;
      expect((await sql`SELECT caption FROM pg_temp.get_feed_posts('US','gay_men','latest',0)`).map(row => row.caption)).toEqual(["US match"]);
      expect((await sql`SELECT caption FROM pg_temp.get_feed_posts('CA','gay_men','latest',0)`).map(row => row.caption)).toEqual(["CA match"]);
      expect(await sql`SELECT * FROM pg_temp.get_feed_posts('US','men','latest',0)`).toHaveLength(0);
      await sql`UPDATE pg_temp.account_preferences SET content_categories='{}'::text[] WHERE user_id=${caller}`;
      expect(await sql`SELECT * FROM pg_temp.get_feed_posts('US','gay_men','latest',0)`).toHaveLength(0);
      await sql`SELECT set_config('test.staff','true',true),set_config('test.entry','false',true)`;
      expect(await sql`SELECT * FROM pg_temp.get_feed_posts('US','gay_men','latest',0)`).toHaveLength(0);
    });
  });
});