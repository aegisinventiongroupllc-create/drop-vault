import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: "appearance-owner" } } }) },
  from: () => ({ update: mocks.update }),
} }));
vi.mock("@/components/HexColorWheel", () => ({ default: ({ onChange, label }: { onChange: (hex: string) => void; label: string }) => <input aria-label={label} onChange={e => onChange(e.target.value)} /> }));
vi.mock("@/components/MiniGlobe", () => ({ default: () => null }));
vi.mock("@/components/GalaxyReel", () => ({ default: () => null }));
vi.mock("@/components/TwinklingStars", () => ({ default: () => null }));
vi.mock("@/components/LockScreenWallpaper", () => ({ default: () => null }));
vi.mock("@/components/VipBackdrop", () => ({ useVipGlow: () => false, setVipGlow: () => {} }));
import DashboardColorPicker from "@/components/DashboardColorPicker";
import { loadTheme, mergeLook, resetColors, saveTheme, saveThemeToAccount } from "@/lib/userTheme";

const open = () => fireEvent.click(screen.getByRole("button", { name: "SHOW COLORS" }));
const wheel = (part: string, hex: string) => {
  fireEvent.click(screen.getByRole("button", { name: `Open color wheel for ${part}` }));
  fireEvent.change(screen.getByLabelText(`Color wheel for ${part}`), { target: { value: hex } });
};
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save my look" }));

describe("one smooth look save", () => {
  beforeEach(() => { localStorage.clear(); saveTheme({}); vi.clearAllMocks(); mocks.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }); });
  afterEach(cleanup);

  it("has one wheel, one sky list, one preview and one Save for every look choice", () => {
    render(<DashboardColorPicker />);
    open();
    for (const part of ["Be Right Back sky", "Twinkling stars", "Galaxy & star color"]) {
      fireEvent.click(screen.getByRole("button", { name: `Open color wheel for ${part}` }));
      expect(screen.getAllByLabelText(/^Color wheel for/)).toHaveLength(1);
      expect(screen.getAllByTestId("look-preview")).toHaveLength(1);
    }
    expect(screen.getAllByRole("group", { name: "Sky pictures" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /save/i })).toHaveLength(1);
  });

  it("saves colors, sky, Be Right Back and stars together in one write and stays open", async () => {
    render(<DashboardColorPicker />);
    open();
    expect((screen.getByRole("button", { name: "Save my look" }) as HTMLButtonElement).disabled).toBe(true);
    wheel("Box outlines", "#14b8a6");
    wheel("Twinkling stars", "#22c55e");
    wheel("Be Right Back sky", "#3b82f6");
    fireEvent.click(screen.getByRole("button", { name: "Be Right Back screen" }));
    fireEvent.click(screen.getByRole("button", { name: "Milky Way sky" }));
    fireEvent.click(screen.getByRole("button", { name: "My galaxy" }));
    fireEvent.click(screen.getByRole("button", { name: "Diamond Dust sky" }));
    expect(screen.getByRole("status").textContent).toBe("Unsaved changes");
    expect(loadTheme()).toEqual({});
    save();
    const expected = { outline: "#14b8a6", dashboardStars: true, dashboardStarTone: "#22c55e", brbTone: "#3b82f6", brbStyle: "milkyway", starStyle: "diamond" };
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ ui_theme: expected }));
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(loadTheme()).toEqual(expected);
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Saved"));
    expect(screen.getByRole("button", { name: "HIDE COLORS" }).getAttribute("aria-expanded")).toBe("true");
  });

  it("undo drops the example without saving anything", () => {
    saveTheme({ outline: "#22c55e" });
    render(<DashboardColorPicker />);
    open();
    wheel("Box outlines", "#ef4444");
    fireEvent.click(screen.getByRole("button", { name: "UNDO CHANGES" }));
    expect(loadTheme()).toEqual({ outline: "#22c55e" });
    expect(mocks.update).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Save my look" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps a choice saved elsewhere while colors were being picked", async () => {
    render(<DashboardColorPicker />);
    open();
    wheel("Text", "#ffffff");
    localStorage.setItem("dtt_user_theme", JSON.stringify({ welcomePopup: false }));
    save();
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ ui_theme: { welcomePopup: false, foreground: "#ffffff" } }));
  });

  it("keeps the look on the device when account sync fails", async () => {
    mocks.update.mockReturnValue({ eq: async () => ({ error: { message: "Unavailable" } }) });
    render(<DashboardColorPicker />);
    open();
    wheel("Box outlines", "#22c55e");
    save();
    await waitFor(() => expect(JSON.parse(localStorage.getItem("dtt_user_theme_pending_appearance-owner") ?? "{}").outline).toBe("#22c55e"));
    expect(loadTheme().outline).toBe("#22c55e");
  });

  it("reset clears colors only", () => {
    expect(resetColors({ primary: "#3b82f6", brbTone: "#3b82f6", globeNeon: true, starStyle: "diamond", brbStyle: "milkyway", dashboardStars: true, welcomePopup: false }))
      .toEqual({ starStyle: "diamond", brbStyle: "milkyway", dashboardStars: true, welcomePopup: false });
  });

  it("merges only what changed, including removals", () => {
    expect(mergeLook({ welcomePopup: false, card: "#000000" }, { primary: "#3b82f6", card: "#000000" }, { card: "#000000", globe: "#ffffff" }))
      .toEqual({ welcomePopup: false, card: "#000000", globe: "#ffffff" });
  });

  it("sends account writes in the order they were asked for", async () => {
    const order: string[] = [];
    mocks.update.mockImplementation((body: { ui_theme: { primary: string } }) => ({ eq: async () => {
      if (body.ui_theme.primary === "#111111") await new Promise((r) => setTimeout(r, 30));
      order.push(body.ui_theme.primary);
      return { error: null };
    } }));
    await Promise.all([saveThemeToAccount({ primary: "#111111" }), saveThemeToAccount({ primary: "#222222" })]);
    expect(order).toEqual(["#111111", "#222222"]);
  });
});
