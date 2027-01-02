import { describe, expect, it } from "vitest";
import { COUNTRIES, countryOptions, creatorsFirst } from "@/lib/countryOptions";

describe("country list", () => {
  it("lists every country once, under its current code", () => {
    const names = countryOptions().map((country) => country.name);
    expect(new Set(names).size).toBe(names.length);
    const codes = COUNTRIES.map((country) => country.code);
    expect(codes).toEqual(expect.arrayContaining(["BF", "ZW", "MM", "GB", "FR", "DE", "RU", "RS", "VN", "YE"]));
    for (const retired of ["HV", "RH", "BU", "UK", "FX", "DD", "SU", "YU", "CS", "VD", "YD"]) expect(codes).not.toContain(retired);
  });

  it("puts Worldwide first, then countries with creators, busiest first", () => {
    const list = ["GLOBAL", "AF", "AL", "BR", "MX", "US"].map((code) => ({ code }));
    expect(creatorsFirst(list, { US: 4, BR: 1, MX: 4 }).map((country) => country.code)).toEqual(["GLOBAL", "MX", "US", "BR", "AF", "AL"]);
  });

  it("keeps the usual order when no country has creators", () => {
    const list = ["GLOBAL", "AF", "AL"].map((code) => ({ code }));
    expect(creatorsFirst(list, {}).map((country) => country.code)).toEqual(["GLOBAL", "AF", "AL"]);
  });
});
