/**
 * True only when the account may see adult media: a verified adult customer (or an existing paid pass),
 * a creator whose adult ID was approved, or an administrator in good standing. Choosing the creator account type
 * alone opens nothing. Any lookup failure answers false: private media links fail closed.
 */
export async function adultAccessAllowed(db: any, userId: string): Promise<boolean> {
  try {
    const [admin, creator, verified] = await Promise.all([
      db.rpc('has_role', { _user_id: userId, _role: 'admin' }),
      db.rpc('creator_adult_approved', { _uid: userId }),
      db.rpc('has_active_entry_pass', { _user_id: userId }),
    ]);
    if (admin.error || creator.error || verified.error) return false;
    return admin.data === true || creator.data === true || verified.data === true;
  } catch {
    return false;
  }
}
