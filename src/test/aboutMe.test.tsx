import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const saveMyCard = vi.fn(async (_card: unknown) => true);
vi.mock("@/lib/spaceMeet", async original => ({ ...(await original<typeof import("@/lib/spaceMeet")>()),
  loadMyCard: async () => ({ bio: "", interests: [], age: null }), saveMyCard: (card: unknown) => saveMyCard(card) }));
import AboutMe, { AboutLine } from "@/components/dogfight/AboutMe";

describe("About me in space comms", () => {
  it("saves the bio, picked interests and age range the fan chose", async () => {
    render(<AboutMe />);
    fireEvent.click(await screen.findByTestId("about-open"));
    fireEvent.change(screen.getByTestId("about-bio"), { target: { value: "Night owl" } });
    fireEvent.click(screen.getByTestId("about-gaming"));
    fireEvent.click(screen.getByTestId("about-age-25-34"));
    fireEvent.click(screen.getByTestId("about-save"));
    await waitFor(() => expect(saveMyCard).toHaveBeenCalledWith({ bio: "Night owl", interests: ["gaming"], age: "25-34" }));
    await waitFor(() => expect(screen.queryByTestId("about-me")).toBeNull());
  });
  it("will not save a bio holding a web link", async () => {
    render(<AboutMe />);
    fireEvent.click(await screen.findByTestId("about-open"));
    fireEvent.change(screen.getByTestId("about-bio"), { target: { value: "www.example.com" } });
    expect((screen.getByTestId("about-save") as HTMLButtonElement).disabled).toBe(true);
  });
  it("shows a creator the fan's age range, interests and words", () => {
    render(<AboutLine full about={{ bio: "Night owl", interests: ["gaming", "cars"], age: "35-44" }} />);
    expect(screen.getByTestId("pilot-about").textContent).toBe("35-44 GAMING · CARSNight owl");
  });
});
