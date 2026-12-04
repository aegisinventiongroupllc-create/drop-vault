import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ sign: vi.fn() }));
vi.mock('@/lib/teaserUrls', () => ({ signTeaser: mocks.sign, signTeasers: vi.fn(), TEASER_REFRESH_MS: 50000 }));
vi.mock('@/components/ProfileAvatar', () => ({ default: () => null }));
vi.mock('@/components/ProtectedVideo', () => ({ default: () => null }));
import { ShelfTeaser } from '@/components/TeaserShelves';
beforeEach(() => {
  vi.useFakeTimers(); mocks.sign.mockReset();
  mocks.sign.mockResolvedValue({ data: { signedUrl: 'https://example.test/renewed' }, error: null });
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
it('rechecks an active teaser at 50 seconds rather than after the one-minute link expires', async () => {
  const item = { id: 'test', creator: 'Creator', creatorAvatar: {}, title: 'Test', description: '', likes: 0, comments: 0, color: '', vault: 'women' as const, country: 'US', storagePath: 'owner/test.mp4' };
  const view = render(<ShelfTeaser item={item} active onPlay={() => {}} onCreatorClick={() => {}} unlocked={false} />);
  await act(async () => { await Promise.resolve(); });
  expect(mocks.sign).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(49999); });
  expect(mocks.sign).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(mocks.sign).toHaveBeenCalledTimes(2);
  view.unmount(); await vi.advanceTimersByTimeAsync(50000);
  expect(mocks.sign).toHaveBeenCalledTimes(2);
});