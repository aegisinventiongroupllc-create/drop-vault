import { cleanup, fireEvent, render, screen, act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import manifest from "../../public/manifest.json";
import { readFileSync } from "node:fs";

const auth = vi.hoisted(() => ({ callback: undefined as undefined | ((event: string, session: { user: { id: string } } | null) => void) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  onAuthStateChange: (callback: typeof auth.callback) => {
    auth.callback = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  },
} } }));
const login = () => act(() => auth.callback?.("SIGNED_IN", { user: { id: "member" } }));
const offer = (outcome = "dismissed") => {
  const event = Object.assign(new Event("beforeinstallprompt"), {
    prompt: vi.fn().mockResolvedValue(undefined), userChoice: Promise.resolve({ outcome }),
  });
  act(() => window.dispatchEvent(event));
  return event;
};
beforeEach(() => {
  localStorage.clear();
  const link = document.createElement("link");
  link.rel = "manifest";
  link.href = "/manifest.json";
  document.head.appendChild(link);
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => { cleanup(); document.querySelectorAll('link[rel="manifest"]').forEach(link => link.remove()); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("installation confirmation", () => {
  it.each([
    ["dropthatthing.com", true], ["www.dropthatthing.com", true],
    ["id-preview--d0f857cb-581b-446a-a13e-8f3ad489575b.lovable.app", false],
    ["id-preview-6--d0f857cb-581b-446a-a13e-8f3ad489575b.lovable.app", false],
    ["dropthatthing.lovable.app", false], ["localhost", false],
  ])("offers the manifest on %s: %s", (hostname, eligible) => {
    const html = readFileSync("index.html", "utf8");
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(script).toBeTruthy();
    const appendChild = vi.fn();
    const addEventListener = vi.fn();
    new Function("window", "document", script!)({ location: { hostname }, addEventListener }, {
      createElement: () => ({}), head: { appendChild },
    });
    expect(appendChild).toHaveBeenCalledTimes(eligible ? 1 : 0);
    expect(addEventListener).toHaveBeenCalledTimes(eligible ? 0 : 1);
    if (!eligible) {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      addEventListener.mock.calls[0][1](event);
      expect(event.defaultPrevented).toBe(true);
    }
    if (eligible) expect(appendChild).toHaveBeenCalledWith({ rel: "manifest", href: "/manifest.json?v=pink-globe-no-halo" });
  });
  it("suppresses browser and account install offers without the DTT-domain manifest", () => {
    document.querySelector('link[rel="manifest"]')?.remove();
    render(<PWAInstallPrompt />);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: vi.fn(), userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    act(() => window.dispatchEvent(event));
    login();
    expect(event.defaultPrevented).toBe(true);
    expect(event.prompt).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "INSTALL" })).toBeNull();
  });
  it("allows the installed app to turn sideways for flight instead of locking portrait", () => {
    expect(manifest.orientation).toBe("any");
  });
  it("ships the home-screen icon with no outer halo ring", () => {
    expect(manifest.icons.map((icon) => icon.src)).toEqual([
      "/dtt-globe-icon-192.png",
      "/dtt-globe-icon-512.png",
      "/dtt-globe-icon-192-maskable.png",
      "/dtt-globe-icon-512-maskable.png",
    ]);
    expect(manifest.icons.some((icon) => /halo/i.test(icon.src))).toBe(false);
  });
  it("clicking Save to Home Screen opens the available native install prompt", async () => {
    render(<PWAInstallPrompt />);
    const event = offer();
    fireEvent.click(screen.getByRole("button", { name: "SAVE TO HOME SCREEN" }));
    await waitFor(() => expect(event.prompt).toHaveBeenCalledOnce());
  });
  it("shows again on the next login after temporary dismissal", () => {
    render(<PWAInstallPrompt />); login();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(localStorage.getItem("dtt_pwa_installed")).toBeNull();
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
    act(() => auth.callback?.("SIGNED_OUT", null)); login();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
  });
  it.each(["accepted", "dismissed"])("does not mark a %s browser dialog as installed", async outcome => {
    render(<PWAInstallPrompt />); const event = offer(outcome);
    fireEvent.click(screen.getByRole("button", { name: "INSTALL" }));
    await waitFor(() => expect(event.prompt).toHaveBeenCalledOnce());
    expect(localStorage.getItem("dtt_pwa_installed")).toBeNull();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
  });
  it("does not let an old install flag hide the offer after returning in the browser", () => {
    const first = render(<PWAInstallPrompt />); offer();
    act(() => window.dispatchEvent(new Event("appinstalled")));
    expect(localStorage.getItem("dtt_pwa_installed")).toBe("1");
    first.unmount(); render(<PWAInstallPrompt />); login();
    expect(localStorage.getItem("dtt_pwa_installed")).toBeNull();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
  });
  it("offers installation to a signed-out phone visitor without waiting for a native install event", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 Android Chrome/131");
    localStorage.setItem("dtt_pwa_installed", "1");
    render(<PWAInstallPrompt />);
    expect(screen.getByRole("button", { name: "SAVE TO HOME SCREEN" })).toBeTruthy();
    expect(localStorage.getItem("dtt_pwa_installed")).toBeNull();
  });
  it("recognizes the installed standalone app", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    render(<PWAInstallPrompt />); login();
    expect(localStorage.getItem("dtt_pwa_installed")).toBe("1");
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
  });
  it("ignores the previous permanent dismissal flag", () => {
    localStorage.setItem("dtt_pwa_dismissed", "1");
    render(<PWAInstallPrompt />); login();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
  });
});