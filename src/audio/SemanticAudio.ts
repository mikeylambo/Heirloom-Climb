import type { AudioBusName, AudioSystem } from "@slu/web-shell";

export type MusicSlotId = "title_hall" | "crypt_battle" | "catacomb_battle" | "boss_battle" | "ending";

export type SfxEventId =
  | "ui.cursor"
  | "ui.confirm"
  | "ui.back"
  | "combat.hit"
  | "combat.crit"
  | "combat.counter"
  | "combat.heal"
  | "combat.death"
  | "combat.hero_death"
  | "combat.boss_windup"
  | "combat.boss_special"
  | "heirloom.title"
  | "heirloom.awaken"
  | "heirloom.choose"
  | "curse.broken"
  | `pane.fire.${string}`
  | `pane.bite.${string}`;

/** `pane.fire.<id>`: each pane's own voice (start Hz, end Hz, seconds, wave), played in sequence. A recorded take can replace any. */
export const PANE_TONES: Record<string, [number, number, number, OscillatorType][]> = {
  keen: [[1400, 2200, 0.06, "square"], [2200, 900, 0.08, "triangle"]],
  barbed: [[300, 900, 0.05, "sawtooth"], [900, 200, 0.07, "sawtooth"]],
  leech: [[200, 120, 0.18, "sine"]],
  ward: [[880, 880, 0.12, "triangle"], [1320, 1320, 0.1, "sine"]],
  cleave: [[160, 60, 0.16, "sawtooth"]],
  firstblood: [[600, 1800, 0.05, "square"]],
  headsman: [[110, 40, 0.22, "square"]],
  flurry: [[700, 900, 0.04, "triangle"], [900, 1100, 0.04, "triangle"]],
  young: [[660, 660, 0.18, "sine"], [495, 495, 0.18, "sine"]],
  kindred: [[262, 330, 0.08, "triangle"], [330, 392, 0.08, "triangle"], [392, 523, 0.1, "triangle"]],
  saint: [[1568, 1175, 0.3, "sine"]],
  crown: [[523, 784, 0.14, "triangle"]],
  tear: [[1046, 523, 0.4, "sine"]],
  hollow: [[90, 90, 0.2, "sine"]],
  heart: [[70, 60, 0.08, "sine"], [70, 60, 0.08, "sine"]],
  thirst: [[240, 80, 0.12, "sawtooth"]],
  frenzy: [[400, 1600, 0.1, "sawtooth"]],
  pyre: [[180, 420, 0.2, "sawtooth"]],
  deathless: [[60, 300, 0.5, "triangle"], [300, 600, 0.3, "sine"]],
};

const MUSIC_PATTERNS: Record<MusicSlotId, { tempoMs: number; notes: number[]; wave: OscillatorType; cutoff: number }> = {
  title_hall: { tempoMs: 680, notes: [146.83, 174.61, 220.0, 261.63, 220.0, 174.61, 130.81, 164.81], wave: "triangle", cutoff: 760 },
  crypt_battle: { tempoMs: 300, notes: [146.83, 174.61, 220.0, 233.08, 220.0, 174.61, 164.81, 220.0], wave: "sawtooth", cutoff: 920 },
  catacomb_battle: { tempoMs: 340, notes: [130.81, 155.56, 196.0, 233.08, 196.0, 155.56, 146.83, 196.0], wave: "triangle", cutoff: 820 },
  boss_battle: { tempoMs: 220, notes: [110.0, 130.81, 155.56, 164.81, 155.56, 130.81, 123.47, 164.81], wave: "sawtooth", cutoff: 1180 },
  ending: { tempoMs: 520, notes: [174.61, 220.0, 261.63, 329.63, 349.23, 329.63, 261.63, 220.0], wave: "sine", cutoff: 1100 }
};

/**
 * Semantic WebAudio system implementing @slu/web-shell's AudioSystem contract.
 * Plays procedural gothic-RPG synth SFX & ambient organ loops out of the box,
 * and seamlessly uses drop-in .ogg/.mp3/.wav tracks from `public/audio/<slot>.<ext>` when present.
 */
