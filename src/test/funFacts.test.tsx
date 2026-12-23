import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const saveMyFacts = vi.fn(async (_facts: unknown) => true);
vi.mock("@/lib/spaceMeet", async original => ({ ...(await original<typeof import("@/lib/spaceMeet")>()),
  loadMyFacts: async () => ({ game: "Halo" }), saveMyFacts: (facts: unknown) => saveMyFacts(facts) }));
import MyFunFacts, { FactList } from "@/components/dogfight/FunFacts";

describe("fun facts on a pilot profile", () => {
  it("lists the answers a pilot shared under their questions", () => {
    render(<FactList facts={{ song: "Thunderstruck", game: "Halo" }} />);
    expect(screen.getByTestId("pilot-facts").textContent).toBe("FUN FACTSFAVORITE GAMEHaloHYPE SONGThunderstruck");
  });
  it("says so when a pilot has shared none", () => {
    render(<FactList facts={{}} />);
    expect(screen.getByTestId("pilot-facts").textContent).toBe("FUN FACTSNo fun facts yet.");
  });
  it("saves my changed answers and drops the ones I cleared", async () => {
    render(<MyFunFacts />);
    fireEvent.click(await screen.findByTestId("facts-edit"));
    fireEvent.change(screen.getByTestId("fact-game"), { target: { value: "" } });
    fireEvent.change(screen.getByTestId("fact-snack"), { target: { value: " Hot wings " } });
    fireEvent.click(screen.getByTestId("facts-save"));
    await waitFor(() => expect(saveMyFacts).toHaveBeenCalledWith({ snack: "Hot wings" }));
    await waitFor(() => expect(screen.getByTestId("pilot-facts").textContent).toBe("FUN FACTSGAMING SNACKHot wings"));
  });
  it("will not save an answer holding a web link", async () => {
    render(<MyFunFacts />);
    fireEvent.click(await screen.findByTestId("facts-edit"));
    fireEvent.change(screen.getByTestId("fact-song"), { target: { value: "www.example.com" } });
    expect((screen.getByTestId("facts-save") as HTMLButtonElement).disabled).toBe(true);
  });
});
