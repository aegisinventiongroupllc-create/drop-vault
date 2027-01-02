export type SelectedBucket = 'profile-backdrops' | 'creator-profile-photos' | 'teasers';
export type MediaAccessState = {
  banned: boolean; admin: boolean; owner: boolean; creator: boolean;
  ownerCreator: boolean; pass: boolean; selected: boolean; cleared: boolean;
  /** Portrait marked as showing nudity: only verified adults, creators, its owner and administrators receive it. */
  nudity?: boolean;
};
/** Match existing private-object policies, but evaluate again before every response. */
export function selectedMediaAllowed(bucket: SelectedBucket, s: MediaAccessState): boolean {
  if (s.banned) return false;
  if (bucket === 'teasers') return s.admin;
  if (s.admin || s.owner) return true;
  if (bucket === 'creator-profile-photos') return s.selected && s.cleared && (!s.nudity || s.pass || s.creator);
  return s.selected && s.ownerCreator && (s.pass || s.creator) && s.cleared;
}
export async function checkSelectedMedia(db: any, user: string, bucket: SelectedBucket, path: string): Promise<boolean> {
  const owner = path.split('/')[0];
  if (!/^[0-9a-f-]{36}$/i.test(owner) && bucket !== 'teasers') return false;
  const [ban, admin, creator, ownerCreator, pass, cleared, selected] = await Promise.all([
    db.from('account_bans').select('user_id').eq('user_id', user).maybeSingle(),
    db.rpc('has_role', { _user_id: user, _role: 'admin' }),
    db.rpc('has_role', { _user_id: user, _role: 'creator' }),
    bucket === 'profile-backdrops' ? db.rpc('has_role', { _user_id: owner, _role: 'creator' }) : Promise.resolve({ data: false }),
    db.rpc('has_active_entry_pass', { _user_id: user }),
    bucket === 'teasers' ? Promise.resolve({ data: false }) : db.rpc('content_is_cleared', { _bucket: bucket, _path: path }),
    bucket === 'profile-backdrops' ? db.from('profile_backdrop_settings').select('user_id').eq('user_id', owner).eq('upload_path', path).maybeSingle()
      : bucket === 'creator-profile-photos' ? db.from('creator_profile_photos').select('creator_id, shows_nudity').eq('creator_id', owner).eq('storage_path', path).eq('is_active', true).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if ([ban, admin, creator, ownerCreator, pass, cleared, selected].some(r => r.error)) return false;
  return selectedMediaAllowed(bucket, { banned: !!ban.data, admin: admin.data === true, owner: user === owner,
    creator: creator.data === true, ownerCreator: ownerCreator.data === true, pass: pass.data === true,
    selected: !!selected.data, cleared: cleared.data === true,
    // Anything but an explicit "no nudity" is treated as nudity, so a failed read never shows the picture.
    nudity: bucket === 'creator-profile-photos' && selected.data?.shows_nudity !== false });
}
