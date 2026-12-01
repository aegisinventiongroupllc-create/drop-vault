import { describe, expect, it } from "vitest";
import { scheduledCustomerRequests } from "@/lib/customerRequestCalendar";
import type { CustomRequestRow } from "@/hooks/useCustomRequests";

describe("customer delivery calendar", () => {
  it("shows paid fulfillment deadlines, never unpaid agreements or access expiration", () => {
    const request = (id: string, status: string, deadline: string | null) => ({ id, status, fulfillment_deadline: deadline, expires_at: "2027-02-01T00:00:00Z" } as CustomRequestRow);
    const rows = [request("later", "paid", "2027-01-04T00:00:00Z"), request("unpaid", "accepted", "2027-01-02T00:00:00Z"), request("earlier", "paid", "2027-01-03T00:00:00Z"), request("no-deadline", "paid", null)];
    expect(scheduledCustomerRequests(rows).map(row => row.id)).toEqual(["earlier", "later"]);
    expect(rows.map(row => row.id)).toEqual(["later", "unpaid", "earlier", "no-deadline"]);
    expect(rows[0].fulfillment_deadline).toBe("2027-01-04T00:00:00Z");
  });
});