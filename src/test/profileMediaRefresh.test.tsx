import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Creator photos use a server-checked link (selected-private-media); customer cartoons still use a storage link.
const mocks = vi.hoisted(() => ({ sign: vi.fn(), rows: vi.fn(), checked: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  storage: { from: (bucket: string) => ({ createSignedUrl: (path: string, seconds: number) => mocks.sign(bucket, path, seconds) }) },
  functions: { invoke: mocks.checked },
  from: () => ({ select: () => ({ eq: () => ({ order: mocks.rows }) }) }),
} }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/components/CreatorPortraitVideo', () => ({ default: () => null }));
import ProfileAvatar from '@/components/ProfileAvatar';
import CreatorProfilePhotoGallery from '@/components/CreatorProfilePhotoGallery';

beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks();
  mocks.sign.mockResolvedValue({ data: { signedUrl: 'https://example.test/current' }, error: null });
  mocks.checked.mockResolvedValue({ data: { url: 'https://example.test/checked' }, error: null });
  mocks.rows.mockResolvedValue({ data: [{ id: 'photo', storage_path: 'owner/photo.jpg', is_active: false }], error: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });
const settle = async () => { await act(async () => { await Promise.resolve(); }); };

describe('portrait links stay fresh without extending access', () => {
  const photoRequest = ['selected-private-media', { body: { bucket: 'creator-profile-photos', path: 'owner/photo.jpg' } }];
  it('asks the server for a new creator portrait link every 50 seconds and stops when it leaves the screen', async () => {
    const view = render(<ProfileAvatar creatorPhotoPath="owner/photo.jpg" />);
    await settle();
    expect(mocks.checked).toHaveBeenCalledWith(...photoRequest);
    expect(mocks.sign).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(50000); });
    expect(mocks.checked).toHaveBeenCalledTimes(2);
    view.unmount();
    await vi.advanceTimersByTimeAsync(60000);
    expect(mocks.checked).toHaveBeenCalledTimes(2);
  });
  it('renews the customer cartoon before its one-hour link expires', async () => {
    render(<ProfileAvatar config={{ portraitPath: 'owner/cartoon.webp' }} />);
    await settle();
    await act(async () => { await vi.advanceTimersByTimeAsync(3500000); });
    expect(mocks.sign).toHaveBeenCalledTimes(2);
    expect(mocks.sign).toHaveBeenLastCalledWith('profile-avatars', 'owner/cartoon.webp', 3600);
  });
  it('does not reuse a gallery link after leaving and returning', async () => {
    const view = render(<CreatorProfilePhotoGallery creatorId="owner" />);
    await settle(); view.unmount();
    render(<CreatorProfilePhotoGallery creatorId="owner" />); await settle();
    expect(mocks.checked).toHaveBeenCalledTimes(2);
  });
  it('refreshes gallery authorization at 50 seconds instead of retaining expired links', async () => {
    render(<CreatorProfilePhotoGallery creatorId="owner" />); await settle();
    await act(async () => { await vi.advanceTimersByTimeAsync(50000); });
    expect(mocks.checked).toHaveBeenCalledTimes(2);
    expect(mocks.checked).toHaveBeenLastCalledWith(...photoRequest);
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});
