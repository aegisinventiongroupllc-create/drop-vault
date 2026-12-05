import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CreatorPaymentOverview from "@/components/CreatorPaymentOverview";

describe("public creator payment overview", () => {
  it("does not warn visitors that creator payouts are still being prepared", () => {
    render(<CreatorPaymentOverview />);
    expect(screen.queryByText(/Crypto or bank payouts · planned/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/payout process/i)).not.toBeInTheDocument();
    expect(screen.getByText(/We’re preparing TryBit crypto payments for launch\./)).toBeInTheDocument();
  });
});
