import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminCommandHub from "@/components/AdminCommandHub";
import { ADMIN_TABS, type AdminTab } from "@/lib/adminTabs";

vi.mock("@/components/EntryPassGlobe", () => ({ default: () => <div /> }));
afterEach(cleanup);

describe("admin command hub navigation", () => {
  it("opens each existing workspace through the supplied handler", () => {
    const onSelect = vi.fn();
    render(<AdminCommandHub tab="overview" onSelect={onSelect} creators={null} revenue={null} requests={null} activity={[]} onCountries={vi.fn()} onWaitlist={vi.fn()} />);
    const nav = within(screen.getByRole("navigation", { name: "Command center destinations" }));
    for (const id of Object.keys(ADMIN_TABS) as AdminTab[]) {
      fireEvent.click(nav.getByRole("button", { name: new RegExp(ADMIN_TABS[id].toUpperCase().replace(/&/g, "&")) }));
      expect(onSelect).toHaveBeenLastCalledWith(id);
    }
  });
  it("opens the existing country directory and waiting lists without performing any payment action", () => {
    const onCountries = vi.fn(), onWaitlist = vi.fn();
    render(<AdminCommandHub tab="logs" onSelect={vi.fn()} creators={4} revenue={0} requests={0} activity={[]} onCountries={onCountries} onWaitlist={onWaitlist} />);
    fireEvent.click(screen.getByRole("button", { name: /CREATOR ACCOUNTS/ }));
    fireEvent.click(screen.getByRole("button", { name: /WAITING LISTS/ }));
    expect(onCountries).toHaveBeenCalledTimes(1);
    expect(onWaitlist).toHaveBeenCalledTimes(1);
  });
});