import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ url: vi.fn() }));
vi.mock('@/lib/selectedPrivateMedia', () => ({ selectedPrivateMediaUrl: mocks.url }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => { const q: any = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { upload_path: 'owner/sky.jpg' }, error: null }) }; return q; },
} }));
import { useProfileBackdrop, defaultProfileBackdrop } from '@/hooks/useProfileBackdrop';
import ProfileAvatar from '@/components/ProfileAvatar';
function Backdrop() { const b = useProfileBackdrop('owner'); return <img alt="Backdrop" src={b.src} />; }
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it('loads a checked backdrop URL and removes it when refresh denies access', async () => {
  mocks.url.mockResolvedValueOnce('https://example.test/checked').mockResolvedValueOnce(undefined);
  render(<Backdrop />);
  await waitFor(() => expect(screen.getByAltText('Backdrop')).toHaveAttribute('src', 'https://example.test/checked'));
  expect(mocks.url).toHaveBeenCalledWith('profile-backdrops', 'owner/sky.jpg');
  await act(async () => { window.dispatchEvent(new Event('dtt-profile-backdrop')); });
  await waitFor(() => expect(screen.getByAltText('Backdrop')).toHaveAttribute('src', defaultProfileBackdrop().src));
});
it('loads portraits through the checked gate and discards a superseded portrait', async () => {
  mocks.url.mockResolvedValueOnce('https://example.test/portrait').mockResolvedValueOnce(undefined);
  const { container, rerender } = render(<ProfileAvatar creatorPhotoPath="owner/portrait.jpg" />);
  await waitFor(() => expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.test/portrait'));
  expect(mocks.url).toHaveBeenCalledWith('creator-profile-photos', 'owner/portrait.jpg');
  rerender(<ProfileAvatar creatorPhotoPath="owner/withdrawn.jpg" />);
  await waitFor(() => expect(container.querySelector('img')).toBeNull());
});
