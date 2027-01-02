/** Retired: customer entry is free, so nobody is invited to pay. Kept so the admin screen reads "locked". */
export function waitlistInvitationsOpen(_cryptoReady: boolean, _cardReady: boolean, _now = Date.now()): boolean {
  return false;
}
