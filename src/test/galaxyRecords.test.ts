import { describe, expect, it } from "vitest";
import { standingsFor, type CountryRecord } from "@/lib/galaxyRecords";

const line = (country: string, kills: number): CountryRecord => ({ country, pilots: 1, creators: 0, fans: 1, flights: 1, wins: 0, kills });

describe("galaxy country records", () => {
  const records = ["US", "BR", "MX", "JP", "DE", "FR", "SE"].map((code, i) => line(code, 70 - i * 10));

  it("shows the leading countries in order", () => {
    expect(standingsFor(records, "US").map(r => r.country)).toEqual(["US", "BR", "MX", "JP", "DE"]);
    expect(standingsFor(records, "us")[0]).toMatchObject({ rank: 1, home: true });
  });

  it("adds the pilot's own country with its true rank when it is outside the leaders", () => {
    const shown = standingsFor(records, "SE");
    expect(shown).toHaveLength(6);
    expect(shown[5]).toMatchObject({ country: "SE", rank: 7, home: true });
  });

  it("adds nothing for a country with no flights yet", () => {
    expect(standingsFor(records, "KE")).toHaveLength(5);
    expect(standingsFor([], "KE")).toEqual([]);
  });
});
