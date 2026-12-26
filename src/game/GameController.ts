import {
  AudioLifecycleCoordinator,
  AudioMixer,
  BrowserInputFamilyDetector,
  BrowserPlatform,
  BrowserStorage,
  SLUWebShell,
  SettingsStore,
  ThreeAdapter,
  bindAudioSettings,
  createRPGAssembly,
  createStrategyAssembly,
  installMobileViewportPolicy
} from "@slu/web-shell";
import { renderLegendCardCanvas } from "../art/LegendCardExport";
import { SemanticAudio } from "../audio/SemanticAudio";
import { StageHost } from "../stage/StageHost";
import type { StyleId } from "../stage/types";
import { CONTACT } from "../art/figures/rig";
import { STEP, createBattle, stepBattle, type Battle } from "../sim/combat";
import { biomeForFloor } from "../sim/foes";
import { paneOf, placement, slotOf, stealable } from "../sim/heirloom";
import { CLASSES } from "../sim/heroes";
import { PANES } from "../sim/panes";
import { SeededRng } from "../sim/rng";
import { runLogText } from "../sim/runlog";
import { decodeSave, encodeSave } from "../sim/savecode";
import { advance, breakCurse, choose, createHouse, die, enterRoom, heirCandidates, killerOf, stakePane, startRun, winFight } from "../sim/run";
import { SAVE_KEY, deserializeHouse, serializeHouse } from "../sim/save";
import { swearVow, vowName, vowOf } from "../sim/vows";
import type { CombatEvent, Heir, House, PaneId } from "../sim/types";
import { PANE_FX } from "../ui/paneFx";
import { iconSvg } from "../ui/icons";
import { FloatingTextLayer } from "../ui/FloatingText";
import { morph } from "../ui/morph";
import { lessonFor, lessonHtml, teach, type Lesson } from "../ui/lessons";
import { emptyTally, readoutHtml, type FightTally } from "../ui/readout";
import { TITLES, noteFire, titleKeys } from "../sim/titles";
import {
  confirmModal,
  doorScreen,
  fightHud,
  forgeScreen,
  galleryModal,
  graveScreen,
  heirScreen,
  codeModal,
  legendModal,
  logModal,
  pauseModal,
  provenance,
  titleScreen,
  type ForgeMode,
  type GraveView
} from "../ui/screens";

/** localStorage throws in some private and embedded contexts; fall back to memory. */
let storageCache: Storage | null = null;
const MOTION_KEY = "heirloom_climb_motion";
const SPEED_KEY = "heirloom_climb_speed";
const LESSONS_KEY = "heirloom_climb_lessons";

function safeStorage(): Storage {
  if (storageCache) return storageCache;
  try {
    const probe = "heirloom-climb:probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    storageCache = window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    storageCache = {
      get length() {
        return memory.size;
      },
      clear: () => memory.clear(),
      key: (i: number) => [...memory.keys()][i] ?? null,
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k)
    };
  }
  return storageCache;
}

type Screen = "title" | "heir" | "door" | "fight" | "forge" | "grave";

/** Seconds the window holds after a pane is set, so the player sees it land. */
/** The inlay: long enough to be a moment, never long enough to wait on. Runs at most 1.5× however fast the fights go. */
const FORGE_HOLD = 1.5;
const FOCUSABLE = ".btn:not(:disabled), .card[data-action], button.pane";

export class GameController {
  private house: House;
  private rng: SeededRng;
  private screen: Screen = "title";
  private paused = false;
  private confirm: "reset" | "abandon" | null = null;
  private legend: string | null = null;
  private logOpen = false;
  private galleryOpen = false;
  /** Titles already announced, so each etching is told once; and the ones on screen now. */
  private knownTitles = new Set<string>();
  private toasts: { text: string; left: number }[] = [];
  private codeOpen = false;
  private codeNote = "";

  private battle: Battle | null = null;
  /** The house as it stood when the fight began, so leaving mid-fight replays it. */
  private snapshot: string | null = null;
  private heirs: Heir[] = [];
  private grave: GraveView | null = null;

  private selected?: number;
  private mode?: ForgeMode;
  private fresh?: number;
  private forgeHold = 0;
  private note = "";
  /** The first-time lesson on screen, and the moment it belongs to, so it stays put while the player reads. */
  private lesson?: Lesson;
  private lessonAt = "";
  private lessons = true;
  /** What each pane did in the fight under way, or the last one. */
  private tally: FightTally | undefined;

  private readonly firing = new Map<PaneId, { bite: boolean; left: number }>();
  private banner = "";
  private bannerTimer = 0;
  private endDelay = 0;
  /** Blows the sim has dealt whose swings are still in the air, oldest first. */
  private inFlight: { left: number; events: CombatEvent[] }[] = [];
  private accumulator = 0;

  private speed: 1 | 2 | 3 = 1;
  private quality: "low" | "med" | "high" = "high";
  private reducedMotion = false;

  private rafId = 0;
  private lastFrame = performance.now();
  private hudTimer = 0;
  private renderedKey = "";

  private usingPad = false;
  private padHeld = new Set<number>();
  private padRepeat = 0;

