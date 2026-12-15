import { describe, expect, it } from "vitest";
import { feedPage, feedPageLink, postAge, FEED_PAGES, feedActive, feedTabs, feedCountry, plainCaption, postLink, FEED_CATEGORIES } from "@/lib/feed";
describe("news feed rules", () => {
  it("Worldwide when no single country is chosen", () => { expect(feedCountry("GLOBAL")).toBe("WW"); expect(feedCountry("ca")).toBe("CA"); });
  it("keeps the five separate category pages", () => { expect(FEED_CATEGORIES.map(c => c.id)).toEqual(["women","men","trans_women","trans_men","adaptive"]); });
  it("share links point to the post, never a media file", () => { expect(postLink("https://dropthatthing.com","abc")).toBe("https://dropthatthing.com/?post=abc"); });
  it("keeps hashtags as plain text", () => { expect(plainCaption("hi #dance")).toBe("hi #dance"); });
  it("offers a member only the creator categories they picked", () => {
    expect(feedTabs(["women"]).map(c => c.id)).toEqual(["women", "adaptive"]);
    expect(feedTabs(["men", "trans_men"]).map(c => c.id)).toEqual(["men", "trans_men", "adaptive"]);
    expect(feedTabs().map(c => c.id)).toEqual(["women", "men", "trans_women", "trans_men", "adaptive"]);
  });
  it("never opens on a category the member did not pick", () => {
    expect(feedActive("men", ["women"])).toBe("women");
    expect(feedActive("men", ["women", "men"])).toBe("men");
    expect(feedActive("women", ["trans_women"])).toBe("trans_women");
  });
  it("organizes every country into the same four creator pages", () => { expect([...FEED_PAGES]).toEqual(["women", "men", "trans_women", "trans_men"]); });
  it("gives each country page its own address", () => {
    expect(feedPageLink("https://dropthatthing.com", "ca", "trans_women")).toBe("https://dropthatthing.com/?nointro=1&station=CA&page=trans_women");
    expect(feedPageLink("https://dropthatthing.com", "GLOBAL", "men")).toBe("https://dropthatthing.com/?nointro=1&page=men");
    expect(feedPage("?station=CA&page=Trans_Women")).toBe("trans_women");
    expect(feedPage("?page=everyone")).toBeNull();
  });
  it("a shared page never opens a category the member did not pick", () => { expect(feedActive(feedPage("?page=men") ?? "women", ["women"])).toBe("women"); });
  it("shows a short post age", () => {
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(postAge("2026-12-15T11:59:40Z", now)).toBe("now");
    expect(postAge("2026-12-15T09:00:00Z", now)).toBe("3h");
    expect(postAge("2026-12-13T12:00:00Z", now)).toBe("2d");
  });
});
