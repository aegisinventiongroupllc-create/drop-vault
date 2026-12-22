// @vitest-environment node
import { describe, expect, it } from "vitest";
import { summarizeVipSales } from "../../supabase/functions/_shared/vipSales";

describe("VIP pass sales for the owner's finance view", () => {
  it("adds $1,500 Pro and $3,500 Elite passes as their own total", () => {
    const sales = summarizeVipSales([
      { pass_type: "PRO_PASS", amount_usd: 1500, applied_at: "2027-01-02T00:00:00Z" },
      { pass_type: "PRO_PASS", amount_usd: "1500", applied_at: "2027-01-03T00:00:00Z" },
      { pass_type: "ELITE_PASS", amount_usd: 3500, applied_at: "2027-01-04T00:00:00Z" },
    ]);
    expect(sales).toEqual({ total: 6500, pro_count: 2, elite_count: 1, pro_total: 3000, elite_total: 3500 });
  });
  it("does not count a receipt whose pass was never granted", () => {
    const sales = summarizeVipSales([{ pass_type: "ELITE_PASS", amount_usd: 3500, applied_at: null }]);
    expect(sales.total).toBe(0);
    expect(sales.elite_count).toBe(0);
  });
});
