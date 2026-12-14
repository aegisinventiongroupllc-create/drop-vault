import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import AdminSpaceReports from "@/components/AdminSpaceReports";

describe("space meeting reports in the admin dashboard", () => {
  it("lists who was reported, by whom, what they wrote and repeat reports, through the dashboard-code call", async () => {
    const callFinance = vi.fn(async () => ({ total: 3, reports: [{ id: 2, room: "CA", handle: "RAZOR-22", created_at: "2026-12-14T18:00:00Z", times_reported: 3,
      reporter: { email: "fan@example.test", display_name: "Fan" }, reported: { email: "rude@example.test", display_name: "Rude" }, messages: [{ kind: "text", body: "rude words" }] }] }));
    render(<AdminSpaceReports callFinance={callFinance} />);
    expect(await screen.findByText(/Rude · rude@example.test/)).toBeTruthy();
    expect(callFinance).toHaveBeenCalledWith("space_reports");
    expect(screen.getByText("rude words")).toBeTruthy();
    expect(screen.getByText("Reported 3 times in total")).toBeTruthy();
    expect(screen.getByText(/Fan · fan@example.test/)).toBeTruthy();
  });
  it("says so when the reports cannot be loaded", async () => {
    render(<AdminSpaceReports callFinance={async () => { throw new Error("Dashboard code required"); }} />);
    expect((await screen.findByRole("alert")).textContent).toContain("could not be loaded");
  });
});