  private constructor(
    private readonly uiRoot: HTMLElement,
    private readonly overheadRoot: HTMLElement,
    readonly stage: StageHost,
    readonly audio: SemanticAudio,
    readonly shell: SLUWebShell<any>,
    readonly floats: FloatingTextLayer,
    house: House
  ) {
    this.house = house;
    this.rng = new SeededRng(house.seed);
    // Reduced motion is remembered; with nothing saved, the system's own setting decides.
    const saved = safeStorage().getItem(MOTION_KEY);
    this.setReducedMotion(saved ? saved === "reduced" : Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
    // Fight speed is remembered. With nothing saved a fight runs at double speed, which is how it is played.
    const savedSpeed = Number(safeStorage().getItem(SPEED_KEY));
    this.speed = savedSpeed === 1 || savedSpeed === 2 || savedSpeed === 3 ? savedSpeed : 2;
    this.lessons = safeStorage().getItem(LESSONS_KEY) !== "off";
    this.stage.setSpeed(this.speed);
    this.knownTitles = new Set(titleKeys(house));
    this.bindEvents();
    this.showTitle();
    this.startLoop();
  }

  static async boot(
    canvases: Record<StyleId, HTMLCanvasElement>,
    overheadRoot: HTMLElement,
    floatingRoot: HTMLElement,
    uiRoot: HTMLElement
  ): Promise<GameController> {
    installMobileViewportPolicy({});
    const storage = new BrowserStorage("heirloom-climb", safeStorage());
    const settings = SettingsStore.core(storage);
    await settings.load();

    const audio = new SemanticAudio();
    bindAudioSettings(settings, new AudioMixer(audio));
    const audioLifecycle = new AudioLifecycleCoordinator(audio);
    audioLifecycle.installVisibility();

    const stage = new StageHost(canvases, (eventId) => audio.playSfx(eventId));
    const adapter = new ThreeAdapter({
      onResize: (w, h, dpr) => stage.resize(w, h, dpr ?? 1),
      onSuspend: () => audioLifecycle.setGamePaused(true),
      onResume: () => audioLifecycle.setGamePaused(false),
      onDispose: () => stage.dispose()
    });

    const shell = new SLUWebShell({
      build: { gameId: "heirloom-climb", gameName: "Heirloom Climb", version: "1.0.0-rc.1" },
      renderer: adapter,
      settings
    });
    createRPGAssembly({ shell }).install();
    createStrategyAssembly({ shell }).install();
    await shell.boot();

    new BrowserPlatform().onResize((w, h, dpr) => stage.resize(w, h, dpr ?? 1));
    new BrowserInputFamilyDetector({ onChange: (family) => shell.production.glyphs.setFamily(family) }).attach();

    const { house } = deserializeHouse(safeStorage().getItem(SAVE_KEY));
    return new GameController(uiRoot, overheadRoot, stage, audio, shell, new FloatingTextLayer(floatingRoot), house);
  }

  private persist(): void {
    this.house.seed = this.rng.currentSeed;
    try {
      safeStorage().setItem(SAVE_KEY, serializeHouse(this.house));
    } catch {
      /* quota errors in restricted contexts */
    }
  }

  /* ── screens ─────────────────────────────────────────────────────────── */

  private hasProgress(): boolean {
    const h = this.house;
    return Boolean(h.run) || h.generation > 1 || h.age > 1 || h.heirloom.panes.length > 0;
  }

  private aura(): string | undefined {
    const kinds = this.house.heirloom.panes.map((p) => PANES[p.id].kind);
    return kinds.includes("cursed") ? "#c678ff" : kinds.includes("earned") ? "#f5d061" : undefined;
  }

  private go(screen: Screen): void {
    this.screen = screen;
    this.paused = false;
    this.confirm = null;
    this.legend = null;
    this.selected = undefined;
    this.mode = undefined;
    this.fresh = undefined;
    this.forgeHold = 0;
    if (screen !== "fight") {
      this.battle = null;
      this.snapshot = null;
      this.firing.clear();
      this.banner = "";
      this.bannerTimer = 0;
      this.floats.clear();
    }
    if (screen !== "door") this.note = "";
    // A fallen heir dims the hall; a won climb does not.
    document.documentElement.toggleAttribute("data-mourning", screen === "grave" && !this.grave?.bearer.won);
    this.audio.playMusic(this.musicSlot());
  }

  private musicSlot(): string {
    if (this.screen === "grave" && this.grave?.bearer.won) return "ending";
    const run = this.house.run;
    if (this.screen === "fight" && this.battle?.door.role === "boss") return "boss_battle";
    if (run && this.screen !== "title") return biomeForFloor(run.floor, this.house.age) === "crypt" ? "crypt_battle" : "catacomb_battle";
    return "title_hall";
  }

  private showHero(classId = this.house.run?.heir.classId ?? this.house.fallen.at(-1)?.classId ?? "oathknight"): void {
    this.stage.setShowcaseActor(CLASSES[classId].spriteKey, this.aura());
  }

  private showTitle(): void {
    this.go("title");
    this.stage.setBiome("crypt");
    this.showHero();
    this.render();
  }

  private showHeirs(): void {
    // Seeded by the generation, so leaving and returning cannot reroll who is offered.
    this.heirs = heirCandidates(this.house, new SeededRng(this.house.seed + this.house.generation));
    this.go("heir");
    this.stage.setBiome("crypt");
    this.showHero(this.heirs[0]!.classId);
    this.render();
  }

  private showDoors(note = ""): void {
    this.note = note;
    this.go("door");
    this.stage.setBiome(biomeForFloor(this.house.run!.floor, this.house.age));
    this.showHero();
    this.render();
  }

  private showForge(): void {
    this.go("forge");
    this.stage.setBiome(biomeForFloor(this.house.run!.floor, this.house.age));
    this.showHero();
    this.render();
  }

  /** Picks up exactly where the save left off. */
  private resume(): void {
    const run = this.house.run;
    if (!run) this.showHeirs();
    else if (run.offers.length) this.showForge();
    else if (run.entered !== undefined && run.doors[run.entered]) this.enterDoor(run.entered);
    else this.showDoors();
  }

  private pickHeir(index: number): void {
    const heir = this.heirs[index];
    if (!heir || this.screen !== "heir") return;
    const run = startRun(this.house, heir, this.rng);
    this.tally = undefined;
    this.persist();
    this.audio.playSfx("ui.confirm");
    if (run.offers.length) this.showForge();
    else this.showDoors();
  }

  private enterDoor(index: number): void {
    const run = this.house.run;
    const door = run?.doors[index];
    if (!run || !door) return;
    // A room without a fight goes straight to its question.
    if (door.event) {
      if (!enterRoom(this.house, run, index)) return;
      this.persist();
      this.audio.playSfx("ui.confirm");
      this.showForge();
      return;
    }
    run.entered = index;
    // Saved before the first blow: reloading replays this fight rather than rerolling it.
    this.persist();
    this.snapshot = serializeHouse(this.house);
    const { battle, events } = createBattle(this.house, run, door, this.rng);
    this.tally = emptyTally(this.house.heirloom.panes.map((p) => p.id));
    this.go("fight");
    this.battle = battle;
    this.accumulator = 0;
    this.endDelay = 0;
    this.inFlight = [];
    this.audio.playSfx("ui.confirm");
    this.audio.playMusic(this.musicSlot());
    this.stage.setBiome(biomeForFloor(run.floor, this.house.age));
    this.stage.syncBattleActors(battle.hero, battle.enemies, this.aura());
    this.handleEvents(events);
    this.render();
  }

  private finishFight(): void {
    const battle = this.battle;
    const run = this.house.run;
    if (!battle || !run) return;
    if (!battle.won) {
      this.fall(killerOf(battle.door, battle));
      return;
    }
    winFight(this.house, run, battle, this.rng);
    if (run.offers.length) {
      this.persist();
      this.showForge();
    } else {
      this.climb(battle.door.reward === "rest" ? "Rested" : "");
    }
  }

  /** Nothing left to choose on this floor: go up, or finish. */
  private climb(note = ""): void {
    const run = this.house.run!;
    if (advance(this.house, run, this.rng)) {
      const whole = breakCurse(this.house, run);
      this.persist();
      this.showGrave({ bearer: this.house.fallen.at(-1)!, ...whole });
      this.audio.playSfx("curse.broken");
      return;
    }
    this.persist();
    // A pane the pilgrim brought home to a full window is offered before the doors.
    if (run.offers.length) this.showForge();
    else this.showDoors(note);
  }

  private fall(killer: ReturnType<typeof killerOf>): void {
    const run = this.house.run!;
    const { theft, also, lost } = die(this.house, run, killer);
    this.persist();
    this.audio.playSfx("combat.hero_death");
    this.showGrave({ bearer: this.house.fallen.at(-1)!, theft, also, lost });
  }

  private showGrave(grave: GraveView): void {
    this.grave = grave;
    this.go("grave");
    this.stage.setBiome("crypt");
    if (grave.bearer.won) this.showHero(grave.bearer.classId);
    else this.stage.setShowcaseActor(CLASSES[grave.bearer.classId].spriteKey, this.aura(), true);
    this.render();
  }

  /** The door whose foes would claim a pane if the heir were given up now. */
  private abandonDoor() {
    const run = this.house.run;
    if (!run) return undefined;
    return run.entered !== undefined ? run.doors[run.entered] : run.doors.find((d) => !d.event);
  }

  private abandon(): void {
    const door = this.abandonDoor();
    if (door) this.fall(killerOf(door, this.battle ?? undefined));
  }

  private toTitle(): void {
    // A fight left half done is replayed, not half remembered.
    if (this.screen === "fight" && this.snapshot) {
      this.house = deserializeHouse(this.snapshot).house;
      this.rng = new SeededRng(this.house.seed);
    }
    this.audio.playSfx("ui.back");
    this.showTitle();
  }

  private resetHouse(): void {
    this.house = createHouse(Date.now() >>> 0);
    this.knownTitles = new Set();
    this.rng = new SeededRng(this.house.seed);
    this.persist();
    this.audio.playSfx("ui.confirm");
    this.showHeirs();
  }

  /* ── the window ──────────────────────────────────────────────────────── */

  private pressPane(slot: number): void {
    if (this.forgeHold > 0) return;
    if (this.mode) {
      const pane = this.house.heirloom.panes[slot];
      const allowed = pane && (this.mode.kind === "break" || PANES[pane.id].kind === "cursed");
      if (!allowed) return;
      this.mode = { ...this.mode, slot };
    } else {
      this.selected = this.selected === slot ? undefined : slot;
    }
    this.audio.playSfx("ui.cursor");
    this.render();
  }

  private take(index: number): void {
    const run = this.house.run;
    const offer = run?.offers[0];
    if (run && offer?.kind === "event" && this.screen === "forge" && this.forgeHold <= 0) {
      const option = offer.options[index];
      if (!option || !choose(this.house, run, { take: index })) return;
      // A pane made deeper gets the forge strike; lending or resting simply moves on.
      if (option.act === "deepen") this.strike(slotOf(this.house.heirloom, option.pane!));
      else {
        this.audio.playSfx("heirloom.choose");
        this.afterChoice();
      }
      return;
    }
    const pane = offer?.panes[index];
    if (!run || !pane || this.screen !== "forge" || this.forgeHold > 0) return;
    const where = placement(this.house.heirloom, pane);
    if (where === "full") return;
    if (where === "break") {
      this.mode = { kind: "break", take: index };
      this.selected = undefined;
      this.audio.playSfx("ui.confirm");
      this.render();
      return;
    }
    if (choose(this.house, run, { take: index })) this.strike(slotOf(this.house.heirloom, pane.id));
  }

  private confirmMode(): void {
    const run = this.house.run;
    const mode = this.mode;
    if (!run || mode?.slot === undefined) return;
    if (mode.kind === "break") {
      if (choose(this.house, run, { take: mode.take, breakSlot: mode.slot })) this.strike(mode.slot);
    } else if (choose(this.house, run, { cleanse: mode.slot })) {
      this.audio.playSfx("heirloom.choose");
      this.afterChoice();
    }
  }

  /** The forge strike. The save is written once the hold ends, so the choice and the climb land together. */
  private strike(slot: number): void {
    this.mode = undefined;
    this.selected = undefined;
    this.fresh = slot;
    this.forgeHold = FORGE_HOLD;
    this.stage.current.playForge();
    this.audio.playSfx("heirloom.title");
    this.render();
  }

  private afterChoice(): void {
    this.fresh = undefined;
    this.forgeHold = 0;
    this.mode = undefined;
    this.selected = undefined;
    if (this.house.run!.offers.length) {
      this.persist();
      this.renderedKey = "";
      this.render();
    } else {
      this.climb();
    }
  }

  /* ── input ───────────────────────────────────────────────────────────── */

  private bindEvents(): void {
    const unlockOnce = () => {
      this.audio.unlock();
      this.audio.playMusic(this.musicSlot());
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });
    window.addEventListener("pointerdown", () => (this.usingPad = false));

    this.uiRoot.addEventListener("click", (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>("[data-action]");
      if (!target) return;
      this.audio.unlock();
      this.act(target.dataset.action!, target);
    });

    const preview = (ev: Event) => {
      const card = (ev.target as HTMLElement | null)?.closest<HTMLElement>(".card--heir");
      const heir = card ? this.heirs[Number(card.dataset.index)] : undefined;
      if (heir && this.screen === "heir") this.showHero(heir.classId);
    };
    this.uiRoot.addEventListener("focusin", preview);
    this.uiRoot.addEventListener("mouseover", (ev) => {
      preview(ev);
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>(FOCUSABLE);
      const from = (ev.relatedTarget as HTMLElement | null)?.closest?.(FOCUSABLE);
      if (target && target !== from) this.audio.playSfx("ui.cursor", { volume: 0.45 });
    });

    window.addEventListener("keydown", (ev) => this.handleKey(ev));
  }

