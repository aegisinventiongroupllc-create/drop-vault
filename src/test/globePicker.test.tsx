import { render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/threeSourceTags", () => ({}));
vi.mock("@react-three/fiber", () => ({ Canvas: () => null, useFrame: () => {} }));
vi.mock("@react-three/drei", () => ({ OrbitControls: () => null, Html: () => null }));
vi.mock("@/components/GalaxyReel", () => ({ default: () => null }));
vi.mock("@/components/HoloGlobe", () => ({ HoloSphere: () => null, latLngToVec3: () => [0, 0, 0], R: 1 }));
vi.mock("@/components/CityLights", () => ({ default: () => null, Atmosphere: () => null, ShootingStars: () => null, US_GLOW_HUBS: [], WORLD_GLOW_HUBS: [] }));
vi.mock("@/components/LanguageToggle", () => ({ default: () => <button>Change language</button> }));
vi.mock("@/lib/globeStyle", () => ({ useGlobeStyle: () => "holo" }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ not: () => ({ limit: async () => ({ data: [{ country: "US" }, { country: "US" }, { country: "ZW" }] }) }) }) }) },
}));

import GlobePicker from "@/components/GlobePicker";

describe("country picker", () => {
  it("covers the page bar, lists each country once and leads with countries that have creators", async () => {
    const { container } = render(<div className="customer-globe-page"><GlobePicker selected="GLOBAL" onSelect={() => {}} onClose={() => {}} /></div>);
    const picker = screen.getByTestId("country-picker");
    expect(container.contains(picker)).toBe(false);
    expect(picker.parentElement).toBe(document.body);
    expect(within(picker).getAllByRole("button", { name: "Close" })).toHaveLength(1);
    expect(within(picker).getByRole("button", { name: "Change language" })).toBeTruthy();

    await waitFor(() => expect(within(picker).getByText("2 CREATORS")).toBeTruthy());
    const rows = within(picker).getAllByRole("button").map((row) => row.textContent ?? "").filter((text) => /EVERYWHERE|CREATOR|NONE YET/.test(text));
    expect(rows[0]).toContain("Worldwide");
    expect(rows[1]).toContain("United States");
    expect(rows[2]).toContain("Zimbabwe");
    expect(rows[3]).toContain("Afghanistan");
    for (const name of ["Burkina Faso", "Zimbabwe", "Myanmar (Burma)", "United Kingdom"]) expect(rows.filter((text) => text.includes(name))).toHaveLength(1);
    expect(within(picker).getByText("COUNTRIES WITH CREATORS")).toBeTruthy();
    expect(within(picker).getByText("ALL OTHER COUNTRIES")).toBeTruthy();
  });
});
