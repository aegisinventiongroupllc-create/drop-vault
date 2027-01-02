import { describe, expect, it } from 'vitest';
import { checkSelectedMedia, selectedMediaAllowed, type MediaAccessState } from '../../supabase/functions/_shared/selectedMediaAccess';
const viewer = '11111111-1111-4111-8111-111111111111';
const owner = '22222222-2222-4222-8222-222222222222';
const state: MediaAccessState = { banned: false, admin: false, owner: false, creator: false, ownerCreator: true, pass: true, selected: true, cleared: true };
function mockDb(s: MediaAccessState, failure = false) {
  const result = (data: unknown) => Promise.resolve({ data, error: failure ? new Error('unavailable') : null });
  return {
    rpc: (name: string, args: any) => result(name === 'has_role' ? (args._role === 'admin' ? s.admin : args._user_id === owner ? s.ownerCreator : s.creator) : name === 'creator_adult_approved' ? s.creator : name === 'has_active_entry_pass' ? s.pass : s.cleared),
    from: (table: string) => { const q: any = { select: () => q, eq: () => q, maybeSingle: () => result(table === 'account_bans' ? s.banned ? { user_id: viewer } : null : s.selected ? { user_id: owner, shows_nudity: s.nudity === true } : null) }; return q; },
  };
}
describe('selected private media requests', () => {
  it('stops backdrop reads on the next request after the pass is removed', async () => {
    const live = { ...state }, db = mockDb(live);
    expect(await checkSelectedMedia(db, viewer, 'profile-backdrops', `${owner}/sky.jpg`)).toBe(true);
    live.pass = false;
    expect(await checkSelectedMedia(db, viewer, 'profile-backdrops', `${owner}/sky.jpg`)).toBe(false);
  });
  it('stops portrait reads on the next request after clearance is withdrawn', async () => {
    const live = { ...state }, db = mockDb(live);
    expect(await checkSelectedMedia(db, viewer, 'creator-profile-photos', `${owner}/portrait.mp4`)).toBe(true);
    live.cleared = false;
    expect(await checkSelectedMedia(db, viewer, 'creator-profile-photos', `${owner}/portrait.mp4`)).toBe(false);
  });
  it('stops teaser reads on the next request after the administrator role is removed', async () => {
    const live = { ...state, admin: true }, db = mockDb(live);
    expect(await checkSelectedMedia(db, viewer, 'teasers', `${owner}/teaser.mp4`)).toBe(true);
    live.admin = false;
    expect(await checkSelectedMedia(db, viewer, 'teasers', `${owner}/teaser.mp4`)).toBe(false);
  });
  it.each(['profile-backdrops', 'creator-profile-photos', 'teasers'] as const)('fails closed when access checks fail for %s', async bucket => {
    expect(await checkSelectedMedia(mockDb({ ...state, admin: true }, true), viewer, bucket, `${owner}/file.jpg`)).toBe(false);
  });
  it.each(['profile-backdrops', 'creator-profile-photos', 'teasers'] as const)('denies banned viewers even with owner/admin access for %s', bucket => {
    expect(selectedMediaAllowed(bucket, { ...state, banned: true, admin: true, owner: true })).toBe(false);
  });
  it('preserves owner previews of unselected/private backdrops and portraits', () => {
    for (const bucket of ['profile-backdrops', 'creator-profile-photos'] as const) expect(selectedMediaAllowed(bucket, { ...state, owner: true, pass: false, selected: false, cleared: false })).toBe(true);
  });
  it('denies unselected portraits and backdrops', () => {
    for (const bucket of ['profile-backdrops', 'creator-profile-photos'] as const) expect(selectedMediaAllowed(bucket, { ...state, selected: false })).toBe(false);
  });
  it('withholds a nudity-marked creator picture from unverified accounts and keeps other pictures visible', async () => {
    const unverified = { ...state, pass: false };
    expect(selectedMediaAllowed('creator-profile-photos', { ...unverified, nudity: false })).toBe(true);
    expect(selectedMediaAllowed('creator-profile-photos', { ...unverified, nudity: true })).toBe(false);
    expect(selectedMediaAllowed('creator-profile-photos', { ...state, nudity: true })).toBe(true);
    expect(selectedMediaAllowed('creator-profile-photos', { ...unverified, creator: true, nudity: true })).toBe(true);
    expect(selectedMediaAllowed('creator-profile-photos', { ...unverified, owner: true, nudity: true })).toBe(true);
    const live = { ...unverified, nudity: true }, db = mockDb(live);
    expect(await checkSelectedMedia(db, viewer, 'creator-profile-photos', `${owner}/portrait.jpg`)).toBe(false);
    live.nudity = false;
    expect(await checkSelectedMedia(db, viewer, 'creator-profile-photos', `${owner}/portrait.jpg`)).toBe(true);
  });
  it('never uses paid access as administrator teaser authority', () => {
    expect(selectedMediaAllowed('teasers', state)).toBe(false);
  });
});
