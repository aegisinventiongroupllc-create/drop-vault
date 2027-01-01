import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import BeRightBack from "@/components/BeRightBack";
import { saveTheme, usePersonalGlobe } from "@/lib/userTheme";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getSession: vi.fn(async () => ({ data: { session: { user: { id: "test-creator" } } } })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
  },
  from: (table: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === "account_preferences" ? { account_type: "creator" } : { display_name: "Test Creator" } }) }) }) }),
} }));
vi.mock("@/components/MiniGlobe", () => ({ default: () => {
  const globe = usePersonalGlobe();
  return <output data-testid="creator-globe-colors">{globe.tone}:{globe.borderTone}</output>;
} }));
vi.mock("@/components/GalaxyReel", () => ({ default: ({ styleOverride, toneOverride }: { styleOverride?: string; toneOverride?: string }) => {
  const { brbStyle, brbTone } = usePersonalGlobe();
  return <output data-testid="creator-sky">{styleOverride ?? brbStyle}:{toneOverride ?? brbTone}</output>;
} }));

afterEach(() => { cleanup(); saveTheme({}); });

it("matches the creator's saved galaxy and separate idle selection live", async () => {
  saveTheme({ starStyle: "diamond", galaxy: "#2255ff" });
  render(<BeRightBack />);
  await act(async () => { await Promise.resolve(); });
  fireEvent(window, new Event("dtt-brb-preview"));
  expect(screen.getByTestId("creator-sky")).toHaveTextContent("diamond:#2255ff");
  act(() => saveTheme({ brbStyle: "milkyway", brbTone: "#22ffaa" }));
  expect(screen.getByTestId("creator-sky")).toHaveTextContent("milkyway:#22ffaa");
});

it("uses the creator's saved globe colors and updates them without reopening the screen", async () => {
  saveTheme({ globe: "#2255ff", globeBorder: "#22ffaa" });
  render(<BeRightBack />);
  await act(async () => { await Promise.resolve(); });
  fireEvent(window, new Event("dtt-brb-preview"));
  expect(screen.getByTestId("personal-brb-globe")).toBeInTheDocument();
  expect(screen.getByTestId("creator-globe-colors")).toHaveTextContent("#2255ff:#22ffaa");
  act(() => saveTheme({ globe: "#ff8800", globeBorder: "#aa55ff" }));
  expect(screen.getByTestId("creator-globe-colors")).toHaveTextContent("#ff8800:#aa55ff");
});