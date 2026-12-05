import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import GeoGate from "@/components/GeoGate";

vi.mock("@/components/LegalFooter", () => ({ default: () => null, SANCTIONS_NOTICE: "Sanctions notice" }));

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });

const enter = () => render(<GeoGate><input aria-label="Protected account" /></GeoGate>);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
describe("worldwide entry access", () => {
  it.each(["JP", "ZA", "IN", "NG", "RU", "KE", "SA", "CN"])("opens DTT to %s", async (country) => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ country_code: country }) });
    vi.stubGlobal("fetch", fetcher);
    const view = enter();
    await waitFor(() => expect(fetcher).toHaveBeenCalled());
    await settle();
    expect(view.getByRole("textbox", { name: "Protected account" })).toBeInTheDocument();
  });
  it.each(["CU", "IR", "KP", "SY"])("keeps U.S.-sanctioned %s blocked despite local overrides", async (country) => {
    localStorage.setItem("dtt_admin_override", "1");
    localStorage.setItem("dtt_geo_country", JSON.stringify({ code: "US", ts: Date.now() }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ country_code: country }) }));
    const view = enter();
    await waitFor(() => expect(view.queryByRole("textbox", { name: "Protected account" })).toBeNull());
    expect(view.getByText("DTT IS UNAVAILABLE IN THIS REGION")).toBeInTheDocument();
  });
  it("lets visitors in immediately and when the region cannot be detected", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Unavailable")));
    const view = enter();
    expect(view.getByRole("textbox", { name: "Protected account" })).toBeInTheDocument();
    await settle();
    expect(view.getByRole("textbox", { name: "Protected account" })).toBeInTheDocument();
  });
});
