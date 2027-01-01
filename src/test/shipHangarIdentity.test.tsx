import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import ShipHangar from "@/components/dogfight/ShipHangar";
import type { GameIdentity } from "@/lib/gameIdentity";
import { neonOf } from "@/lib/shipBuild";

vi.mock("@/lib/flagArt", () => ({ loadFlagArt: async () => null }));
afterEach(cleanup);

const identity: GameIdentity = {
  name: "Aria.Fox",
  country: "BR",
  color: "#123456",
  avatar: null,
  photo: "https://media.example/aria.jpg",
  creator: false,
};

describe("member hangar identity", () => {
  it("shows the DTT name, picture and country and uses the profile color instead of a second picker", async () => {
    render(<MemoryRouter><ShipHangar identity={identity} build={{ craft: "aegis", plasma: -1, glow: "#123456", country: "BR" }} home="BR" onChange={() => {}} /></MemoryRouter>);
    expect(await screen.findByTestId("hangar-profile-name")).toHaveTextContent("Aria.Fox");
    expect(screen.getByRole("img", { name: "Aria.Fox's custom avatar" })).toBeVisible();
    expect(screen.getByTestId("profile-country")).toHaveTextContent("Brazil");
    expect(screen.getByTestId("profile-jet-color")).toBeVisible();
    expect(screen.queryByTestId("neon-picker")).toBeNull();
    expect(screen.getByTestId("ship-picture")).toHaveAttribute("data-glow", neonOf(identity.color));
  });
});
