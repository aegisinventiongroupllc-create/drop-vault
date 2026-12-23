import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DogfightAudio, DOGFIGHT_AUDIO, LASER_SOUNDS } from "@/lib/dogfightAudio";

const nodes: any[] = [];
const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() });
const node = () => {
  const n: any = { gain: param(), frequency: param(), playbackRate: param(), detune: param(), delayTime: param(), Q: param(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), getFloatTimeDomainData: (data: Float32Array) => data.fill(0), fftSize: 1024 };
  n.connect.mockImplementation((next: any) => next); nodes.push(n); return n;
};
class Context {
  sampleRate = 8000; currentTime = 1; state = "running"; destination = node();
  createGain = node; createOscillator = node; createBiquadFilter = node; createBufferSource = node; createDynamicsCompressor = node; createAnalyser = node; createWaveShaper = node; createDelay = node;
  createBuffer = (_channels: number, frames: number) => ({ getChannelData: () => new Float32Array(frames) });
  resume = vi.fn(async () => {}); close = vi.fn(async () => {});
}

describe("cinematic dogfight sound", () => {
  beforeEach(() => { nodes.length = 0; vi.stubGlobal("AudioContext", Context); vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline"))); });
  afterEach(() => vi.unstubAllGlobals());
  it.each(["aegis", "viper", "storm", "solnova"])("keeps %s weapons audible offline: overdriven sawtooth lasers, never arcade square waves", craft => {
    const audio = new DogfightAudio(); audio.craft = craft;
    for (const event of ["fire", "alt", "missile", "boom", "shield", "incoming", "won"] as const) audio.play(event);
    expect(nodes.filter(n => n.start.mock.calls.length).length).toBeGreaterThan(8);
    expect(nodes.some(n => n.type === "square" || n.type === "triangle")).toBe(false);
    // The owner asked for a laser with weight: the main gun is two detuned sawtooth tones through the shared overdrive.
    expect(nodes.filter(n => n.type === "sawtooth").length).toBeGreaterThanOrEqual(2);
    audio.dispose();
  });
  it("mutes and ignores new effects, then restores the same master level", () => {
    const audio = new DogfightAudio(); audio.setMuted(true);
    const before = nodes.length; audio.play("boom"); expect(nodes.length).toBe(before);
    expect(nodes.some(n => n.gain.setTargetAtTime.mock.calls.some((call: number[]) => call[0] === 0))).toBe(true);
    audio.setMuted(false); audio.play("boom"); expect(nodes.length).toBeGreaterThan(before);
    expect(nodes.some(n => n.gain.setTargetAtTime.mock.calls.some((call: number[]) => call[0] === DOGFIGHT_AUDIO.master))).toBe(true);
    audio.dispose();
  });
  it("bounds overlapping voices and releases every source when changing ships", () => {
    const audio = new DogfightAudio();
    for (let i = 0; i < 50; i++) { (audio as any).ctx.currentTime += 0.1; audio.play("boom"); }
    expect(audio.levels().voices).toBe(DOGFIGHT_AUDIO.maxVoices);
    expect(nodes.some(n => n.stop.mock.calls.length > 1)).toBe(true);
    audio.dispose(); expect(audio.levels().voices).toBe(0);
    const before = nodes.length; audio.play("fire"); audio.engine(1, true, true); expect(nodes.length).toBe(before);
    expect(() => audio.dispose()).not.toThrow();
  });
  it("crossfades engine off and clamps invalid throttle values", () => {
    const audio = new DogfightAudio(); audio.engine(NaN, false, true); audio.engine(12, true, true); audio.engine(1, false, false);
    for (const n of nodes) for (const p of [n.gain, n.frequency, n.playbackRate]) for (const call of p.setTargetAtTime.mock.calls) expect(Number.isFinite(call[0])).toBe(true);
    expect((audio as any).engineGain.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 1, 0.18);
    audio.dispose();
  });
  it("plays lift-off and boost once per transition, not every frame", () => {
    const audio = new DogfightAudio();
    audio.engine(0.5, false, true);
    const launched = audio.levels().voices;
    expect(launched).toBe(3);
    for (let i = 0; i < 60; i++) audio.engine(0.5, false, true);
    expect(audio.levels().voices).toBe(launched);
    audio.engine(1, true, true);
    expect(audio.levels().voices).toBe(launched + 2);
    audio.engine(1, true, true);
    expect(audio.levels().voices).toBe(launched + 2);
    audio.engine(0, false, false); audio.engine(0.5, false, true);
    expect(audio.levels().voices).toBe(launched + 5);
    audio.dispose();
  });
  it("adds a descending laser edge and delayed explosion debris without recordings", () => {
    const audio = new DogfightAudio(); audio.craft = "viper";
    const before = nodes.length; audio.play("fire");
    expect(nodes.slice(before).some(n => n.frequency.setValueAtTime.mock.calls.some((c: number[]) => c[0] > 1600)
      && n.frequency.exponentialRampToValueAtTime.mock.calls.some((c: number[]) => c[0] <= 300))).toBe(true);
    const blast = nodes.length; audio.play("boom");
    expect(nodes.slice(blast).filter(n => n.start.mock.calls.some((c: number[]) => c[0] > 1)).length).toBe(2);
    audio.dispose();
  });
  it("offers four laser sound styles defaulting to the movie blaster and plays a multi-stage docking sequence on link", async () => {
    const audio = new DogfightAudio();
    expect(audio.laserStyle).toBe("blaster");
    expect(LASER_SOUNDS.map(s => s.id)).toEqual(["blaster", "cannon", "plasma", "railgun"]);
    for (const style of LASER_SOUNDS) {
      const before = nodes.length;
      audio.previewLaser(style.id);
      // The preview waits for its recording; offline it falls back to the built-in shot.
      await vi.waitFor(() => expect(nodes.length).toBeGreaterThan(before));
    }
    const beforeLink = nodes.length;
    audio.play("link");
    const linkNodes = nodes.slice(beforeLink);
    // Cascading hydraulic locks + rising power hum + bass drop schedule delayed sounds past currentTime (1).
    expect(linkNodes.filter(n => n.start.mock.calls.some((c: number[]) => c[0] > 1.2)).length).toBeGreaterThanOrEqual(5);
    audio.dispose();
  });
});
