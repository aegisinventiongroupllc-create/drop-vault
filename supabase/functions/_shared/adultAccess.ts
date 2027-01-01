/**
 * True only when the account may see adult media: a verified adult customer (or an existing paid pass),
 * a creator or an administrator. Any lookup failure answers false: private media links fail closed.
 */
export async function adultAccessAllowed(db: any, userId: string): Promise<boolean> {
  try {
    const [roles, verified] = await Promise.all([
      db.from('user_roles').select('role').eq('user_id', userId).in('role', ['admin', 'creator']).limit(1),
      db.rpc('has_active_entry_pass', { _user_id: userId }),
    ]);
    if (roles.error || verified.error) return false;
    return (roles.data?.length ?? 0) > 0 || verified.data === true;
  } catch {
    return false;
  }
}
