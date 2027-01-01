import type { DogfightEvent } from "@/lib/dogfight";
import impact from "@/assets/dogfight-audio/impact.asset.json";
import metal from "@/assets/dogfight-audio/metal.asset.json";
import mechanism from "@/assets/dogfight-audio/mechanism.asset.json";
import laserBlaster from "@/assets/dogfight-audio/laser-blaster.asset.json";
import laserCannon from "@/assets/dogfight-audio/laser-cannon.asset.json";
import laserPulse from "@/assets/dogfight-audio/laser-pulse.asset.json";
import laserIon from "@/assets/dogfight-audio/laser-ion.asset.json";

const RECORDINGS = { impact: impact.url, metal: metal.url, mechanism: mechanism.url, blaster: laserBlaster.url, cannon: laserCannon.url, plasma: laserPulse.url, railgun: laserIon.url };
export const DOGFIGHT_AUDIO = { master: 0.48, maxVoices: 32 } as const;
/** How loud the deep-space bed sits under everything else. */
export const SPACE_LEVEL = 0.11;
export type LaserSoundStyle = "cannon" | "blaster" | "plasma" | "railgun";
export const LASER_SOUNDS: readonly { id: LaserSoundStyle; name: string }[] = [
  { id: "blaster", name: "Movie blaster" },
  { id: "cannon", name: "Battleship cannon" },
  { id: "plasma", name: "Pulse rifle" },
  { id: "railgun", name: "Ion cannon" },
] as const;
/** How loud each mastered theatre shot plays, so the four sit at the same level. */
const LASER_LEVEL: Record<LaserSoundStyle, number> = { blaster: 1, cannon: 0.62, plasma: 1, railgun: 0.78 };
const LASER_KEY = "dtt-galaxy-laser-sound";
export function savedLaserSound(): LaserSoundStyle {
  try {
    const saved = window.localStorage.getItem(LASER_KEY);
    if (saved === "cannon" || saved === "blaster" || saved === "plasma" || saved === "railgun") return saved;
  } catch { /* private browsing */ }
  return "blaster";
}
export function saveLaserSound(style: LaserSoundStyle): void {
  try { window.localStorage.setItem(LASER_KEY, style); } catch { /* lasts for this visit */ }
}

/** Cockpit sound: mechanical recordings, pressure transients and turbine noise, not arcade jingles.
 * All layers share one limiter; loops and one-shots stop when the flight is disposed. */
export class DogfightAudio {
  private ctx: AudioContext;
  private master: GainNode;
  private analyser: AnalyserNode;
  private hiss: AudioBuffer;
  private rumble: AudioBuffer;
  private engineGain: GainNode;
  private turbineGain: GainNode;
  private turbineFilter: BiquadFilterNode;
  private turbine: AudioBufferSourceNode;
  private core: OscillatorNode;
  private voices = new Set<AudioScheduledSourceNode>();
  /** Loops that run for the whole flight (the deep-space bed); stopped with everything else. */
  private voicesKept: AudioScheduledSourceNode[] = [];
  private drive: WaveShaperNode;
  private echo: GainNode;
  private recordings: Partial<Record<keyof typeof RECORDINGS, AudioBuffer>> = {};
  private abort = new AbortController();
  private loading: Partial<Record<keyof typeof RECORDINGS, Promise<void>>> = {};
  private disposed = false;
  private last: Partial<Record<DogfightEvent, number>> = {};
  /** The shot still ringing: the next one fades it out, so rapid fire stays a row of clean shots instead of a wall of tails. */
  private ringing: GainNode | null = null;
  private spaceGain: GainNode;
  private spaceOn = false;
  private flying = false;
  private boosting = false;
  muted = false;
  craft = "stock";
  laserStyle: LaserSoundStyle = savedLaserSound();

