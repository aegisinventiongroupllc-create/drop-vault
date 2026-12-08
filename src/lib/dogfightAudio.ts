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
  /** Which craft is flying: each has its own gun voices. */
  craft = "stock";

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

  /** Rocket motor: an ignition pop, then a roar of filtered hiss that opens up and fades as the rocket flies away, over a low rumble. */
  private rocket(time: number, volume: number, low = 70) {
    const at = this.ctx.currentTime, src = this.ctx.createBufferSource(), band = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    src.buffer = this.hiss; src.loop = true; band.type = "bandpass"; band.Q.value = 0.6;
    band.frequency.setValueAtTime(260, at); band.frequency.exponentialRampToValueAtTime(2400, at + 0.2); band.frequency.exponentialRampToValueAtTime(420, at + time);
    gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(volume, at + 0.07); gain.gain.exponentialRampToValueAtTime(volume * 0.4, at + 0.45); gain.gain.exponentialRampToValueAtTime(0.0001, at + time);
    src.connect(band).connect(gain).connect(this.master); src.start(at, Math.random() * 0.5); src.stop(at + time + 0.05);
    this.noise(3200, 300, 0.09, volume * 0.6); this.tone("sawtooth", low * 1.7, low * 0.7, time * 0.8, volume * 0.3);
  }

  play(event: DogfightEvent) {
    if (this.muted || document.hidden || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime, gap = event === "missile" ? 0.09 : event === "fire" || event === "alt" ? 0.05 : event === "enemyFire" || event === "hit" ? 0.07 : 0.03;
    if (now - (this.last[event] ?? -1) < gap) return; // never stack the same sound
    this.last[event] = now;
    switch (event) {
      case "fire":
        if (this.craft === "aegis") { this.noise(4200, 300, 0.12, 0.3); this.tone("square", 420, 70, 0.16, 0.16); } // railgun crack
        else if (this.craft === "viper") { this.tone("sine", 2400, 1500, 0.07, 0.1); this.noise(6000, 1200, 0.04, 0.12); } // ion zip
        else if (this.craft === "storm") { this.tone("sawtooth", 90, 900, 0.32, 0.18); this.noise(700, 5200, 0.34, 0.22); } // lance discharge
        else if (this.craft === "solnova") { this.tone("triangle", 880, 330, 0.13, 0.13); this.tone("sine", 1760, 660, 0.1, 0.05); this.noise(3500, 500, 0.06, 0.14); } // plasma blaster
        else { this.noise(4000, 400, 0.07, 0.2); this.tone("square", 320, 80, 0.1, 0.12); }
        break;
      case "alt":
        if (this.craft === "aegis") { this.noise(3000, 600, 0.04, 0.14); this.tone("square", 190, 90, 0.05, 0.1); } // rotary turret
        else if (this.craft === "viper") { this.tone("square", 1900, 1700, 0.035, 0.05); this.noise(5000, 1500, 0.03, 0.08); } // pulse lasers
        else if (this.craft === "storm") { this.noise(1200, 200, 0.16, 0.3); this.tone("square", 150, 80, 0.14, 0.14); } // flak thump
        else { this.noise(2600, 300, 0.09, 0.22); this.tone("square", 220, 70, 0.12, 0.14); } // fusion autocannon
        break;
      case "flak": this.noise(2400, 180, 0.3, 0.32); this.tone("sine", 240, 60, 0.25, 0.2); break;
      case "enemyFire": this.tone("sawtooth", 520, 130, 0.16, 0.05); this.noise(2500, 400, 0.06, 0.06); break;
      case "hit": this.tone("triangle", 900, 420, 0.06, 0.1); break;
      case "boom": this.noise(2600, 70, 0.75, 0.6); this.tone("sine", 150, 34, 0.55, 0.45); break;
      case "rock": this.noise(3800, 500, 0.3, 0.3); this.tone("triangle", 1500, 2600, 0.14, 0.07); break;
      case "shard": this.tone("triangle", 2200, 3400, 0.22, 0.08); this.tone("sine", 1400, 2100, 0.3, 0.06, 0.05); break;
      case "shardHit": [1319, 1760, 2349].forEach((f, i) => this.tone("triangle", f, f, 0.12, 0.1, i * 0.06)); break;
      case "missile":
        if (this.craft === "solnova") { this.noise(6000, 1500, 0.14, 0.34); this.tone("square", 1500, 500, 0.1, 0.08); } // flechette burst
        else if (this.craft === "viper") this.rocket(2, 0.55, 42); // heavy torpedo motor
        else this.rocket(1.3, 0.5);
        break;
      case "arm": this.tone("triangle", 520, 880, 0.08, 0.12); this.tone("square", 1100, 1100, 0.05, 0.06, 0.08); break;
      case "incoming": [0, 0.16, 0.32].forEach(delay => this.tone("square", 880, 620, 0.1, 0.1, delay)); break;
      case "torpedo": [0, 0.11, 0.22, 0.33].forEach(delay => this.tone("square", 1180, 1180, 0.07, 0.11, delay)); this.rocket(1.1, 0.22, 46); break;
      case "spin": this.noise(900, 5200, 0.28, 0.2); this.tone("sine", 240, 620, 0.26, 0.1); break;
      case "spun": this.noise(5200, 600, 0.3, 0.22); [784, 1047, 1568].forEach((f, i) => this.tone("triangle", f, f, 0.1, 0.1, i * 0.05)); break;
      case "torpHit": this.noise(2800, 60, 0.8, 0.65); this.tone("sine", 130, 30, 0.6, 0.45); break;
      case "evade": this.noise(1800, 5200, 0.22, 0.14); this.tone("triangle", 660, 990, 0.12, 0.08); break;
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
