import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PersonalGalaxyPrompt, { GALAXY_PROMPT_DELAY_MS } from "@/components/PersonalGalaxyPrompt";
import { hasPersonalLook } from "@/lib/userTheme";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } } }));
vi.mock("@/components/LockScreenWallpaper", () => ({ default: () => <div>reel maker</div> }));

const save = (theme: object, owner: string | null = "member-1") => {
  localStorage.setItem("dtt_user_theme", JSON.stringify(theme));
  if (owner) localStorage.setItem("dtt_user_theme_owner", owner);
  act(() => { window.dispatchEvent(new Event("dtt-theme")); vi.advanceTimersByTime(GALAXY_PROMPT_DELAY_MS); });
};
const title = () => screen.queryByText("Your new look is saved");

beforeEach(() => {
  localStorage.clear(); vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("personal galaxy offer", () => {
  it("treats only saved globe colors or a chosen galaxy as a personal look", () => {
    expect(hasPersonalLook({})).toBe(false);
    expect(hasPersonalLook({ primary: "#ff0000" })).toBe(false);
    expect(hasPersonalLook({ galaxy: "#3366ff" })).toBe(true);
    expect(hasPersonalLook({ starStyle: "milkyway" })).toBe(true);
    expect(hasPersonalLook({ globe: "#3366ff" })).toBe(true);
  });
  it("stays hidden while the member still has the default pink look", () => {
    render(<PersonalGalaxyPrompt />); save({});
    expect(title()).toBeNull();
  });
  it("stays hidden for signed-out visitors", () => {
    render(<PersonalGalaxyPrompt />); save({ galaxy: "#3366ff" }, null);
    expect(title()).toBeNull();
  });
  it("offers home screen and lock-screen reel after a member saves their own galaxy", () => {
    const install = vi.fn(); window.addEventListener("dtt-install-app", install);
    render(<PersonalGalaxyPrompt />); save({ galaxy: "#3366ff" });
    expect(title()).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ADD DTT TO MY HOME SCREEN" }));
    expect(install).toHaveBeenCalledOnce();
    window.removeEventListener("dtt-install-app", install);
  });
  it("opens the spinning lock-screen maker", () => {
    render(<PersonalGalaxyPrompt />); save({ globe: "#3366ff" });
    fireEvent.click(screen.getByRole("button", { name: "CREATE MY SPINNING LOCK SCREEN" }));
    expect(screen.getByText("reel maker")).toBeTruthy();
  });
  it("comes back every time the saved color or background changes, but not on a reload", () => {
    const view = render(<PersonalGalaxyPrompt />); save({ galaxy: "#3366ff" });
    fireEvent.click(screen.getByRole("button", { name: "NOT NOW" }));
    expect(title()).toBeNull();
    save({ galaxy: "#3366ff" });
    expect(title()).toBeNull();
    view.unmount(); render(<PersonalGalaxyPrompt />);
    act(() => { vi.advanceTimersByTime(GALAXY_PROMPT_DELAY_MS); });
    expect(title()).toBeNull();
    save({ galaxy: "#22cc88" });
    expect(title()).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "NOT NOW" }));
    save({ galaxy: "#22cc88", starStyle: "milkyway" });
    expect(title()).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "NOT NOW" }));
    save({ galaxy: "#22cc88", starStyle: "milkyway", globe: "#ffcc00" });
    expect(title()).toBeTruthy();
  });
  it("does not return once the member goes back to the default pink look", () => {
    render(<PersonalGalaxyPrompt />); save({ galaxy: "#3366ff" });
    fireEvent.click(screen.getByRole("button", { name: "NOT NOW" }));
    save({});
    expect(title()).toBeNull();
  });
});
