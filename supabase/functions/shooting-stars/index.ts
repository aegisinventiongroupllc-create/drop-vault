import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { gateDenied, streamPrivateObject } from '../_shared/mediaGate.ts';

// Public by design: returns only what the owner chose to show before sign-in — an
// admin-picked, approved creator's handle, country and cleared profile picture. The picture is
// streamed only while that creator is still a picked, eligible, cleared star at the moment of the request.
const schema = z.object({ country: z.string().regex(/^[A-Za-z]{2}$/).optional() });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const handlePattern = /^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$/;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return json({ error: 'Unavailable' }, 503);
    if (req.method === 'GET' || req.method === 'HEAD') {
      const handle = new URL(req.url).searchParams.get('star') ?? '';
      if (!handlePattern.test(handle)) return gateDenied(404);
      const db = createClient(url, key);
      const { data: path, error } = await db.rpc('shooting_star_photo', { _handle: handle });
      if (error || typeof path !== 'string' || !path) return gateDenied(404);
      return await streamPrivateObject(req, url, key, 'creator-profile-photos', path);
    }
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    const parsed = schema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'Invalid request', fields: parsed.error.flatten().fieldErrors }, 400);
    const db = createClient(url, key);
    const { data, error } = await db.rpc('shooting_star_candidates', { _country: parsed.data.country?.toUpperCase() ?? null });
    if (error) return json({ error: 'Unavailable' }, 503);
    const stars = (data ?? []).flatMap((row: { display_name: string; country: string | null; photo_path: string }) =>
      row.photo_path.includes('..') || !handlePattern.test(row.display_name) ? [] : [{ handle: row.display_name, country: row.country, photo: `${url}/functions/v1/shooting-stars?star=${encodeURIComponent(row.display_name)}` }]);
    return json({ stars });
  } catch { return json({ error: 'Unavailable' }, 503); }
});
