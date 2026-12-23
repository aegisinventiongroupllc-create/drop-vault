import { beforeEach, describe, expect, it } from "vitest";
import { parsePilotShare, pilotShareLink, type SharedPilot } from "@/lib/pilotShare";
import { resetNeonParts, setNeonPart, shownHalo, shownSuit } from "@/lib/pilotColors";
import { aiPool, buildRoster, seedCountries, type LobbyPilot } from "@/lib/matchLobby";

const pilot: SharedPilot = { name: "NOVA-07", country: "US", craft: "viper", glow: "#ff3da5", level: 12, kills: 340, deaths: 51, wins: 22 };
const seeded = () => { let seed = 7; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };

describe("shareable pilot card", () => {
  it("carries the pilot's handle, country, jet type, colour and stats in the link and reads them back", () => {
    const link = pilotShareLink(pilot);
    expect(link.startsWith("https://dropthatthing.com/galaxy?pilot=")).toBe(true);
    expect(parsePilotShare(new URL(link).searchParams.get("pilot"))).toEqual(pilot);
  });
  it("shows no card for a link that was tampered with", () => {
    for (const bad of [null, "", "NOVA-07", "nova-07.US.viper.ff3da5.12.340.51.22", "NOVA-07.US.tank.ff3da5.12.340.51.22", "NOVA-07.US.viper.zzzzzz.12.340.51.22",
      "NOVA-07.US.viper.ff3da5.99.340.51.22", "NOVA-07.US.viper.ff3da5.12.-3.51.22", "NOVA-07.US.viper.ff3da5.12.340.51.22.<script>", "NOVA-07.USA.viper.ff3da5.12.340.51.22"]) expect(parsePilotShare(bad)).toBeNull();
  });
  it("keeps a pilot with no country shareable", () => {
    expect(parsePilotShare(new URL(pilotShareLink({ ...pilot, country: "" })).searchParams.get("pilot"))?.country).toBe("");
  });
});

describe("suit and halo neon picks", () => {
  beforeEach(() => { localStorage.clear(); resetNeonParts(); });
  it("follow the jet until picked, keep their own colour once picked, and go back to the jet on match", () => {
    expect(shownSuit()).toBeNull(); expect(shownHalo()).toBeNull();
    setNeonPart("suit", "#7DF3FF"); setNeonPart("halo", "#ffd36e");
    expect(shownSuit()).toBe("#7df3ff"); expect(shownHalo()).toBe("#ffd36e");
    resetNeonParts(); expect(shownSuit()).toBe("#7df3ff");
    setNeonPart("suit", null); setNeonPart("halo", "red");
    expect(shownSuit()).toBeNull(); expect(shownHalo()).toBeNull();
  });
});

describe("wingmen from the pilot's own country", () => {
  const me: LobbyPilot = { id: "me", callsign: "ACE-01", badge: "fan", craft: "aegis", rank: 1, country: "GB", ai: false };
  it("puts same-country computer wingmen on the pilot's own team in a 4v4 so there is always a jet to link with", () => {
    const roster = buildRoster(me, [], aiPool(seeded(), 7, "tdm", "GB"), "tdm");
    expect(roster.alpha.filter(seat => seat.id !== "me" && seat.country === "GB").length).toBeGreaterThanOrEqual(2);
  });
  it("gives 10v10 five wingmen from the pilot's country, with USA and Canada across; USA against Canada when the country is unknown", () => {
    const roster = buildRoster(me, [], aiPool(seeded(), 19, "cvf", "GB"), "cvf");
    expect(roster.alpha.filter(seat => seat.ai && seat.country === "GB").length).toBeGreaterThanOrEqual(5);
    expect(seedCountries("cvf", "US").filter(code => code === "US")).toHaveLength(5);
    expect(seedCountries("cvf", "US").filter(code => code === "CA")).toHaveLength(5);
    expect(seedCountries("cvf", null).filter(code => code === "CA")).toHaveLength(5);
    expect(seedCountries("tdm", null)).toEqual([]);
  });
});
