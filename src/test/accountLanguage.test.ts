import { describe, expect, it } from "vitest";
import { isSupportedLanguage, localLanguageChoice, resolveLanguageSync, storeLanguageChoice } from "@/lib/accountLanguage";

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

describe("language follows the account", () => {
  it("saves a language just picked in this browser to the account", () => {
    expect(resolveLanguageSync("de", true, null)).toEqual({ action: "save", lang: "de" });
    expect(resolveLanguageSync("de", true, "fr")).toEqual({ action: "save", lang: "de" });
  });
  it("applies the account's language on a device that has none or an older one", () => {
    expect(resolveLanguageSync(null, false, "fr")).toEqual({ action: "apply", lang: "fr" });
    expect(resolveLanguageSync("en", false, "ja")).toEqual({ action: "apply", lang: "ja" });
  });
  it("does nothing when the browser and the account already agree, so the page never reloads in a loop", () => {
    expect(resolveLanguageSync("es", false, "es")).toEqual({ action: "none" });
    expect(resolveLanguageSync("es", true, "es")).toEqual({ action: "none" });
    expect(resolveLanguageSync(null, false, null)).toEqual({ action: "none" });
  });
  it("ignores an unknown saved language instead of applying it", () => {
    expect(isSupportedLanguage("xx")).toBe(false);
    expect(resolveLanguageSync(null, false, "xx")).toEqual({ action: "none" });
    expect(resolveLanguageSync("pt", false, "xx")).toEqual({ action: "save", lang: "pt" });
  });
  it("stores a choice the same way the language menu does", () => {
    const store = memory();
    expect(localLanguageChoice(store)).toBeNull();
    storeLanguageChoice("zh-CN", store);
    expect(localLanguageChoice(store)).toBe("zh-CN");
    storeLanguageChoice("es", store);
    expect(store.getItem("dtt_auto_lang")).toBeNull();
    expect(localLanguageChoice(store)).toBe("es");
  });
});
