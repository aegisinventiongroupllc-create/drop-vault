import { supabase } from '@/integrations/supabase/client';
import { getAdminPasscode } from '@/lib/adminSession';
/** A checked link, not a storage capability: access is revalidated on each media request. */
export async function selectedPrivateMediaUrl(bucket: 'profile-backdrops' | 'creator-profile-photos' | 'teasers', path: string): Promise<string | undefined> {
  const { data, error } = await supabase.functions.invoke('selected-private-media', {
    body: { bucket, path },
    ...(bucket === 'teasers' ? { headers: { 'x-admin-passcode': getAdminPasscode() } } : {}),
  });
  return !error && typeof data?.url === 'string' ? data.url : undefined;
}
