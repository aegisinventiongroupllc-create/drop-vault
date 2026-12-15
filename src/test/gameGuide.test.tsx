import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import GameGuide from "@/components/dogfight/GameGuide";
import { GALAXY_COPY } from "@/lib/galaxyFlight";
import { MODES } from "@/lib/matchLobby";

describe("DTT Space Galaxy guide", () => {
  it("opens the complete guide from its gaming button", () => {
    render(<MemoryRouter><GameGuide /></MemoryRouter>);
    fireEvent.click(screen.getByTestId("game-guide-open"));

    expect(screen.getByTestId("game-guide-dialog")).toBeVisible();
    for (const mode of MODES) {
      expect(screen.getByTestId(`guide-mode-${mode.id}`)).toHaveTextContent(GALAXY_COPY[mode.help]);
    }
    expect(screen.getByText(GALAXY_COPY.dockHelp)).toBeVisible();
    expect(screen.getByText(GALAXY_COPY.commsHelp)).toBeVisible();
    expect(screen.getByText(GALAXY_COPY.haloHelp)).toBeVisible();
    expect(screen.getByText(GALAXY_COPY.perkHelp)).toBeVisible();
    expect(screen.getByText(GALAXY_COPY.guideBattleNote)).toBeVisible();
    expect(screen.getByTestId("guide-emojis").children).toHaveLength(5);
    expect(screen.getByText(GALAXY_COPY.note)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "CLOSE" }));
    expect(screen.queryByTestId("game-guide-dialog")).not.toBeInTheDocument();
  });
});
