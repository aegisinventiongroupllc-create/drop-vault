import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CreatorPaymentOverview from "@/components/CreatorPaymentOverview";

describe("public creator payment overview", () => {
  it("says a standard unlock earns $18, fans get 14 days, and creators are paid weekly with no 14-day earnings hold", () => {
    render(<CreatorPaymentOverview />);
    expect(screen.getByText("A standard vault unlock earns $18 (90% of the $20 Bit-Token spending value) and gives fans 14 days of access to your vault. Creator earnings are processed and paid out weekly rather than through instant per-transaction wallet transfers.")).toBeInTheDocument();
    expect(screen.queryByText(/held for each 14-day/i)).not.toBeInTheDocument();
  });

  it("does not warn visitors that creator payouts are still being prepared", () => {
    render(<CreatorPaymentOverview />);
    expect(screen.queryByText(/Crypto or bank payouts · planned/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/payout process/i)).not.toBeInTheDocument();
    expect(screen.getByText(/We’re preparing TryBit crypto payments for launch\./)).toBeInTheDocument();
  });
});
