import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AgeVerification from "@/components/AgeVerification";
const mocks=vi.hoisted(()=>({insert:vi.fn(),affirm:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{from:()=>({insert:mocks.insert})}}));
vi.mock("@/lib/ageConsent",()=>({affirmAgeConsent:mocks.affirm}));
vi.mock("@/i18n/I18nContext",()=>({useI18n:()=>({t:{age_title:"Drop That ",age_subtitle:"Adults only",age_consent:"Adult consent",tos_consent:"Terms consent",contractor_consent:"Independent consent",age_enter:"ENTER",age_leave:"LEAVE"}})}));
vi.mock("@/components/LegalFooter",()=>({default:()=>null}));
// WebGL artwork is verified in the browser; keep consent tests focused on access.
vi.mock("@/components/EntryPassGlobe",()=>({default:()=>null,ENTRY_GLOBE:{tone:"#ff4da6"}}));
vi.mock("@/components/GalaxyReel",()=>({default:()=>null}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
describe("entry consent persistence",()=>{
  it("offers Explore directly to a new visitor without recording consent",()=>{
    const enter=vi.fn();render(<MemoryRouter><AgeVerification onVerified={enter}/></MemoryRouter>);
    expect(screen.getByTestId("visitor-explore")).toHaveAttribute("href","/galaxy?explore");
    expect(screen.getByTestId("visitor-explore")).toHaveTextContent("EXPLORE THE GALAXY");
    expect(enter).not.toHaveBeenCalled();expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("does not enter when consent cannot be recorded",async()=>{
    mocks.insert.mockResolvedValue({error:{message:"Unavailable"}});
    const enter=vi.fn();render(<MemoryRouter><AgeVerification onVerified={enter}/></MemoryRouter>);
    fireEvent.click(screen.getByRole("button",{name:"ENTER"}));
    await waitFor(()=>expect(screen.getByRole("alert")).toBeTruthy());
    expect(enter).not.toHaveBeenCalled();expect(mocks.affirm).not.toHaveBeenCalled();
  });
  it("does not enter when server receipt issuance fails",async()=>{
    mocks.insert.mockResolvedValue({error:null});mocks.affirm.mockRejectedValue(new Error("Unavailable"));
    const enter=vi.fn();render(<MemoryRouter><AgeVerification onVerified={enter}/></MemoryRouter>);
    fireEvent.click(screen.getByRole("button",{name:"ENTER"}));
    await waitFor(()=>expect(screen.getByRole("alert")).toBeTruthy());expect(enter).not.toHaveBeenCalled();
  });
  it("records all three statements with one tap and enters", async () => {
    mocks.insert.mockResolvedValue({ error: null }); mocks.affirm.mockResolvedValue("receipt");
    const enter = vi.fn(); render(<MemoryRouter><AgeVerification onVerified={enter} /></MemoryRouter>);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    for (const statement of ["Adult consent", "Terms consent", "Independent consent"]) expect(screen.getByText(statement)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ENTER" }));
    await waitFor(() => expect(enter).toHaveBeenCalledWith("enter"));
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
      consent_type: "age_tos_contractor_gate",
      consent_text: "[AGE] Adult consent [TOS] Terms consent [CONTRACTOR] Independent consent",
    }));
  });
  it("LOG IN records the same consent and goes straight to sign-in", async () => {
    mocks.insert.mockResolvedValue({ error: null }); mocks.affirm.mockResolvedValue("receipt");
    const enter = vi.fn(); render(<MemoryRouter><AgeVerification onVerified={enter} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "LOG IN" }));
    await waitFor(() => expect(enter).toHaveBeenCalledWith("login"));
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });
});
