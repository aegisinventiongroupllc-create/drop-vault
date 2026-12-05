/** Times Square midnight: January 1, 2027, 00:00 America/New_York. */
export const LAUNCH_AT = Date.parse("2027-01-01T00:00:00-05:00");

export function launchCountdown(now = Date.now()) {
  const total = Math.max(0, Math.ceil((LAUNCH_AT - now) / 1000));
  return { days: Math.floor(total / 86400), hours: Math.floor(total / 3600) % 24, minutes: Math.floor(total / 60) % 60, seconds: total % 60, complete: total === 0 };
}

/** The language the visitor picked, else the device language. */
export function siteLanguage(): string {
  try { return localStorage.getItem("dtt_auto_lang") || localStorage.getItem("dtt_locale") || navigator.language || "en"; } catch { return "en"; }
}

/** Countdown numbers in the numerals of the visitor's language (for example Arabic), two digits wide. */
export function countdownDigits(value: number, language: string = siteLanguage(), width = 2): string {
  try { return new Intl.NumberFormat(language, { minimumIntegerDigits: width, useGrouping: false }).format(value); }
  catch { return String(value).padStart(width, "0"); }
}