  constructor() {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor();
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 16;
    limiter.attack.value = 0.003; limiter.release.value = 0.18;
    this.master = this.ctx.createGain(); this.master.gain.value = DOGFIGHT_AUDIO.master;
    this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 1024;
    this.master.connect(limiter).connect(this.analyser).connect(this.ctx.destination);
    // Laser shots share one overdrive stage and one echo, so a burst of fire costs few nodes and rings on like a shot across open space.
    this.drive = this.ctx.createWaveShaper();
    const curve = new Float32Array(257); for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 128 - 1) * 2.6);
    this.drive.curve = curve; this.drive.oversample = "2x";
    this.echo = this.ctx.createGain(); this.echo.gain.value = 1;
    const delay = this.ctx.createDelay(0.5), feedback = this.ctx.createGain(), damp = this.ctx.createBiquadFilter(), wet = this.ctx.createGain();
    delay.delayTime.value = 0.13; feedback.gain.value = 0.42; damp.type = "lowpass"; damp.frequency.value = 1900; wet.gain.value = 0.34;
    this.echo.connect(delay); delay.connect(damp).connect(feedback).connect(delay); damp.connect(wet).connect(this.master);
    this.drive.connect(this.master); this.drive.connect(this.echo);
    this.hiss = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    this.rumble = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const white = this.hiss.getChannelData(0), brown = this.rumble.getChannelData(0);
    let low = 0;
    for (let i = 0; i < white.length; i++) {
      white[i] = Math.random() * 2 - 1;
      low = (low + white[i] * 0.025) / 1.025; brown[i] = low * 4;
    }
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.turbineGain = this.ctx.createGain(); this.turbineGain.gain.value = 0;
    this.turbineFilter = this.ctx.createBiquadFilter(); this.turbineFilter.type = "lowpass"; this.turbineFilter.frequency.value = 380;
    this.turbine = this.ctx.createBufferSource(); this.turbine.buffer = this.rumble; this.turbine.loop = true;
    this.turbine.connect(this.turbineFilter).connect(this.turbineGain).connect(this.master); this.turbine.start();
    this.core = this.ctx.createOscillator(); this.core.type = "sine"; this.core.frequency.value = 36;
    this.core.connect(this.engineGain).connect(this.master); this.core.start();
    // Deep space, for explore flight: two low tones a fifth apart under slow-breathing filtered noise. Silent until space(true).
    this.spaceGain = this.ctx.createGain(); this.spaceGain.gain.value = 0; this.spaceGain.connect(this.master);
    for (const [pitch, level] of [[55, 0.5], [82.6, 0.28], [110.4, 0.12]] as const) {
      const tone = this.ctx.createOscillator(), part = this.ctx.createGain();
      tone.type = "sine"; tone.frequency.value = pitch; part.gain.value = level;
      tone.connect(part).connect(this.spaceGain); tone.start(); this.voicesKept.push(tone);
    }
    const air = this.ctx.createBufferSource(), airFilter = this.ctx.createBiquadFilter(), airGain = this.ctx.createGain(), breath = this.ctx.createOscillator(), depth = this.ctx.createGain();
    air.buffer = this.rumble; air.loop = true; airFilter.type = "bandpass"; airFilter.frequency.value = 420; airFilter.Q.value = 0.6; airGain.gain.value = 0.9;
    breath.type = "sine"; breath.frequency.value = 0.07; depth.gain.value = 170; breath.connect(depth).connect(airFilter.frequency);
    air.connect(airFilter).connect(airGain).connect(this.spaceGain); air.start(); breath.start(); this.voicesKept.push(air, breath);
    // Loading never blocks combat; old browsers/offline flights retain the procedural mix.
    for (const [name, url] of Object.entries(RECORDINGS)) {
      this.loading[name as keyof typeof RECORDINGS] = fetch(url, { signal: this.abort.signal }).then(response => {
        if (!response.ok) throw new Error("Sound layer unavailable");
        return response.arrayBuffer();
      }).then(bytes => this.ctx.decodeAudioData(bytes)).then(buffer => {
        if (!this.disposed) this.recordings[name as keyof typeof RECORDINGS] = buffer;
      }).catch(() => { /* original procedural layers remain audible */ });
    }
  }

  resume() { if (!this.disposed && this.ctx.state !== "running") void this.ctx.resume().catch(() => {}); }
  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.disposed) this.master.gain.setTargetAtTime(muted ? 0 : DOGFIGHT_AUDIO.master, this.ctx.currentTime, 0.03);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.abort.abort();
    for (const voice of [this.core, this.turbine, ...this.voicesKept, ...this.voices]) { try { voice.stop(); } catch { /* already ended */ } }
    this.voices.clear(); void this.ctx.close().catch(() => {});
  }
  /** Measured output, not a claim that the sandbox can hear the mix. */
  levels() {
    const data = new Float32Array(this.analyser.fftSize); this.analyser.getFloatTimeDomainData(data);
    let peak = 0, sum = 0;
    for (const value of data) { peak = Math.max(peak, Math.abs(value)); sum += value * value; }
    return { peak, rms: Math.sqrt(sum / data.length), voices: this.voices.size };
  }

  engine(level: number, boost: boolean, on: boolean) {
    if (this.disposed) return;
    const now = this.ctx.currentTime, throttle = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));
    const active = on && !document.hidden;
    // Transition-only ignition: never stack a launch on every animation frame.
    if (active && !this.flying && !this.muted && this.ctx.state === "running") {
      this.sample("mechanism", 0.1, 0.7);
      this.body(45, 115, 0.65, 0.12);
      this.texture(220, 1900, 1.1, 0.19, true, 0, 0.16);
      this.texture(700, 3400, 0.7, 0.1, false, 0.1, 0.12);
    } else if (active && boost && !this.boosting && !this.muted && this.ctx.state === "running") {
      this.body(65, 145, 0.3, 0.08);
      this.texture(450, 2400, 0.5, 0.14, false, 0, 0.07);
    }
    this.flying = active; this.boosting = active && boost;
    this.engineGain.gain.setTargetAtTime(active ? 0.045 + throttle * 0.045 : 0, now, 0.18);
    this.turbineGain.gain.setTargetAtTime(active ? 0.13 + throttle * 0.16 + (boost ? 0.1 : 0) : 0, now, 0.2);
    this.core.frequency.setTargetAtTime(36 + throttle * 22 + (boost ? 12 : 0), now, 0.2);
    this.turbineFilter.frequency.setTargetAtTime(320 + throttle * 640 + (boost ? 800 : 0), now, 0.2);
    this.turbine.playbackRate.setTargetAtTime(0.8 + throttle * 0.4 + (boost ? 0.2 : 0), now, 0.2);
  }

  /** The deep-space bed of explore flight: eased in while exploring, eased out everywhere else and while the page is hidden. */
  space(on: boolean) {
    if (this.disposed) return;
    const active = on && !document.hidden;
    if (active === this.spaceOn) return;
    this.spaceOn = active; this.spaceGain.gain.setTargetAtTime(active ? SPACE_LEVEL : 0, this.ctx.currentTime, active ? 1.2 : 0.4);
  }

  private voice(source: AudioScheduledSourceNode, tail: AudioNode[]) {
    if (this.voices.size >= DOGFIGHT_AUDIO.maxVoices) {
      const oldest = this.voices.values().next().value;
      if (oldest) { try { oldest.stop(); } catch { /* ended */ } this.voices.delete(oldest); }
    }
    this.voices.add(source);
    source.onended = () => { this.voices.delete(source); source.disconnect(); tail.forEach(node => node.disconnect()); };
  }
  /** Low-frequency pressure body; no square waves or musical success melodies. */
  private body(from: number, to: number, duration: number, volume: number, delay = 0) {
    const at = this.ctx.currentTime + delay, source = this.ctx.createOscillator(), gain = this.ctx.createGain();
    source.type = "sine"; source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(Math.max(24, to), at + duration);
    gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(volume, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(gain).connect(this.master); this.voice(source, [gain]); source.start(at); source.stop(at + duration + 0.02);
  }
  private texture(from: number, to: number, duration: number, volume: number, low = false, delay = 0, attack = 0.004) {
    const at = this.ctx.currentTime + delay, source = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    source.buffer = low ? this.rumble : this.hiss; source.loop = true;
    filter.type = "lowpass"; filter.Q.value = 0.5; filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(45, to), at + duration);
    gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(gain).connect(this.master); this.voice(source, [filter, gain]);
    source.start(at, Math.random()); source.stop(at + duration + 0.03);
  }
  private sample(name: keyof typeof RECORDINGS, volume: number, rate = 1, delay = 0) {
    const buffer = this.recordings[name]; if (!buffer) return;
    const at = this.ctx.currentTime + delay, source = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    source.buffer = buffer; source.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    filter.type = "lowpass"; filter.frequency.value = 2400; gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master); this.voice(source, [filter, gain]); source.start(at);
  }
  /**
   * The mastered theatre shot for the chosen style: a full-range stereo recording with its own room, played whole.
   * Heavy guns play it lower and louder, the second gun higher and quieter. False until the recording has loaded; the built-in shot plays meanwhile.
   */
  private theatre(heavy: boolean, light: boolean): boolean {
    const buffer = this.recordings[this.laserStyle]; if (!buffer) return false;
    const now = this.ctx.currentTime, source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = buffer; source.playbackRate.value = (heavy ? 0.86 : light ? 1.32 : 1) * (0.97 + Math.random() * 0.06);
    gain.gain.value = LASER_LEVEL[this.laserStyle] * (heavy ? 0.95 : light ? 0.5 : 0.8);
    if (this.ringing) { this.ringing.gain.cancelScheduledValues(now); this.ringing.gain.setTargetAtTime(0, now, 0.045); }
    this.ringing = gain;
    source.connect(gain).connect(this.master); this.voice(source, [gain]); source.start(now);
    return true;
  }
  /** Preview any of the four laser styles on demand from the hangar. */
  previewLaser(style: LaserSoundStyle = this.laserStyle) {
    if (this.disposed || this.muted) return;
    this.resume();
    const shot = () => {
      if (this.disposed || this.muted) return;
      const previous = this.laserStyle;
      this.laserStyle = style; this.laser(false, false); this.laserStyle = previous;
    };
    // The hangar taps before the recording has arrived: wait for it (briefly) so the pilot hears the real shot, not the stand-in.
    if (this.recordings[style]) shot();
    else void Promise.race([this.loading[style], new Promise(resolve => setTimeout(resolve, 2500))]).then(shot, shot);
  }
  /**
   * A heavy energy cannon, not a toy: a hard crack as the beam leaves, two detuned sawtooth tones screaming downward through a resonant filter and an overdrive,
   * a deep thump under it, and an echo that rings on. `heavy` is longer, lower and louder; `light` is the faster second gun.
   */
  private laser(heavy: boolean, light = false) {
    if (this.theatre(heavy, light)) return;
    const now = this.ctx.currentTime, vary = 0.93 + Math.random() * 0.14, long = heavy ? 0.42 : light ? 0.16 : 0.3, level = heavy ? 0.5 : light ? 0.2 : 0.38;
    const style = this.laserStyle;
    const filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    filter.type = "lowpass";
    filter.Q.value = style === "blaster" ? 13 : style === "railgun" ? 11 : style === "plasma" ? 6 : 9;
    filter.frequency.setValueAtTime(style === "plasma" ? 4200 : style === "railgun" ? 9600 : 7600, now);
    filter.frequency.exponentialRampToValueAtTime(style === "plasma" ? 140 : style === "blaster" ? 210 : 260, now + long);
    gain.gain.setValueAtTime(0.0001, now); gain.gain.linearRampToValueAtTime(level, now + 0.004); gain.gain.exponentialRampToValueAtTime(0.0001, now + long);
    filter.connect(gain).connect(this.drive);
    const topBase = style === "blaster" ? (heavy ? 2400 : 2900) : style === "plasma" ? (heavy ? 920 : 1250) : style === "railgun" ? (heavy ? 2200 : 2700) : (heavy ? 1650 : 2150);
    const top = (light ? topBase * 1.25 : topBase) * vary;
    const bottom = style === "plasma" ? 48 : style === "blaster" ? 150 : heavy ? 70 : 110;
    for (const detune of light ? [0] : style === "railgun" ? [-26, 29] : [-14, 17]) {
      const tone = this.ctx.createOscillator(); tone.type = "sawtooth"; tone.detune.value = detune;
      tone.frequency.setValueAtTime(top, now); tone.frequency.exponentialRampToValueAtTime(bottom, now + long);
      tone.connect(filter); this.voice(tone, detune <= 0 ? [filter, gain] : []); tone.start(now); tone.stop(now + long + 0.02);
    }
    // The crack of the discharge, then the weight under it.
    this.texture(style === "railgun" ? 11000 : 9000, style === "railgun" ? 3600 : 2400, style === "railgun" ? 0.09 : 0.045, level * (style === "cannon" ? 0.85 : 0.7));
    if (style === "cannon" && !light) this.sample("metal", level * 0.24, 1.35);
    if (!light) {
      const subFrom = style === "plasma" ? 110 : heavy ? 120 : 150;
      this.body(subFrom * vary, style === "plasma" ? 26 : 30, style === "plasma" ? 0.62 : heavy ? 0.5 : 0.34, level * (style === "plasma" ? 0.95 : 0.78));
      this.texture(520, 70, heavy ? 0.6 : 0.36, level * 0.42, true, 0.01);
    }
  }
  /** Movie-scale mechanical transformation: cascading magnetic locks, hydraulic slams, rising dual-reactor hum, bass drop and bubble-shield snap. */
  private dockSequence() {
    const now = this.ctx.currentTime;
    // 1. Initial heavy hull capture & magnetic lock
    this.sample("impact", 0.28, 0.62, 0);
    this.sample("mechanism", 0.26, 0.52, 0.03);
    this.body(110, 34, 0.38, 0.28, 0);
    // 2. Three cascading Transformers-style hydraulic & ratchet locks
    [0.14, 0.29, 0.45].forEach((offset, step) => {
      this.sample("metal", 0.22, 0.72 + step * 0.18, offset);
      this.sample("mechanism", 0.2, 0.85 + step * 0.16, offset + 0.03);
      this.texture(4200 + step * 1100, 650, 0.11, 0.2, false, offset, 0.004);
      this.body(180 + step * 45, 58 + step * 12, 0.14, 0.18, offset);
    });
    // 3. Rising twin-reactor power hum sweeping into full charge
    const hum = this.ctx.createOscillator(), humFilter = this.ctx.createBiquadFilter(), humGain = this.ctx.createGain();
    hum.type = "sawtooth";
    hum.frequency.setValueAtTime(62, now + 0.48);
    hum.frequency.exponentialRampToValueAtTime(290, now + 0.88);
    humFilter.type = "lowpass"; humFilter.Q.value = 5;
    humFilter.frequency.setValueAtTime(220, now + 0.48);
    humFilter.frequency.exponentialRampToValueAtTime(2800, now + 0.88);
    humGain.gain.setValueAtTime(0.0001, now + 0.48);
    humGain.gain.linearRampToValueAtTime(0.24, now + 0.84);
    humGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    hum.connect(humFilter).connect(humGain).connect(this.drive);
    this.voice(hum, [humFilter, humGain]); hum.start(now + 0.48); hum.stop(now + 1.08);
    // 4. Massive bass drop + shared bubble-shield snap
    this.body(96, 26, 0.75, 0.42, 0.84);
    this.texture(7800, 1200, 0.34, 0.26, false, 0.84, 0.008);
    this.texture(420, 65, 0.85, 0.28, true, 0.85, 0.02);
    this.cue();
  }
  private cannon(heavy: boolean, energy = false) {
    const variation = 0.94 + Math.random() * 0.12;
    // Original energy chirp gives the shot a readable sci-fi leading edge.
    this.body((energy ? 1800 : 1100) * variation, energy ? 220 : 160, 0.105, energy ? 0.075 : 0.045);
    this.texture(energy ? 1800 : 6200, 350, heavy ? 0.26 : 0.12, heavy ? 0.3 : 0.23);
    this.body((energy ? 170 : 110) * variation, 32, heavy ? 0.28 : 0.16, heavy ? 0.22 : 0.14);
    this.texture(460, 80, heavy ? 0.48 : 0.22, 0.15, true, 0.015);
    if (!energy) this.sample("mechanism", 0.065, heavy ? 0.8 : 1.1);
  }
  private explosion(strength: number, duration = 0.95) {
    this.texture(3400, 90, duration, strength * 0.48);
    this.texture(380, 50, duration * 1.5, strength * 0.5, true);
    this.body(95, 27, duration * 0.75, strength * 0.32);
    this.sample("impact", strength * 0.17, 0.7);
    this.texture(1800, 110, duration * 1.1, strength * 0.12, false, 0.12, 0.025);
    this.texture(220, 55, duration * 1.7, strength * 0.15, true, 0.18, 0.08);
    this.sample("metal", strength * 0.075, 0.65);
  }
  private rocket(heavy: boolean, volume = 0.36) {
    // A laser torpedo: the capacitor whines up, discharges with a falling sweep, and the bolt sizzles away. No rocket motor.
    this.body(260, 1500, 0.14, volume * 0.28);
    this.body(heavy ? 760 : 980, 120, heavy ? 0.7 : 0.5, volume * 0.4, 0.13);
    this.body(74, 32, 0.36, volume * 0.38, 0.13);
    this.texture(3000, 320, heavy ? 1.4 : 0.9, volume * 0.45, false, 0.14, 0.04);
  }
  private cue(urgent = false) {
    // Brief restrained avionics pulse, not a melodic pickup/reward sound.
    this.body(urgent ? 680 : 460, urgent ? 680 : 460, 0.075, urgent ? 0.075 : 0.055);
    this.texture(1300, 500, 0.045, 0.035);
    if (urgent) this.body(680, 680, 0.075, 0.075, 0.18);
  }

  /** The lobby lock-in pulse: one restrained tone per second, doubled on the last. */
  lockIn(last = false) { if (!this.disposed && !this.muted && this.ctx.state === "running") this.cue(last); }

  play(event: DogfightEvent) {
    if (this.disposed || this.muted || document.hidden || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const gap = event === "fire" || event === "alt" ? 0.055 : event === "enemyFire" || event === "hit" ? 0.09 : event === "torpedo" || event === "incoming" ? 0.5 : 0.05;
    if (now - (this.last[event] ?? -1) < gap) return;
    this.last[event] = now;
    switch (event) {
      case "fire": this.laser(this.craft === "aegis" || this.craft === "storm"); break;
      case "alt": this.laser(false, true); break;
      case "flak": this.cannon(true, true); this.texture(1200, 90, 0.5, 0.23, true); break;
      case "enemyFire": this.texture(1600, 260, 0.15, 0.09); this.body(100, 38, 0.13, 0.045); break;
      case "hit": this.texture(2300, 600, 0.09, 0.12); this.sample("metal", 0.1, 0.85); break;
      case "boom": this.explosion(0.8); break;
      case "rock": this.texture(5400, 200, 0.5, 0.32); this.body(120, 38, 0.25, 0.1); this.sample("metal", 0.13, 0.65); break;
      case "shard": this.texture(4800, 750, 0.28, 0.15); break;
      case "shardHit": this.explosion(0.6, 0.6); break;
      case "missile": this.rocket(this.craft === "viper" || this.craft === "storm"); break;
      case "arm": case "power": this.sample("mechanism", 0.12); this.texture(1400, 320, 0.08, 0.08); break;
      case "incoming": this.cue(true); break;
      case "hazard": this.cue(true); break;
      case "respawn": this.body(150, 620, 0.5, 0.12); this.texture(900, 3600, 0.55, 0.12); break;
      case "link": this.dockSequence(); break;
      // Light speed: a long rising rush with a deep swell under it, then one low thump on the way out.
      case "warpIn": this.texture(260, 5200, 3.9, 0.3, false, 0, 1.1); this.body(38, 150, 3.9, 0.26); this.texture(900, 2600, 3.9, 0.12, true, 0.3, 1.4); break;
      case "warpOut": this.body(150, 32, 0.9, 0.34); this.texture(5200, 240, 1.1, 0.26); break;
      case "unlink": this.sample("mechanism", 0.22, 0.85, 0); this.sample("metal", 0.18, 0.95, 0.08); this.body(110, 36, 0.38, 0.2); this.texture(2800, 260, 0.52, 0.16); break;
      case "torpedo": this.cue(true); this.rocket(true, 0.13); break;
      case "spin": this.texture(2700, 500, 0.6, 0.26, false, 0, 0.07); this.texture(450, 85, 0.7, 0.22, true); break;
      case "spun": case "evade": case "dodge": this.texture(4200, 250, 0.4, 0.2, false, 0, 0.025); break;
      case "torpHit": this.explosion(1, 1.15); break;
      // Being locked: a faint tick. Missile in flight: a two-tone cockpit alarm.
      case "locking": case "lockTick": this.body(1250, 1250, 0.05, 0.028); break;
      case "alarm": this.body(900, 900, 0.16, 0.1); this.body(640, 640, 0.16, 0.1, 0.2); break;
      case "perk": this.sample("mechanism", 0.14, 0.9); this.texture(900, 2600, 0.5, 0.16, false, 0, 0.2); this.cue(); break;
      case "perkEnd": this.texture(2200, 300, 0.5, 0.14); this.body(300, 180, 0.2, 0.06); break;
      case "pulse": this.body(520, 380, 0.22, 0.03); break;
      case "deny": this.body(210, 160, 0.12, 0.06); break;
      // The shield coming back: a soft rising charge when it starts, two clear notes when it is full.
      case "regen": this.texture(420, 2200, 0.7, 0.07, true); break;
      case "shieldFull": this.body(660, 660, 0.12, 0.07); this.body(990, 990, 0.2, 0.07, 0.13); break;
      case "low": this.cue(true); break;
      case "zoomIn": this.sample("mechanism", 0.09, 1.25); this.texture(900, 2600, 0.16, 0.05); break;
      case "zoomOut": this.sample("mechanism", 0.07, 0.95); break;
      case "lock": this.cue(); this.sample("mechanism", 0.075, 0.85); break;
      case "shield": this.texture(2100, 130, 0.4, 0.24); this.body(140, 48, 0.3, 0.12); break;
      case "hull": this.texture(1600, 65, 0.48, 0.33); this.body(95, 30, 0.38, 0.24); this.sample("metal", 0.25, 0.7); break;
      case "crash": this.explosion(0.8, 0.65); break;
      case "overheat": this.texture(3800, 800, 0.8, 0.2, false, 0, 0.025); this.cue(true); break;
      case "grab": case "capture": case "zone": case "wave": case "cleared": this.texture(900, 180, 0.35, 0.12, true); this.cue(); break;
      case "won": this.texture(1400, 220, 1.2, 0.21, true, 0, 0.12); this.cue(); break;
      case "down": this.explosion(0.95, 1.5); break;
      // A speed gate: a rising synth whoosh with a deep push under it.
      case "gate": this.texture(240, 5200, 0.75, 0.3, false, 0, 0.22); this.body(70, 260, 0.6, 0.22); this.body(520, 1560, 0.5, 0.05, 0.05); break;
      // A crystal or target drone bursting: a bright glassy crack with two falling chimes.
      case "shatter": this.texture(7200, 900, 0.32, 0.24); this.body(1760, 880, 0.26, 0.07); this.body(1320, 660, 0.3, 0.05, 0.06); this.body(110, 40, 0.22, 0.1); break;
      // Passing a structure: one soft radar ping and its echo.
      case "ping": this.body(1180, 1180, 0.16, 0.05); this.body(1180, 1180, 0.2, 0.022, 0.24); break;
    }
  }
}
