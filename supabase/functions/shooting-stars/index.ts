import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

// Public by design: returns only what the owner chose to show before sign-in — an
// admin-picked, approved creator's handle, country and cleared profile picture.
const schema = z.object({ country: z.string().regex(/^[A-Za-z]{2}$/).optional() });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const STAR_LINK_SECONDS = 300;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return json({ error: 'Unavailable' }, 503);
    const parsed = schema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'Invalid request', fields: parsed.error.flatten().fieldErrors }, 400);
    const db = createClient(url, key);
    const { data, error } = await db.rpc('shooting_star_candidates', { _country: parsed.data.country?.toUpperCase() ?? null });
    if (error) return json({ error: 'Unavailable' }, 503);
    const stars = (await Promise.all((data ?? []).map(async (row: { display_name: string; country: string | null; photo_path: string }) => {
      if (row.photo_path.includes('..')) return null;
      const signed = await db.storage.from('creator-profile-photos').createSignedUrl(row.photo_path, STAR_LINK_SECONDS);
      if (signed.error || !signed.data?.signedUrl) return null;
      return { handle: row.display_name, country: row.country, photo: signed.data.signedUrl };
    }))).filter(Boolean);
    return json({ stars, link_seconds: STAR_LINK_SECONDS });
  } catch { return json({ error: 'Unavailable' }, 503); }
});
