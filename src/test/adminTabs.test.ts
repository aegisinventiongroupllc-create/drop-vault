import { describe, expect, it } from "vitest";
import { ADMIN_TABS, adminTabFrom } from "@/lib/adminTabs";

describe("admin portal tabs", () => {
  it("offers the owner's four sections in order", () => {
    expect(Object.values(ADMIN_TABS)).toEqual(["Overview & Earnings", "ID & Content Queue", "Payouts & Requests", "Legal & Activity Logs"]);
  });
  it("opens Overview & Earnings for a missing or unknown tab", () => {
    expect(adminTabFrom(null)).toBe("overview");
    expect(adminTabFrom("toString")).toBe("overview");
    expect(adminTabFrom("logs")).toBe("logs");
  });
});
