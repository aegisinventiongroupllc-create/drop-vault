import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TargetCard, { type TargetRead } from "@/components/dogfight/TargetCard";

vi.mock("@/lib/flagArt", () => ({ loadFlagArt: async () => null }));
afterEach(cleanup);

const target: TargetRead = {
  pilot: { name: "Aria.Fox", country: "BR" },
  hull: 1,
  range: 120,
  speed: 40,
  real: true,
  zoomed: false,
  photo: "https://media.example/aria.jpg",
  color: "#123456",
};

describe("zoomed real-pilot identity", () => {
  it("shows the real profile picture and expands the country only when the sight is zoomed", () => {
    const { rerender } = render(<TargetCard target={target} color="#3dff7a" cpu="Computer pilot" />);
    expect(screen.getByTestId("target-card")).toHaveAttribute("data-real", "true");
    expect(screen.getByTestId("target-profile")).toHaveAttribute("data-photo", "shared");
    expect(screen.queryByTestId("target-profile-country")).toBeNull();
    rerender(<TargetCard target={{ ...target, zoomed: true }} color="#3dff7a" cpu="Computer pilot" />);
    expect(screen.getByTestId("target-profile-country")).toHaveTextContent("Brazil");
    expect(screen.getByRole("img", { name: "Aria.Fox's custom avatar" })).toBeVisible();
  });

  it("does not turn a computer opponent into a DTT member profile", () => {
    render(<TargetCard target={{ ...target, real: false, zoomed: true, photo: undefined }} color="#3dff7a" cpu="Computer pilot" />);
    expect(screen.queryByTestId("target-profile")).toBeNull();
    expect(screen.getByText("Computer pilot")).toBeVisible();
  });
});
