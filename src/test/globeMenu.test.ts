import { describe, expect, it } from "vitest";
import { GLOBE_DESTINATIONS, dashboardLink, dashboardStart, orbitPositions, isGlobeDestination, displayedGlobeRole, orbitVisibility } from "@/lib/globeMenu";

describe("globe menu", () => {
  it("spaces icons equally around the globe", () => {
    const p = orbitPositions(6, 0, 100, 40);
    const gaps = p.slice(1).map((q, i) => q.angle - p[i].angle);
    gaps.forEach((g) => expect(g).toBeCloseTo(Math.PI / 3));
  });
  it("creator globe offers eleven short pages with drafts folded into media and no founder poke", () => {
    const ids = GLOBE_DESTINATIONS.creator.map((d) => d.id);
    expect(ids).toEqual(["feed", "media", "requests", "calendar", "messages", "verification", "profile", "galaxy", "overview", "mypage", "settings"]);
    expect(ids).not.toContain("drafts");
    expect(ids.some((id) => id.includes("poke"))).toBe(false);
  });
  it("calls creator money Earnings, not Payouts, until payouts are live", () => {
    expect(GLOBE_DESTINATIONS.creator.find((d) => d.id === "overview")?.label).toBe("EARNINGS");
    expect(GLOBE_DESTINATIONS.creator.some((d) => /PAYOUT/i.test(d.label))).toBe(false);
  });
  it("routes the eight customer destinations without creator-only sections", () => {
    expect(GLOBE_DESTINATIONS.customer.map(item => item.id)).toEqual(["feed", "trending", "countries", "library", "requests", "profile", "galaxy", "settings"]);
    expect(isGlobeDestination("customer", "verification")).toBe(false);
    expect(isGlobeDestination("customer", "drafts")).toBe(false);
    expect(isGlobeDestination("creator", "countries")).toBe(false);
    expect(isGlobeDestination("creator", "verification")).toBe(true);
  });
  it("gives creators and customers a Space Galaxy option on the globe", () => {
    expect(GLOBE_DESTINATIONS.creator.find(d => d.id === "galaxy")?.label).toBe("SPACE GALAXY");
    expect(GLOBE_DESTINATIONS.customer.find(d => d.id === "galaxy")?.label).toBe("SPACE GALAXY");
  });
  it("opens the profile from a game link and ignores pages the role does not have", () => {
    expect(dashboardLink("profile")).toBe("/?nointro=1&open=profile");
    expect(dashboardStart("?nointro=1&open=profile", "customer")).toBe("profile");
    expect(dashboardStart("?open=galaxy", "creator")).toBe("galaxy");
    expect(dashboardStart("?open=verification", "customer")).toBeNull();
    expect(dashboardStart("?open=admin", "creator")).toBeNull();
    expect(dashboardStart("", "creator")).toBeNull();
  });
  it("uses Customer View destinations even when the administrator account is a creator", () => {
    expect(displayedGlobeRole("creator", false, true)).toBe("customer");
  });
  it("uses Creator View destinations even when the administrator account is a customer", () => {
    expect(displayedGlobeRole("customer", true, false)).toBe("creator");
  });
  it("restores the account role after leaving previews", () => {
    expect(displayedGlobeRole("customer", false, false)).toBe("customer");
    expect(displayedGlobeRole(null, false, false)).toBeNull();
  });
  it("hides an option while it passes behind the globe and shows it in front or beside", () => {
    // Behind the globe's disc: invisible.
    expect(orbitVisibility({ x: 0, y: -75, depth: -1 }, 110)).toBe(0);
    // Same spot on the near side: fully visible.
    expect(orbitVisibility({ x: 0, y: 75, depth: 1 }, 110)).toBe(1);
    // On the far side but clear of the disc: fully visible.
    expect(orbitVisibility({ x: 170, y: -20, depth: -0.3 }, 110)).toBe(1);
  });

  it("lets the near half of an orbit swing lower than the far half", () => {
    const [near, far] = orbitPositions(2, Math.PI / 2, 100, 40, 90);
    expect(near.y).toBeCloseTo(90);
    expect(far.y).toBeCloseTo(-40);
    expect(orbitPositions(2, Math.PI / 2, 100, 40)[0].y).toBeCloseTo(40);
  });
});
