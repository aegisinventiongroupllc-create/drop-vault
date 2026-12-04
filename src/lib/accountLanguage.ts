import { EXTRA_LANGUAGES } from "@/lib/siteTranslate";

/** Languages with hand-written wording; every other choice uses saved or automatic translation. */
const NATIVE_LANGUAGES = ["en", "es", "pt", "fr"];
/** Set when this browser picks a language, cleared once the account has stored it. */
export const LANGUAGE_PENDING_KEY = "dtt_lang_pending";

export function isSupportedLanguage(code: unknown): code is string {
  return typeof code === "string" && (NATIVE_LANGUAGES.includes(code) || Object.prototype.hasOwnProperty.call(EXTRA_LANGUAGES, code));
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The language this browser was explicitly set to, or null while it only follows the phone's language. */
export function localLanguageChoice(storage: Pick<Storage, "getItem"> = localStorage): string | null {
  const auto = storage.getItem("dtt_auto_lang");
  if (isSupportedLanguage(auto)) return auto;
  const locale = storage.getItem("dtt_locale");
  return locale && NATIVE_LANGUAGES.includes(locale) ? locale : null;
}

/** Write a language choice the same way the language menu does, without reloading. */
export function storeLanguageChoice(code: string, storage: Store = localStorage): void {
  if (NATIVE_LANGUAGES.includes(code)) { storage.setItem("dtt_locale", code); storage.removeItem("dtt_auto_lang"); }
  else { storage.setItem("dtt_locale", "en"); storage.setItem("dtt_auto_lang", code); }
}

export type LanguageSync = { action: "save" | "apply" | "none"; lang?: string };

/**
 * Decide what to do when a signed-in account loads: a language just picked in this browser is saved to the
 * account; otherwise the account's saved language wins over whatever this browser had.
 */
export function resolveLanguageSync(local: string | null, pending: boolean, remote: unknown): LanguageSync {
  const saved = isSupportedLanguage(remote) ? remote : null;
  if (local && (pending || !saved)) return local === saved ? { action: "none" } : { action: "save", lang: local };
  if (saved && saved !== local) return { action: "apply", lang: saved };
  return { action: "none" };
}
