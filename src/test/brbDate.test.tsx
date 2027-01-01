import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import IdleCountdown from "@/components/IdleCountdown";
import catalog from "@/i18n/brbCatalog.json";
import { EXTRA_LANGUAGES } from "@/lib/siteTranslate";

afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("Be Right Back local date", () => {
  it.each(["en", "es", "ar", "ja", "zh-tw", "he"])("shows the complete date in %s", language => {
    const date = new Date(2027, 0, 1, 12);
    render(<IdleCountdown snapshot={date.getTime()} language={language} />);
    expect(screen.getByTestId("brb-date")).toHaveTextContent(new Intl.DateTimeFormat(language, { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(date));
  });
  it("rolls over at the viewer's local midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 1, 23, 59, 59));
    render(<IdleCountdown language="en" />);
    expect(screen.getByTestId("brb-date")).toHaveTextContent("Friday, January 1, 2027");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByTestId("brb-date")).toHaveTextContent("Saturday, January 2, 2027");
  });
  it("has saved wording for every language in the menu", () => {
    for (const lang of ["en", "es", "pt", "fr", ...Object.keys(EXTRA_LANGUAGES)]) {
      const copy = catalog[lang.toLowerCase() as keyof typeof catalog];
      expect(copy, lang).toBeDefined();
      expect(copy["Be right back"], lang).toBeTruthy();
      expect(copy.BACK, lang).toBeTruthy();
      expect(Intl.DateTimeFormat.supportedLocalesOf([lang])).toHaveLength(1);
    }
  });
});
