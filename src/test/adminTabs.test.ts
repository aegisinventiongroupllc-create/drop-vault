import { describe, expect, it } from "vitest";
import { ADMIN_TABS, adminTabFrom } from "@/lib/adminTabs";

describe("admin portal tabs", () => {
  it("offers the owner's sections in order, with space meeting reports last", () => {
    expect(Object.values(ADMIN_TABS)).toEqual(["Overview & Earnings", "ID & Content Queue", "Payouts & Requests", "Legal & Activity Logs", "Space Galaxy Reports"]);
  });
  it("opens Overview & Earnings for a missing or unknown tab", () => {
    expect(adminTabFrom(null)).toBe("overview");
    expect(adminTabFrom("toString")).toBe("overview");
    expect(adminTabFrom("logs")).toBe("logs");
    expect(adminTabFrom("space")).toBe("space");
  });
});
