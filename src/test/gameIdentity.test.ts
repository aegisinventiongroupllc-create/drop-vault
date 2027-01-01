import { describe, expect, it } from "vitest";
import { applyIdentityToBuild, identityColor, validGameName, validPilotPhoto } from "@/lib/gameIdentity";
import { parseLobbyRow } from "@/lib/matchLobby";

const identity = { name: "Aria.Fox", country: "BR", color: "#123456", avatar: null, creator: false };

describe("one DTT profile for the game", () => {
  it("accepts public DTT names but not names with spaces or markup", () => {
    expect(validGameName("Aria.Fox")).toBe(true);
    expect(validGameName("Pilot_27")).toBe(true);
    expect(validGameName("Aria Fox")).toBe(false);
    expect(validGameName("<b>Aria</b>")).toBe(false);
  });

  it("uses the saved profile color and country for the jet without changing its craft", () => {
    const build = { craft: "aegis" as const, plasma: 0, glow: null, country: "US" };
    expect(applyIdentityToBuild(build, identity)).toEqual({ craft: "aegis", plasma: -1, glow: "#123456", country: "BR" });
    expect(identityColor({ primary: "#abcdef", globe: "#ffffff" })).toBe("#abcdef");
    expect(identityColor({ globe: "#abcdef" })).toBe("#abcdef");
  });

  it("keeps blocked countries out of the synced jet country", () => {
    const build = { craft: "aegis" as const, plasma: 0, glow: null, country: "US" };
    expect(applyIdentityToBuild(build, { ...identity, country: "CU" }).country).toBe("US");
  });

  it("allows only short-lived HTTPS profile links in a lobby row", () => {
    expect(validPilotPhoto("https://media.example/avatar.jpg?token=abc")).toBe(true);
    expect(validPilotPhoto("javascript:alert(1)")).toBe(false);
    const row = parseLobbyRow({ session_id: "real-1", callsign: "Aria.Fox", craft: "aegis", country: "BR", photo: "https://media.example/avatar.jpg", glow: "#123456" });
    expect(row).toMatchObject({ callsign: "Aria.Fox", country: "BR", photo: "https://media.example/avatar.jpg", glow: "#123456" });
    expect(parseLobbyRow({ session_id: "real-2", callsign: "Aria.Fox", craft: "aegis", photo: "javascript:alert(1)" })?.photo).toBeUndefined();
  });
});