export class SemanticAudio implements AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private busGains = new Map<string, GainNode>();
  private busVolumes: Record<string, number> = { master: 0.8, music: 0.55, sfx: 0.8, ui: 0.7 };
  private muted = false;
  private paused = false;

  private activeSlot: MusicSlotId | null = null;
  private synthInterval: number | null = null;
  private synthStep = 0;

  private customTracks = new Map<MusicSlotId, HTMLAudioElement>();
  private activeHtmlAudio: HTMLAudioElement | null = null;

  constructor() {
    this.probeCustomTracks();
  }

  private probeCustomTracks(): void {
    const slots: MusicSlotId[] = ["title_hall", "crypt_battle", "catacomb_battle", "boss_battle", "ending"];
    for (const slot of slots) {
      for (const ext of ["ogg", "mp3", "wav"]) {
        const audio = new Audio();
        audio.loop = true;
        audio.preload = "none";
        audio.src = `./audio/${slot}.${ext}`;
        audio.addEventListener(
          "canplaythrough",
          () => {
            if (!this.customTracks.has(slot)) {
              this.customTracks.set(slot, audio);
              if (this.activeSlot === slot) this.playMusic(slot, { loop: true, fadeMs: 900 });
            }
          },
          { once: true }
        );
        // Trigger lightweight header probe
        audio.load();
      }
    }
  }

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      for (const bus of ["music", "sfx", "ui"]) {
        const g = this.ctx.createGain();
        g.connect(this.masterGain);
        this.busGains.set(bus, g);
      }
      this.applyVolumes();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    if (this.activeSlot && !this.synthInterval && !this.activeHtmlAudio) {
      this.startActiveMusic();
    }
  }

  setBusVolume(bus: AudioBusName, value: number): void {
    this.busVolumes[bus] = Math.max(0, Math.min(1, value));
    this.applyVolumes();
  }

  getBusVolume(bus: AudioBusName): number {
    return this.busVolumes[bus] ?? 0.8;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
  }

  pauseAll(): void {
    this.paused = true;
    this.activeHtmlAudio?.pause();
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend();
  }

  resumeAll(): void {
    this.paused = false;
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
    if (this.activeHtmlAudio && !this.muted) void this.activeHtmlAudio.play().catch(() => {});
  }

  private applyVolumes(): void {
    const m = this.muted ? 0 : (this.busVolumes.master ?? 0.8);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m, this.ctx.currentTime, 0.04);
    }
    for (const [bus, node] of this.busGains.entries()) {
      if (this.ctx) node.gain.setTargetAtTime(this.busVolumes[bus] ?? 0.8, this.ctx.currentTime, 0.04);
    }
    if (this.activeHtmlAudio) {
      this.activeHtmlAudio.volume = m * (this.busVolumes.music ?? 0.55);
    }
  }

  playMusic(id: string, _options?: { loop?: boolean; fadeMs?: number }): void {
    const slot = (id in MUSIC_PATTERNS ? id : "title_hall") as MusicSlotId;
    if (this.activeSlot === slot && (this.synthInterval !== null || this.activeHtmlAudio !== null)) return;
    this.activeSlot = slot;
    this.stopCurrentMusic();
    if (!this.paused) this.startActiveMusic();
  }

  private stopCurrentMusic(): void {
    if (this.synthInterval !== null) {
      window.clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
    if (this.activeHtmlAudio) {
      this.activeHtmlAudio.pause();
      this.activeHtmlAudio.currentTime = 0;
      this.activeHtmlAudio = null;
    }
  }

  private startActiveMusic(): void {
    if (!this.activeSlot) return;
    const custom = this.customTracks.get(this.activeSlot);
    if (custom) {
      this.activeHtmlAudio = custom;
      this.applyVolumes();
      void custom.play().catch(() => {});
      return;
    }

    if (!this.ctx) return;
    const pattern = MUSIC_PATTERNS[this.activeSlot];
    this.synthStep = 0;
    const tick = () => {
      if (!this.ctx || this.paused || this.muted || this.ctx.state !== "running") return;
      const freq = pattern.notes[this.synthStep % pattern.notes.length]!;
      const isDownbeat = this.synthStep % 4 === 0;
      this.synthStep += 1;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = pattern.wave;
      osc.frequency.setValueAtTime(freq, now);
      sub.type = "sine";
      sub.frequency.setValueAtTime(freq * 0.5, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(pattern.cutoff, now);

      const dur = (pattern.tempoMs / 1000) * 1.35;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(isDownbeat ? 0.08 : 0.05, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.busGains.get("music") ?? this.masterGain!);

      osc.start(now);
      sub.start(now);
      osc.stop(now + dur + 0.05);
      sub.stop(now + dur + 0.05);
    };

    tick();
    this.synthInterval = window.setInterval(tick, pattern.tempoMs);
  }

  playSfx(id: string, options?: { volume?: number; pitch?: number }): void {
    if (this.muted || this.paused || !this.ctx || this.ctx.state !== "running") return;
    const busName = id.startsWith("ui.") ? "ui" : "sfx";
    const dest = this.busGains.get(busName) ?? this.masterGain!;
    const vol = (options?.volume ?? 1) * 0.22;
    const pitch = options?.pitch ?? 1;
    const now = this.ctx.currentTime;

    const tone = (freq: number, endFreq: number, dur: number, type: OscillatorType, gainScale = 1, delay = 0) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq * pitch, now + delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq * pitch), now + delay + dur);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(vol * gainScale, now + delay + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      o.connect(g);
      g.connect(dest);
      o.start(now + delay);
      o.stop(now + delay + dur + 0.02);
    };

    switch (id as SfxEventId) {
      case "ui.cursor":
        tone(680, 760, 0.045, "triangle", 0.55);
        break;
      case "ui.confirm":
        tone(523.25, 783.99, 0.08, "triangle", 0.75);
        tone(783.99, 1046.5, 0.1, "sine", 0.55, 0.05);
        break;
      case "ui.back":
        tone(420, 260, 0.09, "triangle", 0.65);
        break;
      case "combat.hit":
        tone(220, 75, 0.09, "sawtooth", 0.85);
        break;
      case "combat.crit":
        tone(480, 140, 0.14, "sawtooth", 1.1);
        tone(960, 1320, 0.12, "triangle", 0.85, 0.02);
        break;
      case "combat.counter":
        tone(340, 620, 0.11, "square", 0.75);
        break;
      case "combat.heal":
        tone(523.25, 659.25, 0.15, "sine", 0.65);
        tone(659.25, 783.99, 0.18, "sine", 0.55, 0.08);
        break;
      case "combat.death":
        tone(180, 52, 0.24, "sawtooth", 0.85);
        break;
      case "combat.hero_death":
        tone(220, 146.83, 0.35, "triangle", 0.9);
        tone(146.83, 73.42, 0.55, "sawtooth", 0.8, 0.25);
        break;
      case "combat.boss_windup":
        tone(140, 320, 0.42, "sawtooth", 0.75);
        break;
      case "combat.boss_special":
        tone(160, 42, 0.34, "sawtooth", 1.15);
        tone(320, 90, 0.25, "square", 0.7, 0.03);
        break;
      case "heirloom.title":
        tone(523.25, 523.25, 0.14, "triangle", 0.8);
        tone(659.25, 659.25, 0.14, "triangle", 0.8, 0.09);
        tone(783.99, 1046.5, 0.28, "triangle", 0.9, 0.18);
        break;
      case "heirloom.awaken":
      case "curse.broken":
        tone(440, 440, 0.18, "triangle", 0.85);
        tone(554.37, 554.37, 0.18, "triangle", 0.85, 0.12);
        tone(659.25, 659.25, 0.2, "triangle", 0.9, 0.24);
        tone(880, 1108.7, 0.45, "sine", 1.0, 0.36);
        break;
      case "heirloom.choose":
        tone(392, 587.33, 0.22, "triangle", 0.85);
        break;
      default: {
        // A pane firing has its own voice; a curse biting plays the same voice low and rough.
        const [, kind, pane] = id.split(".");
        const recipe = PANE_TONES[pane ?? ""];
        if (recipe && (kind === "fire" || kind === "bite")) {
          let at = 0;
          for (const [from, to, dur, wave] of recipe) {
            tone(kind === "bite" ? from * 0.5 : from, kind === "bite" ? to * 0.5 : to, dur, kind === "bite" ? "sawtooth" : wave, 0.7, at);
            at += dur * 0.8;
          }
          break;
        }
        tone(280, 140, 0.08, "triangle", 0.5);
        break;
      }
    }
  }
}
