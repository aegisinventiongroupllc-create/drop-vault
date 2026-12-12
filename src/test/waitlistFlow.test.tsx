import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CustomerLaunchWaitlist from "@/components/CustomerLaunchWaitlist";
import AdminCustomerWaitlist from "@/components/AdminCustomerWaitlist";
import { selectableCountries } from "@/lib/countryOptions";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn(), invoke: vi.fn(), create: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, auth: { getUser: mocks.getUser, getSession: vi.fn().mockResolvedValue({ data: { session: { user: { id: "12345678-1234-1234-1234-123456789abc" } } } }), signOut: vi.fn() }, functions: { invoke: mocks.invoke } } }));
vi.mock("@/lib/customerTicketImage", () => ({ createCustomerTicketImage: mocks.create, saveCustomerTicketImage: vi.fn() }));
vi.mock("@/components/CreatorLaunchCountdown", () => ({ default: () => null }));
// Identity review is covered by its own tests; here an approval simply unlocks joining.
vi.mock("@/components/CreatorIdVerification", () => ({ default: ({ onApproved }: { onApproved: () => void }) => <button onClick={onApproved}>APPROVE IDENTITY</button> }));
vi.mock("@/components/LockScreenWallpaper", () => ({ default: () => null }));
vi.mock("@/components/GalaxyReel", () => ({ default: () => null }));
vi.mock("@/components/DttFutureAnnouncement", () => ({ default: () => null }));
vi.mock("@/components/LegalFooter", () => ({ default: () => null }));
vi.mock("@/components/AutoTranslator", () => ({ getTargetLang: () => "en" }));

