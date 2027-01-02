// @vitest-environment node
import { describe, expect, it } from "vitest";
import { waitlistInvitationsOpen } from "../../supabase/functions/_shared/waitlistInvitations";

// Owner, Jan 1 2027: customer entry is free, so the pay-now invitation campaign is retired.
describe("customer payment invitations", () => {
  it("never invites anyone to pay, before or after launch, whatever the payment providers report", () => {
    for (const at of ["2027-01-01T04:59:59Z", "2027-01-01T05:00:00Z", "2028-06-01T00:00:00Z"])
      for (const [crypto, card] of [[true, true], [true, false], [false, true], [false, false]])
        expect(waitlistInvitationsOpen(crypto, card, Date.parse(at))).toBe(false);
  });
});
