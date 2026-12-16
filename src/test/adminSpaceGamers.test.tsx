import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import AdminSpaceGamers, { gamerRows, playRows } from "@/components/AdminSpaceGamers";

const row = { country: "us", gamers: "9", creators: 2, fans: 7, women: 5, men: 3, trans_women: 1, trans_men: 0, both_picks: 2, unpicked: 1 };

describe("Space Galaxy gamer count in the admin dashboard", () => {
  it("shows each country with its gamers split by who fans are looking for, through the dashboard-code call", async () => {
    const callFinance = vi.fn(async () => ({ countries: [row, { ...row, country: "CA", gamers: 4, women: 4 }] }));
    render(<AdminSpaceGamers callFinance={callFinance} />);
    const cards = await screen.findAllByTestId("space-gamer-country");
    expect(callFinance).toHaveBeenCalledWith("space_gamers");
    expect(cards).toHaveLength(2);
    const us = within(cards[0]);
    expect(us.getByText("9 gamers")).toBeTruthy();
    expect(us.getByText("2 creators · 7 fans")).toBeTruthy();
    expect(us.getByText("Women").nextSibling?.textContent).toBe("5");
    expect(us.getByText("Men").nextSibling?.textContent).toBe("3");
    expect(us.getByText("Trans Women").nextSibling?.textContent).toBe("1");
    expect(us.getByText("Not picked yet").nextSibling?.textContent).toBe("1");
    expect(screen.getByText(/13 gamers in 2 countries/)).toBeTruthy();
  });
  it("treats missing or bad numbers as zero and drops rows without a country", () => {
    expect(gamerRows({ countries: [{ country: "br", gamers: "x", men: -4 }, { gamers: 3 }] })).toEqual([
      { country: "BR", gamers: 0, creators: 0, fans: 0, women: 0, men: 0, trans_women: 0, trans_men: 0, gay_men: 0, lesbian_women: 0, adaptive: 0, both_picks: 0, unpicked: 0 }]);
  });
  it("ranks countries by flights flown, most first", async () => {
    const play = [{ country: "ca", gamers: 4, flights: "12", wins: 3, kills: 20, last_played: "2026-12-14T10:00:00Z" }, { country: "US", gamers: 9, flights: 40, wins: 11, kills: 90, last_played: null }, { gamers: 2, flights: 99 }];
    expect(playRows({ play }).map(row => [row.country, row.flights])).toEqual([["US", 40], ["CA", 12]]);
    render(<AdminSpaceGamers callFinance={async () => ({ countries: [], play })} />);
    const ranked = await screen.findAllByTestId("space-play-country");
    expect(ranked).toHaveLength(2);
    expect(ranked[0].textContent).toContain("#1");
    expect(ranked[0].textContent).toContain("40 flights");
    expect(ranked[1].textContent).toContain("12 flights");
  });
  it("says so when the count cannot be loaded", async () => {
    render(<AdminSpaceGamers callFinance={async () => { throw new Error("Dashboard code required"); }} />);
    expect((await screen.findByRole("alert")).textContent).toContain("could not be loaded");
  });
});
