import { describe, expect, it } from "vitest";
import { foundingCountries, foundingSlots } from "@/lib/foundingCreators";
import { isBlockedCountry } from "@/lib/restrictedCountries";
import { countryOptions, selectableCountries } from "@/lib/countryOptions";

describe("per-country founding slots", () => {
  it("keeps ten places when a country has no creators", () => {
    const slots = foundingSlots([], "US", "women");
    expect(slots.map((s) => s.slot)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(slots.every((s) => s.creator === null)).toBe(true);
  });
  it("preserves three claimed creators and seven available positions", () => {
    const rows = [1, 2, 3].map((slot) => ({ creator_id: `creator-${slot}`, country: "US", vault_side: "women" as const, slot }));
    const slots = foundingSlots(rows, "US", "women");
    expect(slots.filter((s) => s.creator).map((s) => s.creator?.creator_id)).toEqual(["creator-1", "creator-2", "creator-3"]);
    expect(slots.filter((s) => !s.creator)).toHaveLength(7);
  });
  it("keeps men and women separate", () => {
    const rows = [{ creator_id: "man", country: "US", vault_side: "men" as const, slot: 1 }];
    expect(foundingSlots(rows, "US", "women")[0].creator).toBeNull();
    expect(foundingSlots(rows, "US", "men")[0].creator?.creator_id).toBe("man");
  });
  it.each(["women", "men", "trans_women", "trans_men"] as const)("gives %s ten independent places per country", category => {
    const rows = (["women", "men", "trans_women", "trans_men"] as const).map(vault_side => ({ creator_id: vault_side, country: "US", vault_side, slot: 1 }));
    const slots = foundingSlots(rows, "US", category);
    expect(slots).toHaveLength(10);
    expect(slots.filter(slot => slot.creator).map(slot => slot.creator?.creator_id)).toEqual([category]);
    expect(slots.filter(slot => !slot.creator)).toHaveLength(9);
  });
  it("keeps country awards separate", () => {
    expect(foundingSlots([{ creator_id: "man", country: "US", vault_side: "men", slot: 1 }], "CA", "men")[0].creator).toBeNull();
  });
  it("opens every market except regions under U.S. sanctions", () => {
    for (const code of ["ZA", "JP", "IN", "NG", "KE", "RU"]) expect(isBlockedCountry(code)).toBe(false);
    for (const code of ["CU", "IR", "KP", "SY"]) expect(isBlockedCountry(code)).toBe(true);
    expect(foundingCountries().map((c) => c.code)).toContain("IN");
  });
  it("offers every ID-list country except the four sanctioned regions", () => {
    const expected = countryOptions().filter((country) => !isBlockedCountry(country.code)).map((country) => country.code);
    expect(foundingCountries().map((country) => country.code)).toEqual(expected);
    expect(selectableCountries().map((country) => country.code)).toEqual(expected);
    expect(expected).toEqual(expect.arrayContaining(["US", "ZA", "JP", "IN", "NG", "KE", "RU", "BR"]));
    expect(expected).not.toEqual(expect.arrayContaining(["CU", "IR", "KP", "SY"]));
  });
  it("does not offer Worldwide founding awards", () => {
    const codes = foundingCountries().map((c) => c.code);
    expect(codes).toContain("US");
    expect(codes).not.toContain("GLOBAL");
    expect(codes).not.toContain("CU");
  });
});