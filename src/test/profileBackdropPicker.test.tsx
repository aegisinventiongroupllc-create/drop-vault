import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/mediaWatermark", () => ({ prepareBackdropVideo: vi.fn(), watermarkCreatorMedia: vi.fn() }));
vi.mock("@/components/ProfileAvatar", () => ({ default: () => <div /> }));
vi.mock("@/integrations/supabase/client", () => {
  const row = (data: unknown) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data, error: null }), single: async () => ({ data, error: null }) }) }) });
  return { supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "member-1" } } }) },
    from: (table: string) => row(table === "profile_backdrop_settings" ? null : { avatar_config: null }),
    rpc: async () => ({ data: true }),
    storage: { from: () => ({}) },
  } };
});
import ProfileBackdropPicker from "@/components/ProfileBackdropPicker";

afterEach(cleanup);

describe("profile backdrop picker", () => {
  it("offers one camera-roll button for a photo or video and no example designs", async () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    render(<ProfileBackdropPicker />);
    const add = screen.getByRole("button", { name: "ADD PHOTO OR VIDEO FROM CAMERA ROLL" });
    await waitFor(() => expect(add).toHaveProperty("disabled", false));
    const input = screen.getByLabelText("Add backdrop from camera roll") as HTMLInputElement;
    expect(input.accept).toContain("image/jpeg");
    expect(input.accept).toContain("video/mp4");
    expect(input.accept).toContain("video/quicktime");
    expect(screen.getByText("Open with Drop That Thing™")).toBeTruthy();
    for (const example of ["Palm beach", "Neon gaming", "Spring garden"]) expect(screen.queryByText(example)).toBeNull();
    expect(screen.queryByLabelText("Search backdrop designs")).toBeNull();
  });
});
