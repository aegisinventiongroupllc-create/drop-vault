import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthScreen, { googleReturnOrigin } from "@/components/AuthScreen";

const mocks = vi.hoisted(() => ({ oauth: vi.fn().mockResolvedValue({ redirected: true }) }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: mocks.oauth } } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/activityLog", () => ({ logActivity: vi.fn() }));
vi.mock("@/lib/adminSession", () => ({ verifyAdminPasscode: vi.fn(), clearAdminDashboardPreview: vi.fn() }));
vi.mock("@/components/LegalFooter", () => ({ default: () => null }));
vi.mock("@/components/GalaxyReel", () => ({ default: () => <div data-testid="mock-galaxy" /> }));
vi.mock("@/components/MiniGlobe", () => ({ default: () => null }));

afterEach(cleanup);
describe("DTT Google callback", () => {
  it("live DTT hosts return to the public DTT domain", () => {
    expect(googleReturnOrigin("https://dropthatthing.com")).toBe("https://dropthatthing.com");
    expect(googleReturnOrigin("https://www.dropthatthing.com")).toBe("https://dropthatthing.com");
    expect(googleReturnOrigin("https://dropthatthing.lovable.app")).toBe("https://dropthatthing.com");
    expect(googleReturnOrigin("https://neon-vaults.lovable.app")).toBe("https://dropthatthing.com");
  });

  it("other windows receive the session themselves", () => {
    const preview = "https://id-preview--d0f857cb-581b-446a-a13e-8f3ad489575b.lovable.app";
    expect(googleReturnOrigin(preview)).toBe(preview);
  });

  it("offers peaceful Explore flight without requiring sign-in", () => {
    render(<MemoryRouter><AuthScreen onAdmin={() => {}} /></MemoryRouter>);
    expect(screen.getByTestId("visitor-explore")).toHaveAttribute("href", "/galaxy?explore");
    expect(screen.getByRole("link", { name: "DOGFIGHT IN THE CREATOR & FAN GALAXY" })).toHaveAttribute("href", "/galaxy");
  });

  it("places the pink galaxy above the Email address field with no shooting stars", () => {
    render(<MemoryRouter><AuthScreen onAdmin={() => {}} /></MemoryRouter>);
    const galaxy = screen.getByTestId("auth-galaxy");
    const emailLabel = screen.getByText("Email address");
    expect(galaxy.compareDocumentPosition(emailLabel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(galaxy.contains(emailLabel)).toBe(false);
    expect(screen.queryByTestId("footer-star-sky")).not.toBeInTheDocument();
  });

  it("sends the current window's return address to Google sign-in", async () => {
    render(<MemoryRouter><AuthScreen onAdmin={() => {}} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "CONTINUE WITH GOOGLE" }));
    await waitFor(() => expect(mocks.oauth).toHaveBeenCalledWith("google", {
      redirect_uri: googleReturnOrigin(window.location.origin),
      extraParams: { prompt: "select_account" },
    }));
  });
});
