import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { gateDenied, gateExpiry, gateToken, readGateToken, streamPrivateObject } from '../_shared/mediaGate.ts';
import { checkSelectedMedia } from '../_shared/selectedMediaAccess.ts';
const schema = z.object({ bucket: z.enum(['profile-backdrops', 'creator-profile-photos', 'teasers']), path: z.string().min(1).max(1024).refine(p => !p.includes('..') && !p.startsWith('/') && !p.includes('\\')) });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const db = createClient(url, key);
    if (req.method === 'GET' || req.method === 'HEAD') {
      const claims = await readGateToken(new URL(req.url).searchParams.get('t'), key);
      const parsed = schema.safeParse({ bucket: claims?.b, path: claims?.p });
      if (!claims || !parsed.success || !await checkSelectedMedia(db, claims.u, parsed.data.bucket, parsed.data.path)) return gateDenied();
      // No signed-storage redirect, CDN capability or cache: this request itself checks current access.
      return await streamPrivateObject(req, url, key, parsed.data.bucket, parsed.data.path);
    }
    if (req.method !== 'POST') return gateDenied(405);
    const auth = req.headers.get('Authorization') ?? '';
    if (!auth.startsWith('Bearer ')) return gateDenied(401);
    const { data, error } = await db.auth.getUser(auth.slice(7));
    if (error || !data.user) return gateDenied(401);
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid media request' }, 400);
    const { bucket, path } = parsed.data;
    if (!await checkSelectedMedia(db, data.user.id, bucket, path)) return gateDenied();
    // Teaser previews preserve the dashboard's second-factor requirement at issuance.
    if (bucket === 'teasers') {
      const code = Deno.env.get('ADMIN_PASSCODE');
      if (!code || req.headers.get('x-admin-passcode') !== code) return gateDenied();
    }
    const e = gateExpiry(300);
    const t = await gateToken({ u: data.user.id, b: bucket, p: path, e }, key);
    return json({ url: `${url}/functions/v1/selected-private-media?t=${t}` });
  } catch { return gateDenied(); }
});