const saved = { country: "US", joined_at: "2026-11-21T15:00:00Z", language: "en" };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "12345678-1234-1234-1234-123456789abc" } }, error: null });
  mocks.create.mockResolvedValue(new Blob());
  mocks.invoke.mockResolvedValue({ data: { enabled: false }, error: null });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe("customer waiting-list recovery and updates", () => {
  it("retries a failed status read before allowing a join", async () => {
    let statusReads = 0;
    mocks.rpc.mockImplementation(async (fn: string, args?: { _action?: string }) => {
      if (fn !== "my_customer_launch_waitlist") return { data: null, error: null };
      if (args?._action === "status") return ++statusReads === 1 ? { data: null, error: new Error("Offline") } : { data: null, error: null };
      return { data: saved, error: null };
    });
    render(<CustomerLaunchWaitlist />);
    fireEvent.change(screen.getByLabelText("Your country"), { target: { value: "US" } });
    fireEvent.click(await screen.findByRole("button", { name: "RETRY WAITING LIST" }));
    // Joining stays locked until the adult-identity approval is recorded.
    fireEvent.click(await screen.findByRole("button", { name: "APPROVE IDENTITY" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "JOIN FREE & GET MY DTT TICKET" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "JOIN FREE & GET MY DTT TICKET" }));
    await screen.findByRole("dialog");
    expect(mocks.rpc.mock.calls.filter(call => call[0] === "my_customer_launch_waitlist").map(call => call[1]._action)).toEqual(["status", "status", "status", "join"]);
    expect(mocks.rpc).toHaveBeenLastCalledWith("my_customer_launch_waitlist", { _action: "join", _country: "US", _language: "en" });
  });
  it("lists every available ID country in the customer picker", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    render(<CustomerLaunchWaitlist />);
    const select = await screen.findByLabelText("Your country") as HTMLSelectElement;
    const values = Array.from(select.options).map((option) => option.value).filter(Boolean);
    expect(values).toEqual(selectableCountries().map((country) => country.code));
    expect(values).toEqual(expect.arrayContaining(["JP", "ZA", "IN", "NG", "KE", "BR"]));
    expect(values).not.toEqual(expect.arrayContaining(["CU", "IR", "KP", "SY"]));
  });
  it("only saves changed countries and does not celebrate an existing membership", async () => {
    mocks.rpc.mockImplementation(async (fn: string, args?: { _action?: string }) => fn !== "my_customer_launch_waitlist" ? { data: null, error: null }
      : { data: args?._action === "join" ? { ...saved, country: "CA" } : saved, error: null });
    render(<CustomerLaunchWaitlist />);
    await waitFor(() => expect(screen.getByLabelText("Saved country")).toHaveValue("US"));
    expect(screen.getByRole("button", { name: "UPDATE MY COUNTRY" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Saved country"), { target: { value: "CA" } });
    fireEvent.click(screen.getByRole("button", { name: "UPDATE MY COUNTRY" }));
    await waitFor(() => expect(mocks.create).toHaveBeenLastCalledWith(expect.objectContaining({ country: "CA", annualUsd: 10, number: "DTT-12345678-1234-1234-1234-123456789ABC" }), "Canada"));
    await waitFor(() => expect(screen.getByRole("button", { name: "UPDATE MY COUNTRY" })).toBeDisabled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("customer waiting-list email safeguards", () => {
  const as = (reason: string | null) => mocks.rpc.mockImplementation(async (fn: string) => ({ data: fn === "my_customer_waitlist_eligibility" ? reason : null, error: null }));
  it("asks a throwaway-email account for a regular email instead of an ID", async () => {
    as("disposable_email");
    render(<CustomerLaunchWaitlist />);
    expect(await screen.findByText(/Temporary email addresses can't hold a founding ticket/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "APPROVE IDENTITY" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Your country"), { target: { value: "US" } });
    expect(screen.getByRole("button", { name: "REGULAR EMAIL REQUIRED FOR TICKET" })).toBeDisabled();
  });
  it("asks an unconfirmed account to confirm its email instead of an ID", async () => {
    as("email_unconfirmed");
    render(<CustomerLaunchWaitlist />);
    expect(await screen.findByText(/Please confirm your email first/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "APPROVE IDENTITY" })).toBeNull();
  });
  it("lets a real-email customer verify and join", async () => {
    mocks.rpc.mockImplementation(async (fn: string, args?: { _action?: string }) => ({ data: fn === "my_customer_launch_waitlist" && args?._action === "join" ? saved : null, error: null }));
    render(<CustomerLaunchWaitlist />);
    fireEvent.click(await screen.findByRole("button", { name: "APPROVE IDENTITY" }));
    fireEvent.change(await screen.findByLabelText("Your country"), { target: { value: "US" } });
    const join = await screen.findByRole("button", { name: "JOIN FREE & GET MY DTT TICKET" });
    await waitFor(() => expect(join).toBeEnabled());
    fireEvent.click(join);
    expect(await screen.findByText("Your DTT ticket")).toBeInTheDocument();
    expect(screen.queryByText(/Temporary email addresses/)).toBeNull();
  });
});

describe("admin waiting-list country selection", () => {
  it("resets pagination when selecting a country and returns to all countries", async () => {
    const data = { total: 55, countries: [{ country: "US", total: 52 }, { country: "CA", total: 3 }], entries: [] };
    mocks.rpc.mockImplementation(async (fn: string) => ({ data: fn === "admin_customer_launch_waitlist" ? data : null, error: null }));
    render(<AdminCustomerWaitlist />);
    fireEvent.click(await screen.findByRole("button", { name: "NEXT" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("admin_customer_launch_waitlist", { _country: undefined, _offset: 50 }));
    fireEvent.click(await screen.findByRole("button", { name: "Canada 3" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("admin_customer_launch_waitlist", { _country: "CA", _offset: 0 }));
    fireEvent.click(await screen.findByRole("button", { name: "ALL COUNTRIES 55" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenLastCalledWith("admin_customer_launch_waitlist", { _country: undefined, _offset: 0 }));
    expect(screen.getByRole("button", { name: "SEND PAY NOW TO ALL WAITING CUSTOMERS" })).toBeDisabled();
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });
});