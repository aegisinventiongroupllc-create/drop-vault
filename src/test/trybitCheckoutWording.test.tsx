import { readFileSync } from "node:fs";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import BuyTokensModal from "@/components/BuyTokensModal";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn().mockResolvedValue({ data: null, error: null }), functions: { invoke: vi.fn().mockResolvedValue({ data: { enabled: false } }) } } }));
afterEach(cleanup);

const CATALOGS = ["src/i18n/publicCatalog.json", "src/i18n/launchCatalog.json", "src/i18n/uiCatalog.json"];

const PAYMENT_SOURCES = [
  "src/components/BuyTokensModal.tsx",
  "src/components/VipCheckoutDialog.tsx",
  "src/components/CreatorPaymentOverview.tsx",
  "src/components/CreatorRevenueTerms.tsx",
  "src/components/CreatorAgreementModal.tsx",
  "src/components/LifetimeUpgradeStore.tsx",
  "src/components/MemberDashboard.tsx",
  "supabase/functions/vip-checkout/index.ts",
  "supabase/functions/cryptocloud-create-invoice/index.ts",
];

const CHECKOUT_NOTE =
  "Pay with cryptocurrency through Trybit. Supported coins: USDT, USDC, BTC, LTC, ETH, SOL, TRX, TON, BNB and more. Any network charge appears on the Trybit payment page before you confirm.";

describe("Trybit payment-method wording", () => {
  it("never writes the unacceptable TryBit or old CryptoCloud spelling in saved translations", () => {
    for (const path of CATALOGS) {
      const catalog = JSON.parse(readFileSync(path, "utf8")) as Record<string, Record<string, string>>;
      for (const [lang, entries] of Object.entries(catalog)) {
        for (const [key, value] of Object.entries(entries)) {
          expect(`${lang} ${key} ${value}`, path).not.toContain("TryBit");
          expect(`${lang} ${key} ${value}`, path).not.toContain("CryptoCloud");
        }
      }
    }
  });

  it("never writes the unacceptable TryBit spelling in payment screens or payment functions", () => {
    for (const path of PAYMENT_SOURCES) {
      expect(readFileSync(path, "utf8"), path).not.toContain("TryBit");
    }
  });

  it("names the crypto method Trybit on the checkout payment step", async () => {
    await act(async () => { render(<MemoryRouter><BuyTokensModal onClose={() => {}} onPurchase={() => {}} /></MemoryRouter>); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /CONTINUE TO PAYMENT/ })); });
    expect(screen.getByRole("button", { name: /TRYBIT/ })).toBeInTheDocument();
    expect(screen.queryByText(/^CRYPTO$/)).not.toBeInTheDocument();
  });

  it("lets the buyer pay with any coin switched on in Trybit, not a fixed pair", () => {
    for (const path of ["supabase/functions/vip-checkout/index.ts", "supabase/functions/cryptocloud-create-invoice/index.ts"]) {
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toContain("available_currencies");
      expect(source, path).not.toMatch(/cryptocurrency:\s*"/);
    }
    const modal = readFileSync("src/components/BuyTokensModal.tsx", "utf8");
    expect(modal).not.toContain("LTC and USDT");
    for (const coin of ["USDT", "USDC", "BTC", "LTC", "ETH", "SOL", "TRX", "TON", "BNB"]) expect(CHECKOUT_NOTE).toContain(coin);
  });

  it("keeps the checkout note translated in every offered language", () => {
    const catalog = JSON.parse(readFileSync("src/i18n/publicCatalog.json", "utf8")) as Record<string, Record<string, string>>;
    const languages = Object.keys(catalog);
    expect(languages.length).toBeGreaterThan(30);
    for (const lang of languages) {
      expect(catalog[lang][CHECKOUT_NOTE], lang).toBeTruthy();
      expect(catalog[lang][CHECKOUT_NOTE], lang).not.toBe(CHECKOUT_NOTE);
    }
  });
});
