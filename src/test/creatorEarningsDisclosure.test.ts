import { describe, expect, it } from "vitest";
import { CREATOR_EARNINGS, CREATOR_EARNINGS_SUMMARY } from "@/lib/creatorEarningsDisclosure";
import { calculateCustomRequestSplit } from "@/lib/tokenEconomy";
import { POWER_WEEK_SPLIT, INCENTIVE_DURATION_MS } from "@/lib/paymentSplit";

describe("current creator earnings disclosure values", () => {
  it("uses 90/10 base", () => expect(CREATOR_EARNINGS.base).toBe(90));
  it("uses 91/9 for founding places #2–#10", () => expect(CREATOR_EARNINGS.founding).toBe(91));
  it("uses 100/0 for founding place #1 during year one", () => expect(CREATOR_EARNINGS.foundingFirstYear).toBe(100));
  it("rolls founding place #1 to 95/5 for life after year one", () => expect(CREATOR_EARNINGS.foundingAfterYear).toBe(95));
  it("explains all three founding rates in the shared disclosure", () => {
    expect(CREATOR_EARNINGS_SUMMARY).toContain("100/0");
    expect(CREATOR_EARNINGS_SUMMARY).toContain("95/5");
    expect(CREATOR_EARNINGS_SUMMARY).toContain("91/9");
  });
  it("uses Pro 92/8", () => expect(CREATOR_EARNINGS.pro).toBe(92));
  it("uses Elite 93/7", () => expect(CREATOR_EARNINGS.elite).toBe(93));
  it("uses 92/8 for a seven-day Power Week", () => {
    expect(CREATOR_EARNINGS.powerWeek).toBe(92);
    expect(POWER_WEEK_SPLIT).toEqual({ creator: 92, platform: 8 });
    expect(INCENTIVE_DURATION_MS).toBe(CREATOR_EARNINGS.powerWeekDays * 86_400_000);
  });
  it("uses 95/5 for the annual award", () => expect(CREATOR_EARNINGS.annualAward).toBe(95));
  it("uses 85/15 on ordinary custom requests", () => {
    expect(calculateCustomRequestSplit(100, CREATOR_EARNINGS.request)).toMatchObject({ creatorShare: 85, platformShare: 15 });
  });
  it("uses 90/10 only for Elite custom requests", () => {
    expect(calculateCustomRequestSplit(100, CREATOR_EARNINGS.eliteRequest)).toMatchObject({ creatorShare: 90, platformShare: 10 });
  });
});