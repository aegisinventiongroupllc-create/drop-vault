import { describe, expect, it } from "vitest";
import publicCatalog from "@/i18n/publicCatalog.json";
import { LEGAL_COMPACT_LABELS, LEGAL_GLOBE_HINT, legalCompactCatalog } from "@/i18n/legalCompactCatalog";
import { uiTranslation } from "@/lib/uiTranslation";

describe("compact legal labels", () => {
  it("has seven saved short labels in every non-English public language", () => {
    const languages = Object.keys(publicCatalog);
    expect(languages).toHaveLength(35);
    for (const language of languages) {
      expect(Object.keys(legalCompactCatalog[language] ?? {}), language).toEqual(expect.arrayContaining([...LEGAL_COMPACT_LABELS, LEGAL_GLOBE_HINT]));
    }
  });

  it("uses the saved translation rather than English", () => {
    expect(uiTranslation("Terms", "de")).toBe("Bedingungen");
    expect(uiTranslation("Privacy", "es")).toBe("Privacidad");
  });
});