  private back(): void {
    if (this.galleryOpen) this.galleryOpen = false;
    else if (this.codeOpen) this.codeOpen = false;
    else if (this.logOpen) this.logOpen = false;
    else if (this.confirm) this.confirm = null;
    else if (this.legend) this.legend = null;
    else if (this.paused) this.paused = false;
    else if (this.mode) this.mode = undefined;
    else if (this.selected !== undefined) this.selected = undefined;
    else if (this.screen === "heir") return this.toTitle();
    else if (this.screen === "grave") return this.showHeirs();
    else if (this.screen !== "title") this.paused = true;
    else return;
    this.audio.playSfx("ui.back");
    this.render();
  }

  private handleKey(ev: KeyboardEvent): void {
    // A focused button handles its own Enter and Space.
    if ((ev.key === " " || ev.key === "Enter") && ev.target instanceof HTMLButtonElement) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      if (this.forgeHold <= 0) this.back();
      return;
    }
    if (this.paused || this.confirm || this.legend || this.logOpen || this.codeOpen || this.galleryOpen || this.forgeHold > 0) return;

    if ((ev.key === " " || ev.key === "Enter") && (this.screen === "title" || this.screen === "grave")) {
      ev.preventDefault();
      this.uiRoot.querySelector<HTMLElement>("[data-default]")?.click();
      return;
    }
    if (this.screen === "fight" && ev.key.toLowerCase() === "v") {
      this.act("cycle-speed");
      return;
    }
    const index = Number(ev.key) - 1;
    if (!Number.isInteger(index) || index < 0) return;
    if (this.screen === "heir") this.pickHeir(index);
    else if (this.screen === "door" && this.house.run?.doors[index]) this.enterDoor(index);
    else if (this.screen === "forge") {
      // While choosing a pane, the number is its place in the window.
      if (this.mode) this.pressPane(this.house.heirloom.panes.findIndex((p) => p.slot === index));
      else this.take(index);
    }
  }

  private act(action: string, el?: HTMLElement): void {
    const index = Number(el?.dataset.index ?? 0);
    switch (action) {
      case "begin":
        this.audio.playSfx("ui.confirm");
        return this.resume();
      case "heir":
        return this.pickHeir(index);
      case "start":
        if (this.screen === "heir") {
          this.house.fromFloorOne = el?.dataset.from === "one";
          this.persist();
        }
        break;
      case "door":
        if (this.screen === "door") this.enterDoor(index);
        return;
      case "stake": {
        const run = this.house.run;
        if (this.screen === "door" && run && stakePane(this.house, run, el?.dataset.pane as PaneId)) this.persist();
        break;
      }
      case "take":
        return this.take(index);
      case "pane":
        return this.pressPane(Number(el?.dataset.slot ?? 0));
      case "confirm-mode":
        return this.confirmMode();
      case "next-heir":
        this.audio.playSfx("ui.confirm");
        return this.showHeirs();
      case "swear":
        if ((this.screen === "grave" || this.screen === "heir") && swearVow(this.house)) {
          this.persist();
          this.audio.playSfx("curse.broken");
          this.showHeirs();
          this.showBanner(vowName(vowOf(this.house)), 2.2);
        }
        return;
      case "skip": {
        const run = this.house.run;
        if (run && choose(this.house, run, { skip: true })) this.afterChoice();
        return;
      }
      case "start-cleanse":
        this.mode = { kind: "cleanse" };
        this.selected = undefined;
        break;
      case "cancel-mode":
        this.mode = undefined;
        break;
      case "open-pause":
        this.paused = true;
        break;
      case "resume":
        this.paused = false;
        break;
      case "ask-reset":
        this.confirm = "reset";
        break;
      case "ask-abandon":
        this.confirm = "abandon";
        break;
      case "cancel-confirm":
        this.confirm = null;
        break;
      case "do-reset":
        return this.resetHouse();
      case "do-abandon":
        return this.abandon();
      case "to-title":
        return this.toTitle();
      case "legend":
        // The card opens over the gallery's place; closing it returns to the screen.
        this.galleryOpen = false;
        this.legend = renderLegendCardCanvas(this.house).toDataURL("image/png");
        break;
      case "close-legend":
        this.legend = null;
        break;
      case "open-log":
        this.logOpen = true;
        break;
      case "open-gallery":
        this.galleryOpen = true;
        this.paused = false;
        break;
      case "close-gallery":
        this.galleryOpen = false;
        break;
      case "close-log":
        this.logOpen = false;
        break;
      case "open-code":
        this.codeOpen = true;
        this.codeNote = "";
        break;
      case "close-code":
        this.codeOpen = false;
        break;
      case "copy-code": {
        const area = this.uiRoot.querySelector<HTMLTextAreaElement>("#save-code");
        const text = encodeSave(this.house);
        if (area) area.value = text;
        const select = () => {
          area?.focus();
          area?.select();
          try {
            document.execCommand("copy");
          } catch {
            /* the text is selected for a manual copy */
          }
        };
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(select);
        else select();
        return;
      }
      case "load-code": {
        const area = this.uiRoot.querySelector<HTMLTextAreaElement>("#save-code");
        const loaded = decodeSave(area?.value ?? "");
        if (!loaded) {
          this.codeNote = "Not a save code.";
          break;
        }
        // Keep what was here, in case the pasted house was the wrong one.
        try {
          safeStorage().setItem(`${SAVE_KEY}_backup`, serializeHouse(this.house));
        } catch {
          /* restricted storage */
        }
        this.house = loaded;
        this.knownTitles = new Set(titleKeys(loaded));
        this.rng = new SeededRng(this.house.seed);
        this.persist();
        this.codeOpen = false;
        this.paused = false;
        this.audio.playSfx("ui.confirm");
        return this.showTitle();
      }
      case "copy-log": {
        // The clipboard API can be blocked in an embedded frame; the selected text is the fallback.
        const area = this.uiRoot.querySelector<HTMLTextAreaElement>("textarea.log");
        const text = runLogText(this.house);
        const select = () => {
          area?.focus();
          area?.select();
          try {
            document.execCommand("copy");
          } catch {
            /* the text is selected for a manual copy */
          }
        };
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(select);
        else select();
        return;
      }
      case "cycle-speed":
        this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
        this.stage.setSpeed(this.speed);
        safeStorage().setItem(SPEED_KEY, String(this.speed));
        break;
      case "vol-music-down":
      case "vol-music-up":
      case "vol-sfx-down":
      case "vol-sfx-up": {
        const bus = action.includes("music") ? "music" : "sfx";
        const step = action.endsWith("up") ? 0.1 : -0.1;
        this.audio.setBusVolume(bus, Math.max(0, Math.min(1, this.audio.getBusVolume(bus) + step)));
        break;
      }
      case "cycle-quality": {
        const order = ["high", "med", "low"] as const;
        this.quality = order[(order.indexOf(this.quality) + 1) % order.length]!;
        this.stage.setQuality(this.quality);
        break;
      }
      case "toggle-lessons":
        this.lessons = !this.lessons;
        safeStorage().setItem(LESSONS_KEY, this.lessons ? "on" : "off");
        if (!this.lessons) this.lesson = undefined;
        break;
      case "toggle-reduced-motion":
        this.setReducedMotion(!this.reducedMotion);
        safeStorage().setItem(MOTION_KEY, this.reducedMotion ? "reduced" : "full");
        break;
      default:
        return;
    }
    this.audio.playSfx("ui.cursor");
    this.render();
  }

  /** Off: no shake, no hit-stop, no pane-fire motion, softer flashes. */
  private setReducedMotion(on: boolean): void {
    this.reducedMotion = on;
    this.stage.setAccessibility({ reducedMotion: on, flashes: on ? 0.25 : 1 });
  }

  private focusables(): HTMLElement[] {
    // An open dialog owns the focus; nothing behind it can be picked.
    const scope = this.uiRoot.querySelector(".modal") ?? this.uiRoot;
    return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE));
  }

  private focus(el: HTMLElement | undefined | null): void {
    el?.focus({ focusVisible: true } as FocusOptions);
  }

  private defaultFocus(): HTMLElement | undefined {
    const all = this.focusables();
    return all.find((el) => el.hasAttribute("data-default")) ?? all[0];
  }

  private pollGamepad(dt: number): void {
    this.padRepeat = Math.max(0, this.padRepeat - dt);
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p?.connected);
    if (!pad) return;
    const down = (i: number) => Boolean(pad.buttons[i]?.pressed);
    /** True only on the frame a button goes down, so one press never acts twice. */
    const pressed = (i: number) => {
      if (!down(i)) {
        this.padHeld.delete(i);
        return false;
      }
      if (this.padHeld.has(i)) return false;
      this.padHeld.add(i);
      return true;
    };
    const x = pad.axes[0] ?? 0;
    const y = pad.axes[1] ?? 0;
    const step = down(15) || down(13) || x > 0.55 || y > 0.55 ? 1 : down(14) || down(12) || x < -0.55 || y < -0.55 ? -1 : 0;
    const a = pressed(0);
    const b = pressed(1);
    const start = pressed(9);
    if (!a && !b && !start && !step) {
      this.padRepeat = 0;
      return;
    }
    this.usingPad = true;
    this.audio.unlock();

    const all = this.focusables();
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (step && this.padRepeat <= 0 && all.length) {
      this.focus(at < 0 ? this.defaultFocus() : all[(at + step + all.length) % all.length]);
      this.audio.playSfx("ui.cursor", { volume: 0.45 });
      this.padRepeat = 0.22;
    } else if (a) {
      // With nothing highlighted, the first press only shows where you are.
      if (at < 0) this.focus(this.defaultFocus());
      else all[at]!.click();
    } else if (b && this.forgeHold <= 0) {
      this.back();
    } else if (start && this.forgeHold <= 0 && this.screen !== "title") {
      this.paused = !this.paused;
      this.render();
    }
  }

  /* ── the fight ───────────────────────────────────────────────────────── */

  private showBanner(text: string, seconds = 1.6): void {
    this.banner = text;
    this.bannerTimer = seconds;
  }

  private float(unitId: string, text: string, options: Parameters<FloatingTextLayer["spawn"]>[3], lift = 0): void {
    const at = this.stage.current.projectUnitHeadToScreen(unitId);
    if (at) this.floats.spawn(at.x, at.y - lift, text, options);
  }

  /**
   * The sim deals a blow at once; the figures need a beat to swing it. Start the swing now and let
   * everything the blow causes (numbers, sounds, panes, deaths) land on the contact frame.
   */
  private swing(events: CombatEvent[]): void {
    const blow = events.find((ev) => ev.type === "attack" || ev.type === "block" || ev.type === "boss.special");
    if (blow && "attackerId" in blow && "targetId" in blow) {
      this.stage.current.beginAttack(blow.attackerId, blow.targetId, blow.type === "boss.special");
      this.inFlight.push({ left: CONTACT, events });
    } else if (this.inFlight.length) {
      // keep order behind a blow still in the air
      this.inFlight.push({ left: this.inFlight[this.inFlight.length - 1]!.left, events });
    } else {
      this.handleEvents(events);
    }
  }

  private handleEvents(events: CombatEvent[]): void {
    const stage = this.stage.current;
    let hitPlayed = false;
    // Panes that fire on the same blow stack upward instead of on top of each other.
    let marks = 0;
    /** The foe in this blow, struck or striking: where a pane's effect lands. */
    let foeInBlow: string | undefined;
    for (const ev of events) {
      if (ev.type === "attack" || ev.type === "block" || ev.type === "boss.special") foeInBlow = ev.attackerId === "hero" ? ev.targetId : ev.attackerId;
      switch (ev.type) {
        case "battle.start":
          if (ev.banner) this.showBanner(ev.banner, 2);
          break;
        case "attack":
          stage.playAttackVisual(ev.attackerId, ev.targetId, ev.crit, ev.crit);
          // One sound for a blow, however many panes echo it.
          if (!hitPlayed) this.audio.playSfx(ev.crit ? "combat.crit" : "combat.hit", { pitch: ev.attackerId === "hero" ? 1.05 : 0.85 });
          hitPlayed = true;
          this.float(ev.targetId, ev.crit ? `${ev.damage}!` : `${ev.damage}`, {
            color: ev.crit ? "#ffe36e" : ev.targetId === "hero" ? "#ff5c72" : "#ffffff",
            crit: ev.crit
          });
          break;
        case "block":
          stage.playAttackVisual(ev.attackerId, ev.targetId, false, false);
          this.audio.playSfx("combat.counter");
          this.float(ev.targetId, ev.parry ? "Parried" : "Blocked", { color: "#6cb6ff", label: true });
          break;
        case "heal":
          stage.playHeal(ev.targetId);
          if (ev.targetId !== "hero") this.audio.playSfx("combat.heal", { volume: 0.65 });
          this.float(ev.targetId, `+${ev.amount}`, { color: "#63f2a5" });
          break;
        case "dot":
          this.float(ev.targetId, `${ev.damage}`, { color: ev.kind === "burn" ? "#ff9f5a" : "#c678ff" });
          break;
        case "pane": {
          this.firing.delete(ev.pane);
          this.firing.set(ev.pane, { bite: Boolean(ev.bite), left: 0.7 });
          const run = this.house.run;
          if (run) {
            const tally = ev.bite ? (run.bitten ??= {}) : (run.fired ??= {});
            tally[ev.pane] = (tally[ev.pane] ?? 0) + 1;
          }
          const lived = !ev.bite ? paneOf(this.house.heirloom, ev.pane) : undefined;
          if (lived) noteFire(lived);
          if (this.tally) {
            const book = ev.fear ? this.tally.feared : ev.bite ? this.tally.bit : this.tally.fired;
            book[ev.pane] = (book[ev.pane] ?? 0) + 1;
          }
          // Each pane fires its own way: mark, motion, kick and voice, so a silent fight still says which one acted.
          const fx = PANE_FX[ev.pane];
          this.audio.playSfx(`${ev.bite ? "pane.bite" : "pane.fire"}.${ev.pane}`, { volume: 0.7 });
          if (!this.reducedMotion) stage.paneImpact(fx.trauma, fx.hitstopMs);
          const foe = foeInBlow ?? this.battle?.enemies.find((e) => e.alive)?.id;
          const others = (this.battle?.enemies ?? []).filter((e) => e.alive && e.id !== foe).map((e) => e.id);
          stage.playPane(ev.pane, Boolean(ev.bite), foe ?? null, others);
          this.float(fx.at === "foe" && foe && !ev.bite ? foe : "hero", PANES[ev.pane].name, {
            color: ev.bite ? "#ff425e" : fx.color,
            label: true,
            life: 0.9,
            mark: { svg: iconSvg(ev.pane), motion: ev.bite ? "fx-bite" : fx.motion }
          }, 110 + 72 * marks++);
          break;
        }
        case "boss.windup":
          if (this.tally) this.tally.special = ev.name;
          stage.setBossTelegraph(ev.attackerId);
          this.audio.playSfx("combat.boss_windup");
          this.showBanner(ev.name, 1);
          break;
        case "boss.special":
          stage.playAttackVisual(ev.attackerId, ev.targetId, true, true);
          this.audio.playSfx("combat.boss_special");
          if (ev.damage > 0) this.float(ev.targetId, `${ev.damage}!`, { color: "#ff425e", crit: true });
          break;
        case "unit.died":
          stage.playDeathVisual(ev.unitId, ev.isBoss);
          if (ev.unitId !== "hero") this.audio.playSfx("combat.death");
          break;
        case "battle.won":
          stage.playVictoryCelebration();
          this.audio.playSfx("heirloom.title");
          this.showBanner(this.battle?.door.role === "boss" ? "Boss slain" : "Floor cleared", 1.2);
          // long enough in real time to see the last foe go down, at any fight speed
          this.endDelay = Math.max(1.1, 0.8 * this.speed);
          break;
        case "battle.lost":
          this.showBanner(`${this.house.run?.heir.name ?? "The heir"} has fallen`, 1.4);
          // the heir's fall plays out in full at any fight speed
          this.endDelay = Math.max(1.25, 1.5 * this.speed);
          break;
      }
    }
  }

  private startLoop(): void {
    const frame = (now: number) => {
      this.rafId = requestAnimationFrame(frame);
      // Wall time for holds, so a slow device does not stretch them; clamped time for animation.
      const wallDt = Math.max(0, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      const realDt = Math.min(0.05, wallDt);

      this.pollGamepad(realDt);
      const { simDt, presentationDt } = this.stage.current.stepAndRender(realDt);
      if (this.forgeHold > 0 && !this.paused) {
        this.forgeHold -= wallDt * Math.min(this.speed, 1.5);
        if (this.forgeHold <= 0) this.afterChoice();
      }
      if (this.toasts.length) {
        for (const t of this.toasts) t.left -= wallDt;
        const before = this.toasts.length;
        this.toasts = this.toasts.filter((t) => t.left > 0);
        if (this.toasts.length !== before) this.render();
      }
      if (!this.paused) {
        this.floats.update(presentationDt);
        if (this.screen === "fight") this.stepFight(simDt, presentationDt);
      }
      this.syncOverheadBars();
    };
    this.rafId = requestAnimationFrame(frame);
  }

  private stepFight(simDt: number, dt: number): void {
    const battle = this.battle;
    const run = this.house.run;
    if (!battle || !run) return;

    for (const [id, f] of this.firing) {
      f.left -= dt;
      if (f.left <= 0) this.firing.delete(id);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = "";
    }

    if (!battle.finished) {
      this.accumulator += simDt * this.speed;
      while (this.accumulator >= STEP && !battle.finished) {
        this.accumulator -= STEP;
        const events = stepBattle(battle, this.house, run, this.rng);
        if (events.length) this.swing(events);
      }
    }
    for (const beat of this.inFlight) beat.left -= dt;
    while (this.inFlight.length && this.inFlight[0]!.left <= 0) this.handleEvents(this.inFlight.shift()!.events);
    if (battle.finished && !this.inFlight.length) {
      this.endDelay -= dt * this.speed;
      if (this.endDelay <= 0) {
        this.finishFight();
        return;
      }
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.06) {
      this.hudTimer = 0;
      this.render();
    }
  }

  private syncOverheadBars(): void {
    const battle = this.battle;
    if (this.screen !== "fight" || !battle || this.paused) {
      if (this.overheadRoot.childElementCount > 0) this.overheadRoot.innerHTML = "";
      return;
    }
    let html = "";
    const solo = battle.enemies.length === 1;
    for (const e of battle.enemies) {
      // The boss has its own bar at the top of the screen.
      if (!e.alive || e.isBoss) continue;
      const pos = this.stage.current.projectUnitHeadToScreen(e.id);
      if (!pos) continue;
      const share = Math.max(0, Math.min(100, (e.hp / Math.max(1, e.maxHp)) * 100));
      html += `<div class="overhead-bar" style="left:${pos.x.toFixed(1)}px;top:${(pos.y - 4).toFixed(1)}px">
        <div>${solo || e.isThief ? e.name : ""}</div>
        <div class="bar"><i style="width:${share.toFixed(1)}%"></i></div>
      </div>`;
    }
    morph(this.overheadRoot, html);
  }

  /* ── drawing the interface ───────────────────────────────────────────── */

  private screenHtml(): string {
    const house = this.house;
    const run = house.run;
    switch (this.screen) {
      case "title":
        return titleScreen(this.hasProgress(), this.stage.style);
      case "heir":
        return heirScreen(house, this.heirs, this.stage.style, this.selected);
      case "door":
        return run ? doorScreen(house, run, this.stage.style, this.selected, this.note, this.readout()) : "";
      case "fight":
        return run && this.battle
          ? fightHud(house, run, {
              battle: this.battle,
              speed: this.speed,
              style: this.stage.style,
              banner: this.banner,
              firing: new Map([...this.firing].filter(([id]) => paneOf(house.heirloom, id)).map(([id, f]) => [id, f.bite]))
            })
          : "";
      case "forge":
        return run ? forgeScreen(house, run, { mode: this.mode, selected: this.selected, fresh: this.fresh, below: this.readout() }) : "";
      case "grave":
        return this.grave ? graveScreen(house, { ...this.grave, selected: this.selected, below: this.readout(this.grave.bearer.won ? "Last fight" : "Final fight") }) : "";
    }
  }

  private confirmHtml(): string {
    if (this.confirm === "reset") return confirmModal("Start over?", "The window and its dead are lost.", "New house", "do-reset");
    const door = this.abandonDoor();
    if (this.confirm !== "abandon" || !door || !this.house.run) return "";
    const taker = killerOf(door, this.battle ?? undefined).name;
    const slot = stealable(this.house.heirloom);
    const cost = slot >= 0 ? `${taker} takes ${PANES[this.house.heirloom.panes[slot]!.id].name}.` : "Their line moves on.";
    return confirmModal(`Abandon ${this.house.run.heir.name}?`, cost, "Abandon", "do-abandon");
  }

  /** What the window did in the last fight, shown under it once the fight is over. */
  private readout(title = "Last fight"): string {
    return readoutHtml(this.house.heirloom, this.tally, title);
  }

  /** The first-time lesson for this moment. Chosen once per moment, so it never flickers as the screen redraws. */
  private currentLesson(): Lesson | undefined {
    if (!this.lessons) return undefined;
    const at = [this.screen, this.mode?.kind ?? "", this.house.run?.floor ?? "", this.house.run?.offers.length ?? ""].join(":");
    if (at !== this.lessonAt) {
      this.lessonAt = at;
      this.lesson = lessonFor(this.house, {
        screen: this.screen,
        mode: this.mode?.kind,
        theft: Boolean(this.grave?.theft),
        won: this.grave?.bearer.won
      });
      if (this.lesson) {
        teach(this.house, this.lesson.id);
        this.persist();
      }
    }
    return this.lesson;
  }

  /** Announces titles etched since the last look, one short line each, at the top of the screen. */
  private toastHtml(): string {
    for (const pane of this.house.heirloom.panes) {
      for (const title of pane.titles ?? []) {
        const key = `${pane.id}:${title}`;
        if (this.knownTitles.has(key)) continue;
        this.knownTitles.add(key);
        this.toasts.push({ text: `${PANES[pane.id].name} is etched: ${TITLES[title].name}`, left: 3.2 });
      }
    }
    if (!this.toasts.length) return "";
    return `<div class="toasts" aria-live="polite">${this.toasts.map((t) => `<p class="toast">${iconSvg("etch")}<span>${t.text}</span></p>`).join("")}</div>`;
  }

  private render(): void {
    const lesson = this.currentLesson();
    let body = this.screenHtml();
    // The lesson sits under the screen's heading; the fight has no heading, so it sits under the boss bar.
    // On the heir screen the five heirs fill the column, so it sits under the window it is about.
    if (lesson) {
      if (this.screen === "fight") body = body.replace('<div class="banner">', `${lessonHtml(lesson, "lesson--hud")}<div class="banner">`);
      else if (this.screen === "heir") body = body.replace("</aside>", `${lessonHtml(lesson, "lesson--rail")}</aside>`);
      else body = body.replace("</header>", `</header>${lessonHtml(lesson)}`);
    }
    // The inlay: while a pane is being set, the rest of the screen falls quiet and the window says who set it.
    const inlaid = this.forgeHold > 0 && this.fresh !== undefined ? this.house.heirloom.panes[this.fresh] : undefined;
    if (inlaid) body = body.replace("</aside>", `<p class="inlay-caption">${provenance(inlaid)[0]}</p></aside>`);
    let html = `<div class="screen screen--${this.screen} ${inlaid ? "is-inlaying" : ""}" data-key="${this.screen}">${body}</div>`;
    if (this.paused && !this.confirm && !this.logOpen && !this.codeOpen) {
      html += pauseModal({
        inRun: this.screen === "door" || this.screen === "fight",
        onTitle: this.screen === "title",
        musicVol: this.audio.getBusVolume("music"),
        sfxVol: this.audio.getBusVolume("sfx"),
        quality: this.quality,
        reducedMotion: this.reducedMotion,
        lessons: this.lessons,
        style: this.stage.style
      });
    }
    html += this.confirmHtml();
    if (this.logOpen) html += logModal(runLogText(this.house));
    if (this.codeOpen) html += codeModal(encodeSave(this.house), this.codeNote);
    if (this.galleryOpen) html += galleryModal(this.house);
    html += this.toastHtml();
    if (this.legend) html += legendModal(this.legend, this.house.heirloom.name);

    // Same moment: patch in place so focus, scroll and half-finished clicks survive.
    const run = this.house.run;
    const key = [this.screen, this.paused, this.confirm, Boolean(this.legend), this.logOpen, this.codeOpen, this.galleryOpen, this.codeNote, this.mode?.kind, run?.floor, run?.offers.length].join(":");
    if (key === this.renderedKey) {
      morph(this.uiRoot, html);
    } else {
      this.uiRoot.innerHTML = html;
      this.renderedKey = key;
      if (this.usingPad) this.focus(this.defaultFocus());
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.stage.dispose();
  }
}
