import type { DogfightEvent } from "@/lib/dogfight";

/** Arcade sounds made on the device with Web Audio: no files. One mixer: sounds → master → limiter → speakers. */
export class DogfightAudio {
  private ctx: AudioContext;
  private master: GainNode;
  private hiss: AudioBuffer;
  private hum: OscillatorNode;
  private humGain: GainNode;
  private last: Partial<Record<DogfightEvent, number>> = {};
  muted = false;

  constructor() {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor();
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.ratio.value = 12;
    this.master = this.ctx.createGain(); this.master.gain.value = 0.55;
    this.master.connect(limiter).connect(this.ctx.destination);
    this.hiss = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = this.hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.hum = this.ctx.createOscillator(); this.hum.type = "sawtooth"; this.hum.frequency.value = 48;
    const soft = this.ctx.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 220;
    this.humGain = this.ctx.createGain(); this.humGain.gain.value = 0;
    this.hum.connect(soft).connect(this.humGain).connect(this.master); this.hum.start();
  }

  resume() { if (this.ctx.state !== "running") void this.ctx.resume(); }
  setMuted(muted: boolean) { this.muted = muted; this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.03); }
  dispose() { try { this.hum.stop(); } catch { /* already stopped */ } void this.ctx.close(); }

  /** Engine hum follows speed (0..1); boost lifts the pitch. */
  engine(level: number, boost: boolean, on: boolean) {
    const now = this.ctx.currentTime;
    this.humGain.gain.setTargetAtTime(on ? 0.05 + level * 0.09 : 0, now, 0.15);
    this.hum.frequency.setTargetAtTime(42 + level * 46 + (boost ? 34 : 0), now, 0.12);
  }

  private tone(type: OscillatorType, from: number, to: number, time: number, volume: number, delay = 0) {
    const at = this.ctx.currentTime + delay, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + time);
    gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(volume, at + 0.008); gain.gain.exponentialRampToValueAtTime(0.0001, at + time);
    osc.connect(gain).connect(this.master); osc.start(at); osc.stop(at + time + 0.02);
  }
  private noise(from: number, to: number, time: number, volume: number) {
    const at = this.ctx.currentTime, src = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    src.buffer = this.hiss; filter.type = "lowpass"; filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), at + time);
    gain.gain.setValueAtTime(volume, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + time);
    src.connect(filter).connect(gain).connect(this.master); src.start(at, Math.random() * 0.5, time + 0.05);
  }

  play(event: DogfightEvent) {
    if (this.muted || document.hidden || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime, gap = event === "fire" ? 0.05 : event === "enemyFire" || event === "hit" ? 0.07 : 0.03;
    if (now - (this.last[event] ?? -1) < gap) return; // never stack the same sound
    this.last[event] = now;
    switch (event) {
      case "fire": this.tone("square", 1250, 240, 0.11, 0.11); this.tone("sawtooth", 620, 160, 0.09, 0.06); break;
      case "enemyFire": this.tone("sawtooth", 520, 130, 0.16, 0.05); break;
      case "hit": this.tone("triangle", 900, 420, 0.06, 0.1); break;
      case "boom": this.noise(2600, 70, 0.75, 0.6); this.tone("sine", 150, 34, 0.55, 0.45); break;
      case "rock": this.noise(3800, 500, 0.3, 0.3); this.tone("triangle", 1500, 2600, 0.14, 0.07); break;
      case "shard": this.tone("triangle", 2200, 3400, 0.22, 0.08); this.tone("sine", 1400, 2100, 0.3, 0.06, 0.05); break;
      case "shardHit": [1319, 1760, 2349].forEach((f, i) => this.tone("triangle", f, f, 0.12, 0.1, i * 0.06)); break;
      case "missile": this.noise(500, 5200, 0.5, 0.3); this.tone("sawtooth", 180, 760, 0.45, 0.1); break;
      case "deny": this.tone("square", 170, 150, 0.12, 0.08); break;
      case "lock": this.tone("square", 1320, 1320, 0.07, 0.09); this.tone("square", 1760, 1760, 0.1, 0.09, 0.09); break;
      case "shield": this.tone("sine", 620, 210, 0.22, 0.22); this.noise(1800, 300, 0.16, 0.14); break;
      case "hull": this.noise(900, 80, 0.32, 0.5); this.tone("square", 110, 48, 0.28, 0.24); break;
      case "crash": this.noise(600, 60, 0.45, 0.6); this.tone("sine", 90, 30, 0.4, 0.4); break;
      case "overheat": this.noise(5200, 900, 0.5, 0.16); this.tone("square", 300, 190, 0.3, 0.07); break;
      case "power": this.tone("triangle", 660, 990, 0.09, 0.12); break;
      case "wave": [392, 523, 659].forEach((f, i) => this.tone("square", f, f, 0.14, 0.09, i * 0.13)); break;
      case "cleared": [523, 659, 784, 1047].forEach((f, i) => this.tone("triangle", f, f, 0.16, 0.12, i * 0.1)); break;
      case "won": [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone("square", f, f, 0.24, 0.1, i * 0.15)); break;
      case "down": this.noise(3000, 50, 1.4, 0.7); this.tone("sawtooth", 320, 30, 1.2, 0.28); break;
    }
  }
}
