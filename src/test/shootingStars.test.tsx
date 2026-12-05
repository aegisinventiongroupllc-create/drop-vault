import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } } }));
import ShootingStarCatch from "@/components/ShootingStarCatch";
import { forgetShootingStars, parseStars, pickStar, rememberVisitorCountry, STAR_COPY, visitorCountryHint } from "@/lib/shootingStars";
import { savedUiTranslations } from "@/lib/uiTranslation";
import publicCatalog from "@/i18n/publicCatalog.json";

const star = (handle: string, country: string | null = "US") => ({ handle, country, photo: `https://files.example/${handle}.jpg` });
const view = () => render(<MemoryRouter><ShootingStarCatch /></MemoryRouter>);

beforeEach(() => { localStorage.clear(); forgetShootingStars(); invoke.mockReset(); });
afterEach(cleanup);

describe("shooting stars", () => {
  it("accepts only a valid handle, a secure picture link and a country code", () => {
    expect(parseStars({ stars: [star("nova_star"), { handle: "x", photo: "https://a/b.jpg" }, { handle: "good_name", photo: "javascript:alert(1)" }, { handle: "other_one", photo: "https://a/c.jpg", country: "Narnia" }] }))
      .toEqual([star("nova_star"), { handle: "other_one", photo: "https://a/c.jpg", country: null }]);
    expect(parseStars({ error: "Unavailable" })).toEqual([]);
  });
  it("prefers stars from the visitor's country and avoids the same star twice in a row", () => {
    const sky = [star("us_star", "US"), star("jp_star", "JP"), star("za_star", "ZA")];
    expect(pickStar(sky, null, "JP", () => 0.99)?.handle).toBe("jp_star");
    expect(pickStar(sky, "jp_star", "JP", () => 0)?.handle).toBe("us_star");
    expect(pickStar([star("only_one")], "only_one")?.handle).toBe("only_one");
    expect(pickStar([], null)).toBeNull();
    expect(visitorCountryHint("en-ZA")).toBe("ZA");
    expect(visitorCountryHint("fr")).toBeUndefined();
  });
  it("shows the invitation but nothing catchable before the 18+ entry confirmation", () => {
    view();
    expect(screen.getByText(STAR_COPY.hint)).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: STAR_COPY.still })).toHaveLength(0);
    expect(invoke).not.toHaveBeenCalled();
  });
  it("shows only the caught creator's picture, with a link that goes through the normal profile gates", async () => {
    localStorage.setItem("dtt_age_consent_receipt", "receipt");
    invoke.mockResolvedValue({ data: { stars: [star("nova_star", "JP")] }, error: null });
    view();
    fireEvent.pointerDown(screen.getAllByRole("button", { name: STAR_COPY.still })[0]);
    await waitFor(() => expect(screen.getByTestId("caught-star-photo").getAttribute("src")).toBe("https://files.example/nova_star.jpg"));
    expect(invoke).toHaveBeenCalledWith("shooting-stars", expect.anything());
    expect(screen.getByRole("link", { name: STAR_COPY.profile }).getAttribute("href")).toBe("/creator/nova_star");
    expect(screen.queryByText(/nova_star/)).toBeNull();
    expect(screen.getByText(STAR_COPY.gate)).toBeTruthy();
  });
  it("explains kindly when no creator has been picked yet", async () => {
    localStorage.setItem("dtt_age_consent_receipt", "receipt");
    invoke.mockResolvedValue({ data: { stars: [] }, error: null });
    view();
    fireEvent.pointerDown(screen.getAllByRole("button", { name: STAR_COPY.still })[0]);
    await waitFor(() => expect(screen.getByText(STAR_COPY.none)).toBeTruthy());
    expect(screen.queryByTestId("caught-star-photo")).toBeNull();
  });
  it("shows the flag of the country the device is in while the first stars are still being chosen", async () => {
    localStorage.setItem("dtt_age_consent_receipt", "receipt");
    rememberVisitorCountry("jp");
    invoke.mockResolvedValue({ data: { stars: [] }, error: null });
    view();
    fireEvent.pointerDown(screen.getAllByRole("button", { name: STAR_COPY.still })[0]);
    await waitFor(() => expect(screen.getByTestId("star-country-flag").querySelector("[data-flag-art]")?.getAttribute("data-flag-art")).toContain("jp.svg"));
    expect(screen.getByTestId("star-country-flag").textContent).toContain("DTT");
    expect(screen.getByText(STAR_COPY.none)).toBeTruthy();
    rememberVisitorCountry(null);
  });
  it("has every shooting-star line saved in every menu language", () => {
    for (const language of Object.keys(publicCatalog).filter(code => code !== "en")) {
      const saved = savedUiTranslations(language);
      for (const line of Object.values(STAR_COPY)) expect(saved[line], `${language}: ${line}`).toBeTruthy();
    }
  });
});
