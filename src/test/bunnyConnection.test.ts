// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUNNY_LIBRARY, BUNNY_HOST, bunnyApi } from '../../supabase/functions/_shared/bunnyStream';

afterEach(() => vi.unstubAllGlobals());

describe('Owner-confirmed replacement Bunny library', () => {
  it('targets library 832174 rather than the retired library', async () => {
    vi.stubGlobal('Deno', { env: { get: (name: string) => name === 'BUNNY_STREAM_API_KEY' ? 'non-secret-fixture' : undefined } });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ totalItems: 0 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await bunnyApi('/videos');
    expect(BUNNY_LIBRARY).toBe(832174);
    expect(fetchMock).toHaveBeenCalledWith('https://video.bunnycdn.com/library/832174/videos', expect.objectContaining({ method: 'GET' }));
  });

  it('uses the delivery host reported by the replacement library', () => {
    expect(BUNNY_HOST).toBe('vz-befb059d-6a7.b-cdn.net');
  });
});