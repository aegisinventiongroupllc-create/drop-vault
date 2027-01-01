import { createClient } from "npm:@supabase/supabase-js@2";

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { playbackLifetime } from '../_shared/mediaAccess.ts';
import { deliveryUrl } from '../_shared/bunnyStream.ts';
import { accountIsBanned } from '../_shared/accountBan.ts';
import { adultAccessAllowed } from '../_shared/adultAccess.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }
    const token = authHeader.slice("Bearer ".length);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: claimsData, error: claimsErr } = await admin.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims?.sub) {
      return json({ error: "Unauthorized" }, 401);
    }
    const uid = claimsData.claims.sub as string;
    // A banned account loses vault playback, like purchased copies and request deliveries.
    if (await accountIsBanned(admin, uid)) return json({ error: "ACCOUNT_LOCKED" }, 403);
    // Adult media opens only to verified adults, creators and administrators, even with a paid unlock.
    if (!(await adultAccessAllowed(admin, uid))) return json({ error: "AGE_VERIFICATION_REQUIRED" }, 403);

    const body = await req.json().catch(() => ({}));
    const creatorId = body?.creator_id as string;
    if (typeof creatorId!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(creatorId)) return json({error:"Invalid creator"},400);
    const offset=body.offset ?? 0;
    if (!Number.isSafeInteger(offset) || offset<0) return json({error:"Invalid page"},400);

    // Authorize: self, admin, or active subscription
    let allowed = uid === creatorId;
    if (!allowed) {
      const { data: roles } = await admin
        .from("user_roles")
        .select("role")
        .eq("user_id", uid)
        .eq("role", "admin")
        .maybeSingle();
      if (roles) allowed = true;
    }
    if (!allowed) {
      const { data: sub } = await admin
        .from("subscriptions")
        .select("expires_at,status")
        .eq("customer_id", uid)
        .eq("creator_id", creatorId)
        .maybeSingle();
      if (sub && sub.status === "active" && new Date(sub.expires_at) > new Date()) {
        allowed = true;
      }
    }
    if (!allowed) return json({ error: "LOCKED" }, 403);

    const { data: media, error: mediaErr } = await admin
      .from("creator_media")
      .select("id, title, storage_path, media_type, created_at, views, allow_permanent_buyout, library_slot")
      .eq("creator_id", creatorId)
      .eq("bucket", "vault")
      .order("created_at", { ascending: false }).order("id",{ascending:false}).range(offset,offset+24);
    if (mediaErr) return json({ error: mediaErr.message }, 500);

    // Storage objects are namespaced under the owning creator's UUID. Never let
    // a creator_media row reference another creator's private object.
    const ownerPrefix = `${creatorId}/`;
    let ownedMedia = (media ?? []).slice(0,24).filter((m) =>
      typeof m.storage_path === "string" &&
      m.storage_path.startsWith(ownerPrefix) &&
      !m.storage_path.includes("..")
    );
    const {data:reviewRole}=await admin.from('user_roles').select('role').eq('user_id',uid).eq('role','admin').maybeSingle();
    if(uid!==creatorId&&!reviewRole){
      const {data: purchases,error: purchaseError}=await admin.from('video_early_access').select('video_id').eq('customer_id',uid);
      if(purchaseError)return json({error:'Playback temporarily unavailable'},503);
      const earlyIds=new Set((purchases??[]).map(p=>p.video_id));
      ownedMedia=ownedMedia.filter(m=>m.library_slot!=='early_access'||earlyIds.has(m.id));
      const results=await Promise.all(ownedMedia.map(async m=>{const {data,error}=await admin.rpc('content_is_cleared',{_bucket:'vault',_path:m.storage_path});return !error&&data===true?m:null;}));
      ownedMedia=results.filter((m):m is NonNullable<typeof m>=>m!==null);
    }
    const paths = ownedMedia.map((m) => m.storage_path);
    const urlMap: Record<string, string> = {};
    let accessUntil: string | null = null;
    if (uid!==creatorId) {
      const {data:role}=await admin.from("user_roles").select("role").eq("user_id",uid).eq("role","admin").maybeSingle();
      if(!role){const {data:sub}=await admin.from("subscriptions").select("expires_at").eq("customer_id",uid).eq("creator_id",creatorId).eq("status","active").gt("expires_at",new Date().toISOString()).maybeSingle();if(!sub)return json({error:"LOCKED"},403);accessUntil=sub.expires_at;}
    }
    const linkSeconds=playbackLifetime(accessUntil);
    if(linkSeconds<1)return json({error:"LOCKED"},403);
    if (paths.length) {
      const { data: signed,error: signingError } = await admin.storage
        .from("vault")
        .createSignedUrls(paths, linkSeconds);
      if(signingError)return json({error:'Playback temporarily unavailable'},503);
      signed?.forEach((s: any, i: number) => {
        if (s.signedUrl) urlMap[paths[i]] = s.signedUrl;
      });
      await Promise.all(paths.map(async path => {
        try { const url=await deliveryUrl(admin,'vault',path,linkSeconds);if(url)urlMap[path]=url; }
        catch { delete urlMap[path]; }
      }));
    }

    const ids = ownedMedia.map((m) => m.id);
    const owned = new Set<string>();
    if (ids.length) {
      const { data: perm } = await admin.from("user_permanent_library").select("video_id").eq("customer_id", uid).in("video_id", ids);
      perm?.forEach((p: { video_id: string }) => owned.add(p.video_id));
    }
    const items = ownedMedia.map(({ storage_path: _p, ...m }) => ({ ...m, owned: owned.has(m.id), url: urlMap[_p] ?? null }));
    return json({ items,has_more:(media?.length??0)>24,access_until:accessUntil,link_seconds:linkSeconds });
  } catch (e: any) {
    return json({ error: e?.message ?? "Unexpected error" }, 500);
  }
});