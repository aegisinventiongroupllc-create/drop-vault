import { describe, expect, it } from 'vitest';
import { accountIsBanned } from '../../supabase/functions/_shared/accountBan';
const user = '11111111-1111-4111-8111-111111111111';
function mockDb(outcome: { data?: unknown; error?: unknown; throws?: boolean }) {
  const q: any = { select: () => q, eq: () => q, maybeSingle: () => outcome.throws ? Promise.reject(new Error('down')) : Promise.resolve({ data: outcome.data ?? null, error: outcome.error ?? null }) };
  return { from: () => q };
}
describe('banned accounts and private video links', () => {
  it('lets an account with no ban through', async () => {
    expect(await accountIsBanned(mockDb({ data: null }), user)).toBe(false);
  });
  it('stops a banned account', async () => {
    expect(await accountIsBanned(mockDb({ data: { user_id: user } }), user)).toBe(true);
  });
  it('stops everyone when the ban list cannot be read', async () => {
    expect(await accountIsBanned(mockDb({ error: new Error('unavailable') }), user)).toBe(true);
    expect(await accountIsBanned(mockDb({ throws: true }), user)).toBe(true);
  });
});
