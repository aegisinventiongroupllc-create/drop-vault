// Checked delivery: a gate link carries only a signed description of one file request.
// It is not an entitlement — the calling function re-verifies the viewer on every request
// (each video chunk included) before any bytes leave private storage.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

export type GateClaims = { u: string; b: string; p: string; e: number; r?: string };
/** Largest slice of a video served per verified request, so a withdrawal stops playback within one slice. */
export const GATE_CHUNK_BYTES = 4 * 1024 * 1024;
const encoder = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const signingKey = (secret: string) => crypto.subtle.importKey('raw', encoder.encode(`dtt-media-gate-v1:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export async function gateToken(claims: GateClaims, secret: string): Promise<string> {
  const body = b64(encoder.encode(JSON.stringify(claims)));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', await signingKey(secret), encoder.encode(body)));
  return `${body}.${b64(mac)}`;
}

export async function readGateToken(token: unknown, secret: string, now = Date.now()): Promise<GateClaims | null> {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [body, mac, extra] = token.split('.');
  if (!body || !mac || extra !== undefined) return null;
  try {
    if (!await crypto.subtle.verify('HMAC', await signingKey(secret), unb64(mac), encoder.encode(body))) return null;
    const claims = JSON.parse(new TextDecoder().decode(unb64(body)));
    if (typeof claims?.u !== 'string' || typeof claims.b !== 'string' || typeof claims.p !== 'string' || typeof claims.e !== 'number') return null;
    if (claims.e * 1000 <= now || claims.p.includes('..') || claims.p.startsWith('/')) return null;
    return claims as GateClaims;
  } catch { return null; }
}

/** Expiry on a fixed grid, so the same file keeps the same link across refreshes and playback is not restarted. */
export const gateExpiry = (windowSeconds: number, now = Date.now()) => (Math.floor(now / 1000 / windowSeconds) + 2) * windowSeconds;

/** The slice of a requested byte range that one verified request may return. */
export function boundedRange(header: string | null, chunk = GATE_CHUNK_BYTES): string | null {
  if (!header) return null;
  const match = /^bytes=(\d+)-(\d*)$/.exec(header.trim());
  if (!match) return header;
  const start = Number(match[1]), asked = match[2] === '' ? Infinity : Number(match[2]);
  if (!Number.isSafeInteger(start) || asked < start) return header;
  return `bytes=${start}-${Math.min(asked, start + chunk - 1)}`;
}

export const gateDenied = (status = 403) => new Response('Unavailable', { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' } });

/** Streams one private object after the caller has verified the viewer for this request. */
export async function streamPrivateObject(req: Request, url: string, key: string, bucket: string, path: string): Promise<Response> {
  if (path.includes('..') || path.startsWith('/')) return gateDenied(404);
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, apikey: key };
  const range = boundedRange(req.headers.get('Range'));
  if (range) headers.Range = range;
  const source = await fetch(`${url}/storage/v1/object/authenticated/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`, { headers });
  if (!source.ok || !source.body) { await source.body?.cancel(); return gateDenied(source.status === 416 ? 416 : 404); }
  const out = new Headers({ ...corsHeaders, 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Accept-Ranges': 'bytes', 'Content-Disposition': 'inline', 'Cross-Origin-Resource-Policy': 'cross-origin' });
  for (const name of ['Content-Type', 'Content-Length', 'Content-Range']) { const value = source.headers.get(name); if (value) out.set(name, value); }
  // Never let an uploaded file run as a page on the backend's address.
  if (/html|xml|javascript/i.test(out.get('Content-Type') ?? '')) out.set('Content-Type', 'application/octet-stream');
  return new Response(req.method === 'HEAD' ? null : source.body, { status: source.status, headers: out });
}
