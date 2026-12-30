export type GlobeRole = "creator" | "customer";
export interface GlobeDestination { id: string; label: string; icon: string; compactLabel?: string }

export const GLOBE_NAV_EVENT = "dtt-globe-nav";
export const GLOBE_OPEN_EVENT = "dtt-brb-preview";

export const GLOBE_DESTINATIONS: Record<GlobeRole, GlobeDestination[]> = {
  creator: [
    { id: "feed", label: "TEASER FEED", icon: "feed" },
    { id: "media", label: "MEDIA", icon: "flame" },
    { id: "requests", label: "CUSTOM REQUESTS", icon: "requests" },
    { id: "calendar", label: "CALENDAR", icon: "calendar" },
    { id: "messages", label: "MESSAGES", icon: "messages" },
    { id: "verification", label: "VERIFY ID", icon: "verify" },
    { id: "profile", label: "PROFILE & LOOK", icon: "profile" },
    { id: "galaxy", label: "SPACE GALAXY", icon: "rocket" },
    { id: "overview", label: "EARNINGS", icon: "analytics" },
    { id: "mypage", label: "MY PAGE", icon: "eye" },
    { id: "settings", label: "SETTINGS", icon: "settings" },
  ],
  customer: [
    { id: "feed", label: "TEASER FEED", icon: "feed" },
    { id: "trending", label: "TRENDING", icon: "flame" },
    { id: "countries", label: "EXPLORE COUNTRIES", icon: "globe" },
    { id: "library", label: "MY VAULT", icon: "gem" },
    { id: "requests", label: "MY REQUESTS & CALENDAR", icon: "calendar" },
    { id: "profile", label: "PROFILE", icon: "profile" },
    { id: "galaxy", label: "SPACE GALAXY", icon: "rocket" },
    { id: "settings", label: "SETTINGS", icon: "settings" },
  ],
};

export function isGlobeDestination(role: GlobeRole, id: unknown): id is string {
  return typeof id === "string" && GLOBE_DESTINATIONS[role].some(item => item.id === id);
}

/** Preview navigation follows the displayed role, never the administrator's account preference. */
export function displayedGlobeRole(accountRole: GlobeRole | null, creatorPreview: boolean, customerPreview: boolean): GlobeRole | null {
  if (creatorPreview) return "creator";
  if (customerPreview) return "customer";
  return accountRole;
}

/** Equally spaced orbit positions; depth is -1 (behind globe) to 1 (front). */
export function orbitPositions(count: number, rotation: number, radiusX: number, radiusY: number, frontRadiusY = radiusY) {
  return Array.from({ length: count }, (_, i) => {
    const angle = rotation + (i * 2 * Math.PI) / count;
    const depth = Math.sin(angle);
    // The near half may swing lower than the far half, giving labelled options room without lifting the far ones off the globe.
    return { angle, x: Math.cos(angle) * radiusX, y: depth * (depth > 0 ? frontRadiusY : radiusY), depth };
  });
}

/** How visible an option is: 1 in front or beside the globe, 0 while it passes behind the globe's disc. */
export function orbitVisibility(p: { x: number; y: number; depth: number }, globeRadius: number): number {
  if (p.depth >= 0) return 1;
  const clear = Math.max(0, Math.min(1, (Math.hypot(p.x, p.y) - (globeRadius + 6)) / 28));
  return 1 - (1 - clear) * Math.min(1, -p.depth * 4);
}

/** A link that opens the signed-in dashboard on one globe page (`?open=profile`). It only picks the page: sign-in and every gate still apply. */
export function dashboardLink(id: string): string { return `/?nointro=1&open=${encodeURIComponent(id)}`; }
/** The globe page a link asked for, or null when it names none this role has. */
export function dashboardStart(search: string, role: GlobeRole): string | null {
  const id = new URLSearchParams(search).get("open");
  return isGlobeDestination(role, id) ? id : null;
}

/** Ask an open dashboard to show a section. */
export function openGlobeDestination(id: string) {
  window.dispatchEvent(new CustomEvent(GLOBE_NAV_EVENT, { detail: id }));
}
