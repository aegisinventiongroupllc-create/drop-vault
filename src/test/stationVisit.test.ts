import { describe, expect, it } from "vitest";
import { stationFeedLink, stationVisit } from "@/lib/stationVisit";
import { DF, IDLE_INPUT, LANDMARKS, canDock, newDogfight, stepDogfight } from "@/lib/dogfight";

describe("country station visits", () => {
  it("reads only an open two-letter country from the station link", () => {
    expect(stationVisit("?nointro=1&station=ca")).toBe("CA");
    expect(stationVisit("?station=GLOBAL")).toBeNull();
    expect(stationVisit("?station=<x>")).toBeNull();
    expect(stationVisit("?station=IR")).toBeNull();
    expect(stationVisit("")).toBeNull();
  });
  it("links a station to its own country's feed and Global Orbit to the main page", () => {
    expect(stationFeedLink("CA")).toBe("/?nointro=1&station=CA");
    expect(stationFeedLink("GLOBAL")).toBe("/?nointro=1");
  });
  it("lets a pilot dock only near the station, and freezes the fight while docked", () => {
    const s = newDogfight(() => 0.5);
    stepDogfight(s, IDLE_INPUT, 1 / 60, () => 0.5);
    s.phase = "fight";
    expect(canDock(s)).toBe(false);
    const at = LANDMARKS.station.at;
    s.pos = { x: at.x, y: at.y, z: at.z + LANDMARKS.station.r + DF.dockReach - 5 };
    expect(canDock(s)).toBe(true);
    s.docked = true;
    expect(canDock(s)).toBe(false);
    const before = JSON.stringify({ t: s.t, pos: s.pos, hull: s.hull, shield: s.shield });
    for (let i = 0; i < 600; i++) stepDogfight(s, IDLE_INPUT, 1 / 60, () => 0.5);
    expect(JSON.stringify({ t: s.t, pos: s.pos, hull: s.hull, shield: s.shield })).toBe(before);
    s.docked = false;
    stepDogfight(s, IDLE_INPUT, 1 / 60, () => 0.5);
    expect(s.t).toBeGreaterThan(JSON.parse(before).t);
  });
});
