import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("@/lib/pilotPortrait", () => ({ openPilotPortrait: mocks.open }));
vi.mock("@/components/SelfieCamera", () => ({ default: () => null }));
vi.mock("@/components/dogfight/CyberPilotSuit", () => ({ default: ({ onSaved }: { onSaved: () => void }) => <button type="button" onClick={onSaved}>FINISH SUIT</button> }));
vi.mock("@/components/dogfight/VTuberPilot", () => ({ default: ({ onSaved }: { onSaved: () => void }) => <button type="button" onClick={onSaved}>FINISH AVATAR</button> }));
import ProfilePictureStudio from "@/components/ProfilePictureStudio";

const setup = () => {
  const onPhoto = vi.fn(), onDtt = vi.fn(), onFinished = vi.fn();
  render(<ProfilePictureStudio owner="member-1" onPhoto={onPhoto} onDtt={onDtt} onFinished={onFinished} />);
  return { onPhoto, onDtt, onFinished };
};

describe("shared profile picture studio", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.open.mockReturnValue("data:image/jpeg;base64,finished"); });

  it("offers the game choices and accepts an existing photo", () => {
    const { onPhoto, onDtt } = setup();
    expect(screen.getByRole("button", { name: "CYBER PILOT SUIT" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "VTUBER AVATAR / EXISTING PICTURE" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "USE DTT LOGO" }));
    expect(onDtt).toHaveBeenCalledOnce();
    const file = new File(["picture"], "existing.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Upload an existing profile photo"), { target: { files: [file] } });
    expect(onPhoto).toHaveBeenCalledWith(file);
  });

  it("hands the finished suit picture to the account save instead of creating a second identity", () => {
    const { onFinished } = setup();
    fireEvent.click(screen.getByRole("button", { name: "CYBER PILOT SUIT" }));
    fireEvent.click(screen.getByRole("button", { name: "FINISH SUIT" }));
    expect(mocks.open).toHaveBeenCalledWith("member-1");
    expect(onFinished).toHaveBeenCalledWith("data:image/jpeg;base64,finished");
  });

  it("does the same for a finished VTuber avatar", () => {
    const { onFinished } = setup();
    fireEvent.click(screen.getByRole("button", { name: "VTUBER AVATAR / EXISTING PICTURE" }));
    fireEvent.click(screen.getByRole("button", { name: "FINISH AVATAR" }));
    expect(onFinished).toHaveBeenCalledWith("data:image/jpeg;base64,finished");
  });
});
