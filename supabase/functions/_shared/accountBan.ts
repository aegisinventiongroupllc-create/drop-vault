/** True when the account is banned, and also when the ban lookup fails: private media links fail closed. */
export async function accountIsBanned(db: any, userId: string): Promise<boolean> {
  try {
    const { data, error } = await db.from('account_bans').select('user_id').eq('user_id', userId).maybeSingle();
    return !!error || !!data;
  } catch {
    return true;
  }
}
