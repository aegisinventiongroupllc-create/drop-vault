import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CreatorPaymentOverview from "@/components/CreatorPaymentOverview";

describe("public creator payment overview", () => {
  it("says a standard unlock earns $18 and earnings are held for each 14-day access period before release, with no weekly payout claim", () => {
    render(<CreatorPaymentOverview />);
    expect(screen.getByText("A standard vault unlock earns $18: 90% of the $20 Bit-Token spending value. Vault-access earnings are held for each 14-day access period, then released to the available payout balance. Release is not an instant wallet payment.")).toBeInTheDocument();
    expect(screen.queryByText(/weekly/i)).not.toBeInTheDocument();
  });

  it("does not warn visitors that creator payouts are still being prepared", () => {
    render(<CreatorPaymentOverview />);
    expect(screen.queryByText(/Crypto or bank payouts · planned/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/payout process/i)).not.toBeInTheDocument();
    expect(screen.getByText(/We’re preparing TryBit crypto payments for launch\./)).toBeInTheDocument();
  });
});
