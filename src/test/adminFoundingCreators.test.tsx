import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminFoundingCreators from "@/components/AdminFoundingCreators";
import { supabase } from "@/integrations/supabase/client";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

const invoke = vi.mocked(supabase.functions.invoke);
const rows = [
  { creator_id: "first-active", country: "US", vault_side: "women", slot: 1, locked_at: "2026-01-01", ends_at: "2999-01-01", split_creator: 100, split_platform: 0, display_name: "firstactive", email: null },
  { creator_id: "first-expired", country: "US", vault_side: "men", slot: 1, locked_at: "2025-01-01", ends_at: "2000-01-01", split_creator: 100, split_platform: 0, display_name: "firstexpired", email: null },
  { creator_id: "second", country: "US", vault_side: "women", slot: 2, locked_at: "2026-01-01", ends_at: "9999-12-31", split_creator: 91, split_platform: 9, display_name: "second", email: null },
];

afterEach(cleanup);
beforeEach(() => invoke.mockResolvedValue({ data: { rows }, error: null }));

describe("admin founding-creator presentation", () => {
  it("shows ten places and explains active and expired first-place awards", async () => {
    render(<AdminFoundingCreators />);
    expect(await screen.findByText("FOUNDING 10 BY COUNTRY")).toBeInTheDocument();
    expect(screen.getByTestId("founding-admin-rules")).toHaveTextContent("10 founding places per category and country");
    fireEvent.click(screen.getByRole("button", { name: /UNITED STATES/i }));
    expect(await screen.findByText(/100\/0 for year one · until/)).toBeInTheDocument();
    expect(screen.getByText(/95\/5 for life · year one ended/)).toBeInTheDocument();
    expect(screen.getByText("91/9 for life")).toBeInTheDocument();
    expect(screen.getByText("WOMEN · 2/10")).toBeInTheDocument();
  });
});
