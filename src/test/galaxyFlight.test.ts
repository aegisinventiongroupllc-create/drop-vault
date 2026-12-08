import { describe, expect, it } from "vitest";
import { FLIGHT, flightProgress, newFlight, shipHeight, steer, stepFlight } from "@/lib/galaxyFlight";

/** Small repeatable random source. */
function seeded(seed = 7) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

describe("galaxy fighter preview round", () => {
  it("always reaches the planet after the full flight, whatever the player does", () => {
    const flight = newFlight(390, 700), random = seeded();
    for (let i = 0; i < 60 * (FLIGHT.seconds + 1); i++) stepFlight(flight, 1 / 60, random);
    expect(flight.arrived).toBe(true);
    expect(flightProgress(flight)).toBe(1);
    expect(flight.meteors).toHaveLength(0);
  });

  it("is not over early, even after many bumps", () => {
    const flight = newFlight(390, 700), random = seeded(3);
    for (let i = 0; i < 60 * 12; i++) stepFlight(flight, 1 / 60, random);
    expect(flight.arrived).toBe(false);
    flight.bumps = 50;
    stepFlight(flight, 1 / 60, random);
    expect(flight.arrived).toBe(false);
  });

  it("clears a meteor that the fighter's shots reach", () => {
    const flight = newFlight(390, 700);
    flight.spawnIn = 99;
    flight.meteors.push({ id: 1, x: flight.shipX, y: shipHeight(flight) - 200, r: 16, vx: 0, vy: 0, rot: 0, spin: 0, hp: 1, shape: [1] });
    for (let i = 0; i < 90 && flight.cleared === 0; i++) stepFlight(flight, 1 / 60, seeded());
    expect(flight.cleared).toBe(1);
    expect(flight.meteors).toHaveLength(0);
  });

  it("counts a bump without clearing when a meteor reaches the fighter", () => {
    const flight = newFlight(390, 700);
    flight.spawnIn = 99; flight.fireIn = 99;
    flight.meteors.push({ id: 1, x: flight.shipX, y: shipHeight(flight) - 10, r: 16, vx: 0, vy: 0, rot: 0, spin: 0, hp: 1, shape: [1] });
    stepFlight(flight, 1 / 60, seeded());
    expect(flight.bumps).toBe(1);
    expect(flight.cleared).toBe(0);
  });

  it("keeps the fighter on screen", () => {
    const flight = newFlight(390, 700);
    steer(flight, -500);
    for (let i = 0; i < 120; i++) stepFlight(flight, 1 / 60, seeded());
    expect(flight.shipX).toBeGreaterThanOrEqual(FLIGHT.edge - 0.5);
    steer(flight, 5000);
    for (let i = 0; i < 120; i++) stepFlight(flight, 1 / 60, seeded());
    expect(flight.shipX).toBeLessThanOrEqual(390 - FLIGHT.edge + 0.5);
  });
});

import galaxyCatalog from "@/i18n/galaxyCatalog.json";
import shootingStarCatalog from "@/i18n/shootingStarCatalog.json";
import { GALAXY_COPY } from "@/lib/galaxyFlight";

describe("galaxy fighter preview wording", () => {
  it("has every line saved in every menu language", () => {
    const catalog = galaxyCatalog as Record<string, Record<string, string>>;
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(shootingStarCatalog).sort());
    for (const [lang, lines] of Object.entries(catalog)) {
      for (const source of Object.values(GALAXY_COPY)) expect(lines[source], `${lang}: ${source}`).toBeTruthy();
    }
  });

  it("says plainly that it is a preview with no prizes or purchase", () => {
    expect(GALAXY_COPY.note).toBe("Preview of a future DTT game. No prizes, nothing to buy.");
  });
});
