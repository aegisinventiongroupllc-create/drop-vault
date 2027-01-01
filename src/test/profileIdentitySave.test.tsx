import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ update: vi.fn(), galaxySave: vi.fn(), toast: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: "test-owner" } } }) },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { display_name: "", role: "customer" } }) }) }), update: mocks.update }),
  rpc: mocks.rpc,
} }));
vi.mock("@/hooks/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/components/DashboardColorPicker", async () => {
  const { forwardRef, useImperativeHandle } = await import("react");
  return { default: forwardRef((_, ref) => { useImperativeHandle(ref, () => ({ saveLook: mocks.galaxySave })); return null; }) };
});
vi.mock("@/components/VipBackdrop", () => ({ default: () => null }));
vi.mock("@/components/LivingProfileBackdrop", () => ({ default: () => null }));
vi.mock("@/components/ProfileBackdropPicker", () => ({ default: () => null }));
vi.mock("@/hooks/useProfileBackdrop", () => ({ useProfileBackdrop: () => ({ src: "", video: false }) }));
vi.mock("@/components/SelfieCamera", () => ({ default: () => null }));
vi.mock("@/components/CreatorCategorySetting", () => ({ default: () => null }));
vi.mock("@/lib/avatarDraft", () => ({ readPortraitDraft: async () => null, clearPortraitDraft: async () => {}, savePortraitDraft: async () => {} }));
import ProfileIdentityEditor from "@/components/ProfileIdentityEditor";
import { selectableCountries } from "@/lib/countryOptions";

describe("independent galaxy and identity saving", () => {
  beforeEach(() => {
    vi.clearAllMocks(); sessionStorage.clear();
    mocks.galaxySave.mockResolvedValue(true);
    mocks.rpc.mockImplementation(async (_fn: string, { _name }: { _name: string }) => ({ data: _name.toLowerCase() !== "dttfounder", error: null }));
    Element.prototype.scrollIntoView = vi.fn();
  });
  it("offers the full available country list in the creator profile", async () => {
    render(<ProfileIdentityEditor creator />);
    const select = await screen.findByLabelText("Your country") as HTMLSelectElement;
    const values = Array.from(select.options).map((option) => option.value);
    expect(values).toEqual(selectableCountries(true).map((country) => country.code));
    expect(values).toEqual(expect.arrayContaining(["GLOBAL", "JP", "ZA", "IN", "NG", "KE", "BR"]));
    expect(values).not.toEqual(expect.arrayContaining(["CU", "IR", "KP", "SY"]));
  });
  it("saves galaxy changes without requiring an untouched empty handle or updating identity", async () => {
    render(<ProfileIdentityEditor />);
    fireEvent.click(await screen.findByRole("button", { name: "SAVE PROFILE & LOOK" }));
    await waitFor(() => expect(mocks.galaxySave).toHaveBeenCalledOnce());
    expect(mocks.update).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("saves galaxy even when an edited handle is invalid and focuses the handle without writing identity", async () => {
    render(<ProfileIdentityEditor />);
    const input = await screen.findByLabelText("Public avatar name");
    fireEvent.change(input, { target: { value: "ab" } });
    fireEvent.click(screen.getByRole("button", { name: "SAVE PROFILE & LOOK" }));
    await screen.findByRole("alert");
    expect(mocks.galaxySave).toHaveBeenCalledOnce();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input);
  });
  it("catches a taken name while typing, whatever the capitals, and offers open names one tap away", async () => {
    render(<ProfileIdentityEditor />);
    const input = await screen.findByLabelText("Public avatar name") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "DTTFOUNDER" } });
    const alert = await screen.findByRole("alert", {}, { timeout: 3000 });
    expect(alert.textContent).toContain("already taken");
    fireEvent.click(screen.getByRole("button", { name: "SAVE PROFILE & LOOK" }));
    await waitFor(() => expect(mocks.galaxySave).toHaveBeenCalled());
    expect(mocks.update).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "@DTTFOUNDER_dtt" }));
    expect(input.value).toBe("DTTFOUNDER_dtt");
    expect(await screen.findByText("@DTTFOUNDER_dtt is available.", {}, { timeout: 3000 })).toBeTruthy();
  });
});
