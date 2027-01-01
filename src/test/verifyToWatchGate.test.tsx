import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

vi.mock("@/components/CreatorIdVerification", () => ({ default: () => <div>DTT Age Verification</div> }));
import VerifyToWatchGate from "@/components/VerifyToWatchGate";

describe("customer entry without a charge", () => {
  it("shows an unverified customer blurred placeholders, no price, and the free profile and game", () => {
    const { container } = render(<MemoryRouter><VerifyToWatchGate userId="u1" onVerified={() => {}} /></MemoryRouter>);
    expect(screen.getByText("BLURRED UNTIL VERIFIED")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "VERIFY MY AGE" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "PLAY DTT SPACE GALAXY" })).toHaveAttribute("href", "/galaxy");
    expect(screen.getByRole("button", { name: "SET UP MY PROFILE" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\$\d/);
    // Placeholders only: no creator picture or video is ever requested for an unverified customer.
    expect(container.querySelectorAll("img, video")).toHaveLength(0);
  });
  it("the customer page asks the server's verified-adult check, not a paid pass", () => {
    const index = readFileSync("src/pages/Index.tsx", "utf8");
    expect(index).toContain("useAdultAccess(");
    expect(index).not.toContain("EntryPassGate");
    expect(readFileSync("src/hooks/useAdultAccess.ts", "utf8")).toContain('rpc("can_view_feed"');
  });
  it("paid and delivered media functions refuse unverified customers", () => {
    for (const name of ["vault-media", "permanent-vault", "request-delivery-media"])
      expect(readFileSync(`supabase/functions/${name}/index.ts`, "utf8")).toContain("adultAccessAllowed(admin, uid)");
  });
});
