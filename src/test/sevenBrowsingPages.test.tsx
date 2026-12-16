import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BROWSING_CATEGORIES, CREATOR_CATEGORIES, creatorBrowsingPages, matchesBrowsingCategories } from "@/lib/creatorCategories";
import { allowedVaults, primaryVault } from "@/lib/customerPreference";
import { feedActive, feedPage, feedPageLink, feedTabs } from "@/lib/feed";
import ContentPreferenceChoices from "@/components/ContentPreferenceChoices";
import CreatorIdentityChoices from "@/components/CreatorIdentityChoices";

describe("seven voluntary country browsing pages", () => {
  it.each(BROWSING_CATEGORIES)("keeps %s as an explicit saved choice and shared country page", page => {
    expect(allowedVaults([page])).toEqual([page]);
    expect(feedTabs([page]).map(tab => tab.id)).toEqual([page]);
    expect(feedActive(page, [page])).toBe(page);
    expect(feedPage(new URL(feedPageLink("https://dropthatthing.com", "CA", page)).search)).toBe(page);
  });
  it("keeps four award categories and never turns an identity choice into a new award", () => {
    expect(CREATOR_CATEGORIES).toEqual(["women", "men", "trans_women", "trans_men"]);
    expect(primaryVault(["gay_men"])).toBe("men");
    expect(allowedVaults(["gay_men"])).not.toContain("men");
  });
  it("never infers orientation from a primary category", () => {
    expect(creatorBrowsingPages("men", [])).toEqual(["men"]);
    expect(matchesBrowsingCategories("men", [], ["gay_men"])).toBe(false);
  });
  it("allows a trans creator's voluntarily chosen gay identity to overlap pages", () => {
    expect(creatorBrowsingPages("trans_men", ["gay-men"])).toEqual(["gay_men", "trans_men"]);
    expect(matchesBrowsingCategories("trans_men", ["gay-men"], ["gay_men"])).toBe(true);
    expect(matchesBrowsingCategories("trans_men", ["gay-men"], ["women"])).toBe(false);
  });
  it("allows a voluntarily chosen lesbian identity without making all women lesbians", () => {
    expect(matchesBrowsingCategories("women", ["lesbian-women"], ["lesbian_women"])).toBe(true);
    expect(matchesBrowsingCategories("women", [], ["lesbian_women"])).toBe(false);
  });
  it("adaptive pages require adaptive opt-in, not any unrelated descriptor", () => {
    expect(matchesBrowsingCategories("men", ["muscle-athletic"], ["adaptive"])).toBe(false);
    expect(matchesBrowsingCategories("women", ["mobility-aid-wheelchair-user"], ["adaptive"])).toBe(true);
  });
  it("removing an identity removes that page and no picks means no results", () => {
    expect(matchesBrowsingCategories("men", [], ["gay_men"])).toBe(false);
    expect(matchesBrowsingCategories("men", ["gay-men"], [])).toBe(false);
    expect(feedTabs([])).toEqual([]);
    expect(allowedVaults("both")).toEqual(["women", "men"]);
  });
  it("offers a new customer an explicit gay-men pick without selecting anything else", () => {
    const change = vi.fn();
    const view = render(<ContentPreferenceChoices value={[]} onChange={change} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /^Gay men$/ }));
    expect(change).toHaveBeenCalledWith(["gay_men"]);
    view.unmount();
  });
  it("creator identity choices start unchecked and preserve existing descriptors", () => {
    const change = vi.fn();
    const view = render(<CreatorIdentityChoices value={["adaptive-creator"]} onChange={change} />);
    const gay = screen.getByRole("checkbox", { name: /^Gay men$/ });
    expect(gay).not.toBeChecked();
    fireEvent.click(gay);
    expect(change).toHaveBeenCalledWith(["adaptive-creator", "gay-men"]);
    view.unmount();
  });
});