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
import { downloadLegendCardPng } from "../art/LegendCardExport";
import { SemanticAudio } from "../audio/SemanticAudio";
import { HD2DStage } from "../hd2d";
import { createBattleSession, stepBattle, type BattleSession } from "../sim/combat";
import { CLASSES } from "../sim/data/classes";
import {
  applyLootChoice,
  buyRenownUnlock,
  commitSuccession,
  generateHeirCandidates,
  healBetweenFloors,
  startRun,
  type SuccessionResult
} from "../sim/dynasty";
import { getHeirloomDisplayName, heirloomPowerScore } from "../sim/heirloom";
import { MAX_FLOOR, generateNodeChoices, generateRouteRows } from "../sim/routes";
import { SeededRng } from "../sim/rng";
import { SAVE_STORAGE_KEY, createFreshDynasty, deserializeDynasty, serializeDynasty } from "../sim/save";
import type {
  ActiveRunState,
  CombatEvent,
  DynastySave,
  HeirCandidate,
  ItemSlot,
  LootOption,
  MarriageHouseId,
  RenownUnlockId,
  StanceId
} from "../sim/types";
import { FloatingTextLayer } from "../ui/FloatingText";
import {
  renderBattleHud,
  renderEndingScreen,
  renderFamilyTreeScreen,
  renderGravestoneScreen,
  renderHeirSelectScreen,
  renderMarriageScreen,
  renderNodeChoiceScreen,
  renderPauseModal,
  renderRenownShopScreen,
  renderRouteMapScreen,
  renderTipBanner,
  renderTitleScreen,
  renderVaneHallScreen
} from "../ui/RenderScreens";

type ScreenState =
  | "title"
  | "vane_hall"
  | "renown_shop"
  | "family_tree"
  | "marriage"
  | "heir_select"
  | "route_map"
  | "battle"
  | "node_choice"
  | "gravestone"
  | "ending";

const FIRST_RUN_TIPS: Record<string, string> = {
  vane_hall: "Select an heirloom from the Vault before each delve. Every kill and bearer permanently empowers it.",
  heir_select: "Classes transform how heirlooms fight — Reaver weaponizes Bloodthirst; Hexblade thrives on Curses.",
  route_map: "Pick a Stance and route ahead. Shrines can Purify curses; Cursed Altars can Awaken Tier III curses.",
  node_choice: "Run Charms (3 slots) combo with your permanent Heirloom for this delve only.",
  gravestone: "Choose which item carries House Vane's legacy forward. The other is lost to the crypt."
};

export class GameController {
  readonly stage: HD2DStage;
  readonly audio: SemanticAudio;
  readonly shell: SLUWebShell<any>;
  readonly floats: FloatingTextLayer;

  private save: DynastySave;
  private rng: SeededRng;
  private screen: ScreenState = "title";
  private paused = false;
  private confirmReset = false;

  private selectedVaultId: string;
  private marriageHouse?: MarriageHouseId;
  private heirCandidates: HeirCandidate[] = [];
  private rerollUsed = false;

  private run: ActiveRunState | null = null;
  private battle: BattleSession | null = null;
  private nodeChoiceTitle = "";
  private nodeOptions: LootOption[] = [];
  private battleEndDelay = 0;
  private battleBanner = "";
  private bannerTimer = 0;

  private gravestoneKiller = { name: "Crypt Foe", archetypeId: "skeleton", isBoss: false, isRival: false };
  private gravestoneChoice: ItemSlot | null = null;
  private lastSuccession: SuccessionResult | null = null;
  private endingVictorName = "";

  private speedMult: 1 | 2 | 3 = 1;
  private quality: "low" | "med" | "high" = "high";
  private reducedMotion = false;
  private activeTipKey: string | null = null;

  private rafId = 0;
  private lastFrameTime = performance.now();
  private hudThrottle = 0;
  private gamepadCooldown = 0;

  private constructor(
    private readonly uiRoot: HTMLElement,
    private readonly overheadRoot: HTMLElement,
    stage: HD2DStage,
    audio: SemanticAudio,
    shell: SLUWebShell<any>,
    floats: FloatingTextLayer,
    save: DynastySave
  ) {
    this.stage = stage;
    this.audio = audio;
    this.shell = shell;
    this.floats = floats;
    this.save = save;
    this.rng = new SeededRng(save.seed);
    this.selectedVaultId = save.vault[0]?.id ?? "";

    this.bindEvents();
    this.stage.setBiome("crypt");
    this.stage.setShowcaseActor("hero.oathknight", "#f5d061");
    this.render();
    this.startLoop();
  }

  static async boot(
    canvas: HTMLCanvasElement,
    overheadRoot: HTMLElement,
    floatingRoot: HTMLElement,
    uiRoot: HTMLElement
  ): Promise<GameController> {
    installMobileViewportPolicy({});
    const storage = new BrowserStorage("heirloom-climb");
    const settings = SettingsStore.core(storage);
    await settings.load();

    const audio = new SemanticAudio();
    const mixer = new AudioMixer(audio);
    bindAudioSettings(settings, mixer);
    const audioLifecycle = new AudioLifecycleCoordinator(audio);
    audioLifecycle.installVisibility();

    const stage = new HD2DStage({
      canvas,
      onAudio: (eventId) => audio.playSfx(eventId)
    });

    const adapter = new ThreeAdapter({
      onResize: (w, h, dpr) => stage.resize(w, h, dpr),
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

    const platform = new BrowserPlatform();
    platform.onResize((w, h, dpr) => stage.resize(w, h, dpr));

    const inputFamily = new BrowserInputFamilyDetector({
      onChange: (family) => shell.production.glyphs.setFamily(family)
    });
    inputFamily.attach();

    // Load persisted dynasty save
    const rawSave = window.localStorage.getItem(SAVE_STORAGE_KEY);
    const { save } = deserializeDynasty(rawSave);
    const floats = new FloatingTextLayer(floatingRoot);

    return new GameController(uiRoot, overheadRoot, stage, audio, shell, floats, save);
  }

  private persistSave(): void {
    this.save.seed = this.rng.currentSeed;
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, serializeDynasty(this.save));
    } catch {
      /* Ignore storage quota errors in restricted private contexts */
    }
  }

  private maybeShowTip(key: string): void {
    if (!FIRST_RUN_TIPS[key]) return;
    if (this.save.seenTips.includes(key)) return;
    this.activeTipKey = key;
  }

  private dismissTip(): void {
    if (this.activeTipKey && !this.save.seenTips.includes(this.activeTipKey)) {
      this.save.seenTips.push(this.activeTipKey);
      this.persistSave();
    }
    this.activeTipKey = null;
  }

  private bindEvents(): void {
    const unlockOnce = () => {
      this.audio.unlock();
      this.audio.playMusic(this.desiredMusicSlot());
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });

    this.uiRoot.addEventListener("click", (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>("[data-action]");
      if (!target || target.getAttribute("aria-disabled") === "true") return;
      this.audio.unlock();
      this.handleAction(target.dataset.action!, target);
    });

    this.uiRoot.addEventListener("mouseover", (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>(".ff-btn, .ff-card");
      if (target && target !== document.activeElement) {
        this.audio.playSfx("ui.cursor", { volume: 0.45 });
      }
    });

    window.addEventListener("keydown", (ev) => this.handleKeyDown(ev));
  }

  private desiredMusicSlot(): string {
    if (this.screen === "ending") return "ending";
    if (this.screen === "battle" && this.battle) {
      if (this.battle.isBoss) return "boss_battle";
      return this.battle.biome === "catacombs" ? "catacomb_battle" : "crypt_battle";
    }
    if (this.run && (this.screen === "route_map" || this.screen === "node_choice")) {
      return this.run.floor >= 11 ? "catacomb_battle" : "crypt_battle";
    }
    return "title_hall";
  }

  private handleKeyDown(ev: KeyboardEvent): void {
    if (ev.key === "Escape") {
      ev.preventDefault();
      if (this.paused) {
        this.paused = false;
        this.audio.playSfx("ui.back");
        this.render();
        return;
      }
      if (this.screen === "battle" || this.screen === "route_map" || this.screen === "node_choice") {
        this.paused = true;
        this.audio.playSfx("ui.back");
        this.render();
        return;
      }
      if (this.screen === "renown_shop" || this.screen === "family_tree" || this.screen === "marriage" || this.screen === "heir_select") {
        this.goToHall();
        return;
      }
      if (this.screen === "vane_hall") {
        this.screen = "title";
        this.audio.playSfx("ui.back");
        this.render();
        return;
      }
      return;
    }

    if (this.paused) return;

    const k = ev.key.toLowerCase();
    if (this.screen === "title") {
      if (this.confirmReset) {
        if (k === "y") this.resetDynasty();
        if (k === "n") {
          this.confirmReset = false;
          this.render();
        }
        return;
      }
      if (ev.key === " " || ev.key === "Enter") {
        ev.preventDefault();
        this.goToHall();
      } else if (k === "n" && (this.save.roster.length > 0 || this.save.generation > 1)) {
        this.confirmReset = true;
        this.render();
      }
      return;
    }

    if (this.screen === "vane_hall") {
      if (ev.key === " " || ev.key === "Enter") {
        ev.preventDefault();
        this.beginNextHeirFlow();
      } else if (k === "u") {
        this.screen = "renown_shop";
        this.audio.playSfx("ui.confirm");
        this.render();
      } else if (k === "t") {
        this.screen = "family_tree";
        this.audio.playSfx("ui.confirm");
        this.render();
      }
      return;
    }

    if (this.screen === "marriage" && ["1", "2", "3", "4"].includes(k)) {
      const houses: MarriageHouseId[] = ["ashgrove", "corvane", "whitlow", "mireborn"];
      const picked = houses[Number(k) - 1];
      if (picked) this.selectMarriage(picked);
      return;
    }

    if (this.screen === "heir_select") {
      if (k === "r" && this.canRerollHeirs()) {
        this.rerollHeirs();
        return;
      }
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < this.heirCandidates.length) {
        this.pickHeir(idx);
      }
      return;
    }

    if (this.screen === "route_map") {
      const idx = Number(k) - 1;
      const nodes = this.run?.routeMap[0]?.nodes ?? [];
      if (idx >= 0 && idx < nodes.length) {
        this.enterRouteNode(idx);
      }
      return;
    }

    if (this.screen === "battle" && k === "v") {
      this.cycleSpeed();
      return;
    }

    if (this.screen === "node_choice") {
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < this.nodeOptions.length) {
        this.pickLootOption(idx);
      }
      return;
    }

    if (this.screen === "gravestone") {
      if (k === "1") this.chooseGravestoneSlot("weapon");
      else if (k === "2") this.chooseGravestoneSlot("relic");
      else if ((ev.key === " " || ev.key === "Enter") && this.gravestoneChoice) {
        ev.preventDefault();
        this.finishGravestone();
      }
      return;
    }

    if (this.screen === "ending" && (ev.key === " " || ev.key === "Enter")) {
      ev.preventDefault();
      this.goToHall();
    }
  }

  private handleAction(action: string, el: HTMLElement): void {
    switch (action) {
      case "dismiss-tip":
        this.dismissTip();
        this.render();
        break;
      case "enter-hall":
        this.goToHall();
        break;
      case "request-reset":
        this.confirmReset = true;
        this.audio.playSfx("ui.confirm");
        this.render();
        break;
      case "confirm-reset-yes":
        this.resetDynasty();
        break;
      case "confirm-reset-no":
        this.confirmReset = false;
        this.audio.playSfx("ui.back");
        this.render();
        break;
      case "open-settings":
      case "open-pause":
        this.paused = true;
        this.audio.playSfx("ui.confirm");
        this.render();
        break;
      case "resume-game":
        this.paused = false;
        this.audio.playSfx("ui.confirm");
        this.render();
        break;
      case "return-title":
      case "back-title":
        this.paused = false;
        if (this.run && this.screen !== "title") {
          // Safe abandon on title return: auto-saves stronger heirloom
          const bestSlot: ItemSlot =
            heirloomPowerScore(this.run.weapon) >= heirloomPowerScore(this.run.relic) ? "weapon" : "relic";
          commitSuccession(this.save, this.run, bestSlot, { brokeCurse: false, fellTo: "Retreated" }, this.rng);
          this.persistSave();
          this.run = null;
          this.battle = null;
        }
        this.screen = "title";
        this.stage.setBiome("crypt");
        this.stage.setShowcaseActor("hero.oathknight", "#f5d061");
        this.audio.playMusic("title_hall");
        this.render();
        break;
      case "abandon-run":
        this.paused = false;
        if (this.run) {
          this.openGravestone({ name: "Abandoned Delve", archetypeId: "retreat", isBoss: false, isRival: false });
        }
        break;
      case "back-hall":
        this.goToHall();
        break;
      case "select-vault":
        if (el.dataset.id) {
          this.selectedVaultId = el.dataset.id;
          this.audio.playSfx("ui.cursor");
          this.render();
        }
        break;
      case "export-legend": {
        const item = this.save.vault.find((v) => v.id === el.dataset.id) ?? this.save.vault[0];
        if (item) {
          downloadLegendCardPng(item, this.save.dynastyAge);
          this.audio.playSfx("ui.confirm");
        }
        break;
      }
      case "export-gravestone-card": {
        if (this.run && this.gravestoneChoice) {
          const item = this.gravestoneChoice === "weapon" ? this.run.weapon : this.run.relic;
          downloadLegendCardPng(item, this.save.dynastyAge);
          this.audio.playSfx("ui.confirm");
        }
        break;
      }
      case "open-renown":
        this.screen = "renown_shop";
        this.audio.playSfx("ui.confirm");
        this.render();
        break;
      case "buy-unlock":
        if (el.dataset.id && buyRenownUnlock(this.save, el.dataset.id as RenownUnlockId)) {
          this.audio.playSfx("heirloom.title");
          this.persistSave();
          this.render();
        }
        break;
      case "open-tree":
        this.screen = "family_tree";
        this.audio.playSfx("ui.confirm");
        this.render();
        break;
      case "start-delve":
        this.beginNextHeirFlow();
        break;
      case "pick-marriage":
        if (el.dataset.id) this.selectMarriage(el.dataset.id as MarriageHouseId);
        break;
      case "reroll-heirs":
        this.rerollHeirs();
        break;
      case "pick-heir":
        this.pickHeir(Number(el.dataset.index ?? 0));
        break;
      case "pick-stance":
        if (this.run && el.dataset.id) {
          this.run.stance = el.dataset.id as StanceId;
          this.audio.playSfx("ui.cursor");
          this.render();
        }
        break;
      case "pick-route":
        this.enterRouteNode(Number(el.dataset.index ?? 0));
        break;
      case "cycle-speed":
        this.cycleSpeed();
        break;
      case "pick-loot":
        this.pickLootOption(Number(el.dataset.index ?? 0));
        break;
      case "choose-heirloom":
        if (el.dataset.slot === "weapon" || el.dataset.slot === "relic") {
          this.chooseGravestoneSlot(el.dataset.slot);
        }
        break;
      case "finish-gravestone":
        this.finishGravestone();
        break;
      case "begin-next-age":
        this.goToHall();
        break;
      case "vol-music-down":
        this.audio.setBusVolume("music", Math.max(0, this.audio.getBusVolume("music") - 0.1));
        this.render();
        break;
      case "vol-music-up":
        this.audio.setBusVolume("music", Math.min(1, this.audio.getBusVolume("music") + 0.1));
        this.render();
        break;
      case "vol-sfx-down":
        this.audio.setBusVolume("sfx", Math.max(0, this.audio.getBusVolume("sfx") - 0.1));
        this.render();
        break;
      case "vol-sfx-up":
        this.audio.setBusVolume("sfx", Math.min(1, this.audio.getBusVolume("sfx") + 0.1));
        this.render();
        break;
      case "cycle-quality": {
        const order: ("low" | "med" | "high")[] = ["high", "med", "low"];
        this.quality = order[(order.indexOf(this.quality) + 1) % order.length]!;
        this.stage.setQuality(this.quality);
        this.audio.playSfx("ui.cursor");
        this.render();
        break;
      }
      case "toggle-reduced-motion":
        this.reducedMotion = !this.reducedMotion;
        this.stage.setAccessibility({ reducedMotion: this.reducedMotion, flashes: this.reducedMotion ? 0.25 : 1 });
        this.audio.playSfx("ui.cursor");
        this.render();
        break;
    }
  }

  private resetDynasty(): void {
    this.save = createFreshDynasty(Date.now() >>> 0);
    this.rng = new SeededRng(this.save.seed);
    this.selectedVaultId = this.save.vault[0]!.id;
    this.confirmReset = false;
    this.run = null;
    this.battle = null;
    this.persistSave();
    this.audio.playSfx("ui.confirm");
    this.goToHall();
  }

  private goToHall(): void {
    this.screen = "vane_hall";
    this.confirmReset = false;
    this.paused = false;
    if (!this.save.vault.some((v) => v.id === this.selectedVaultId)) {
      this.selectedVaultId = this.save.vault[0]?.id ?? "";
    }
    const lastClass = this.save.roster[this.save.roster.length - 1]?.classId ?? "oathknight";
    this.stage.setBiome("crypt");
    this.stage.setShowcaseActor(CLASSES[lastClass].spriteKey, "#f5d061");
    this.audio.playSfx("ui.confirm");
    this.audio.playMusic("title_hall");
    this.maybeShowTip("vane_hall");
    this.render();
  }

  private beginNextHeirFlow(): void {
    this.audio.playSfx("ui.confirm");
    this.rerollUsed = false;
    if (this.save.generation > 1) {
      this.screen = "marriage";
      this.render();
      return;
    }
    this.marriageHouse = undefined;
    this.heirCandidates = generateHeirCandidates(this.save, this.rng);
    this.screen = "heir_select";
    this.maybeShowTip("heir_select");
    this.render();
  }

  private selectMarriage(house: MarriageHouseId): void {
    this.marriageHouse = house;
    this.save.lastMarriageHouse = house;
    this.heirCandidates = generateHeirCandidates(this.save, this.rng, house);
    this.screen = "heir_select";
    this.audio.playSfx("ui.confirm");
    this.maybeShowTip("heir_select");
    this.render();
  }

  private canRerollHeirs(): boolean {
    return this.save.unlocks.includes("fates_reroll") && !this.rerollUsed;
  }

  private rerollHeirs(): void {
    if (!this.canRerollHeirs()) return;
    this.rerollUsed = true;
    this.heirCandidates = generateHeirCandidates(this.save, this.rng, this.marriageHouse);
    this.audio.playSfx("heirloom.choose");
    this.render();
  }

  private pickHeir(index: number): void {
    const heir = this.heirCandidates[index];
    if (!heir) return;
    this.run = startRun(this.save, heir, this.selectedVaultId, this.rng);
    this.screen = "route_map";
    const aura = this.run.weapon.awakening ? "#f5d061" : this.run.weapon.curses.length > 0 ? "#c678ff" : undefined;
    this.stage.setBiome("crypt");
    this.stage.setShowcaseActor(CLASSES[heir.classId].spriteKey, aura);
    this.audio.playSfx("ui.confirm");
    this.audio.playMusic("crypt_battle");
    this.maybeShowTip("route_map");
    this.render();
  }

  private enterRouteNode(index: number): void {
    if (!this.run) return;
    const row = this.run.routeMap[0];
    const node = row?.nodes[index];
    if (!node) return;
    this.run.currentNode = node;
    this.run.biome = node.biome;
    this.stage.setBiome(node.biome);
    this.audio.playSfx("ui.confirm");

    if (node.type === "shrine" || node.type === "reliquary" || node.type === "cursed_altar") {
      this.nodeChoiceTitle = node.label.toUpperCase();
      this.nodeOptions = generateNodeChoices(this.rng, this.run, node);
      this.screen = "node_choice";
      this.maybeShowTip("node_choice");
      this.render();
      return;
    }

    // Start Battle!
    const { session, events } = createBattleSession(this.save, this.run, node, this.rng);
    this.battle = session;
    this.battleEndDelay = 0;
    this.screen = "battle";
    const heroAura = this.run.weapon.awakening || this.run.relic.awakening
      ? "#f5d061"
      : this.run.weapon.curses.length > 0 || this.run.relic.curses.length > 0
      ? "#c678ff"
      : undefined;
    this.stage.syncBattleActors(session.hero, session.enemies, heroAura);
    this.audio.playMusic(this.desiredMusicSlot());
    this.processCombatEvents(events);
    this.render();
  }

  private cycleSpeed(): void {
    this.speedMult = this.speedMult === 1 ? 2 : this.speedMult === 2 ? 3 : 1;
    this.audio.playSfx("ui.cursor");
    this.render();
  }

  private pickLootOption(index: number): void {
    if (!this.run) return;
    const opt = this.nodeOptions[index];
    if (!opt) return;
    const res = applyLootChoice(this.run, opt, this.rng);
    this.audio.playSfx(res.awakened ? "heirloom.awaken" : "ui.confirm");
    if (res.awakened) {
      this.showBanner(`★ AWAKENED: ${res.awakened}`, 2.4);
      this.stage.playTitleBurst();
    }

    this.run.floor += 1;
    const nextIsBoss = this.run.floor === 5 || this.run.floor === 10 || this.run.floor === 15 || this.run.floor === 20;
    healBetweenFloors(this.run, nextIsBoss);
    this.run.routeMap = generateRouteRows(this.rng, this.run.floor, 3);
    this.screen = "route_map";

    if (this.run.floor === 11) {
      this.stage.setBiome("catacombs");
      this.audio.playMusic("catacomb_battle");
      this.showBanner("THE FLOODED CATACOMBS", 2.2);
    }
    this.render();
  }

  private openGravestone(killer: { name: string; archetypeId: string; isBoss: boolean; isRival: boolean }): void {
    this.gravestoneKiller = killer;
    this.gravestoneChoice = null;
    this.lastSuccession = null;
    this.battle = null;
    this.screen = "gravestone";
    this.audio.playSfx("combat.hero_death");
    this.audio.playMusic("title_hall");
    this.maybeShowTip("gravestone");
    this.render();
  }

  private chooseGravestoneSlot(slot: ItemSlot): void {
    if (!this.run) return;
    this.gravestoneChoice = slot;
    this.audio.playSfx("heirloom.choose");
    this.render();
  }

  private finishGravestone(): void {
    if (!this.run || !this.gravestoneChoice) return;
    const succ = commitSuccession(
      this.save,
      this.run,
      this.gravestoneChoice,
      {
        brokeCurse: false,
        fellTo: this.gravestoneKiller.name,
        killerArchetypeId: this.gravestoneKiller.archetypeId,
        killerIsBoss: this.gravestoneKiller.isBoss,
        killerIsRival: this.gravestoneKiller.isRival
      },
      this.rng
    );
    this.lastSuccession = succ;
    this.selectedVaultId = succ.passedItem.id;
    this.run = null;
    this.persistSave();
    this.goToHall();
  }

  private showBanner(text: string, seconds = 1.9): void {
    this.battleBanner = text;
    this.bannerTimer = seconds;
  }

  private processCombatEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case "battle.start":
          if (ev.nemesisBanner) this.showBanner(ev.nemesisBanner, 2.4);
          else if (ev.rivalBanner) this.showBanner(ev.rivalBanner, 2.3);
          else if (ev.isBoss) this.showBanner(`BOSS · FLOOR ${ev.floor}`, 2.1);
          break;
        case "attack": {
          this.stage.playAttackVisual(ev.attackerId, ev.targetId, Boolean(ev.heavy), ev.crit);
          this.audio.playSfx(ev.crit ? "combat.crit" : "combat.hit", { pitch: ev.attackerId === "hero" ? 1.05 : 0.85 });
          const p = this.stage.projectUnitHeadToScreen(ev.targetId);
          if (p) {
            this.floats.spawn(p.x, p.y, ev.crit ? `${ev.damage}!` : `${ev.damage}`, {
              color: ev.crit ? "#ffe36e" : ev.targetId === "hero" ? "#ff5c72" : "#ffffff",
              crit: ev.crit
            });
            if (ev.label) this.floats.spawn(p.x, p.y - 22, ev.label, { color: "#5ff2ff", label: true });
          }
          break;
        }
        case "counter": {
          this.stage.playAttackVisual(ev.attackerId, ev.targetId, true, false);
          this.audio.playSfx("combat.counter");
          const p = this.stage.projectUnitHeadToScreen(ev.targetId);
          if (p) {
            this.floats.spawn(p.x, p.y, `${ev.damage}`, { color: "#6cb6ff", crit: true });
            this.floats.spawn(p.x, p.y - 22, ev.label, { color: "#6cb6ff", label: true });
          }
          break;
        }
        case "thorns": {
          const p = this.stage.projectUnitHeadToScreen(ev.targetId);
          if (p) this.floats.spawn(p.x, p.y, `${ev.damage}`, { color: "#ff9f5a" });
          break;
        }
        case "heal": {
          this.stage.getActor(ev.targetId)?.triggerHeal();
          this.audio.playSfx("combat.heal", { volume: 0.65 });
          const p = this.stage.projectUnitHeadToScreen(ev.targetId);
          if (p) {
            this.floats.spawn(p.x, p.y, `+${ev.amount}`, { color: "#63f2a5" });
            if (ev.label) this.floats.spawn(p.x, p.y - 20, ev.label, { color: "#63f2a5", label: true });
          }
          break;
        }
        case "dot": {
          const p = this.stage.projectUnitHeadToScreen(ev.targetId);
          const col = ev.kind === "bloodthirst" ? "#ff4d6d" : ev.kind === "poison" ? "#76e07d" : "#c678ff";
          if (p) this.floats.spawn(p.x, p.y, `-${ev.damage}`, { color: col });
          break;
        }
        case "status": {
          const p = this.stage.projectUnitHeadToScreen(ev.targetId);
          if (p) this.floats.spawn(p.x, p.y - 18, ev.label, { color: ev.color, label: true });
          break;
        }
        case "boss.windup":
          this.stage.setBossTelegraph(ev.attackerId);
          this.audio.playSfx("combat.boss_windup");
          this.showBanner(`⚠ ${ev.specialName.toUpperCase()}!`, 1.1);
          break;
        case "boss.special": {
          this.stage.playAttackVisual(ev.attackerId, ev.targetId, true, true);
          this.audio.playSfx("combat.boss_special");
          const p = this.stage.projectUnitHeadToScreen(ev.targetId);
          if (p) {
            this.floats.spawn(p.x, p.y, `${ev.damage}!`, { color: "#ff425e", crit: true });
            this.floats.spawn(p.x, p.y - 24, ev.specialName.toUpperCase(), { color: "#ff9f45", label: true });
          }
          break;
        }
        case "title.earned": {
          this.stage.playTitleBurst();
          this.audio.playSfx("heirloom.title");
          const p = this.stage.projectUnitHeadToScreen("hero");
          if (p) this.floats.spawn(p.x, p.y - 26, `TITLE: ${ev.titleLabel.toUpperCase()}`, { color: "#f5d061", label: true, life: 1.5 });
          break;
        }
        case "awakening":
          this.stage.playTitleBurst();
          this.audio.playSfx("heirloom.awaken");
          this.showBanner(`★ AWAKENED: ${ev.awakenedName}`, 2.5);
          break;
        case "unit.died":
          this.stage.playDeathVisual(ev.unitId, ev.isBoss);
          if (ev.unitId !== "hero") this.audio.playSfx("combat.death");
          break;
        case "battle.won":
          this.stage.playVictoryCelebration();
          if (ev.curseBroken) {
            this.audio.playSfx("curse.broken");
            this.showBanner("THE CURSE IS BROKEN!", 2.5);
            this.battleEndDelay = 1.65;
          } else {
            this.audio.playSfx("heirloom.title");
            this.showBanner(ev.isBoss ? `VICTORY · ${ev.bossName ?? "BOSS"} SLAIN` : `FLOOR ${ev.floor} CLEARED`, 1.4);
            this.battleEndDelay = 1.15;
          }
          break;
        case "battle.lost":
          this.showBanner(`${this.run?.heir.name.toUpperCase() ?? "HEIR"} HAS FALLEN`, 1.4);
          this.battleEndDelay = 1.25;
          break;
      }
    }
  }

  private pollGamepad(dt: number): void {
    this.gamepadCooldown = Math.max(0, this.gamepadCooldown - dt);
    if (this.gamepadCooldown > 0) return;
    const pads = navigator.getGamepads?.();
    const gp = pads ? Array.from(pads).find((p) => p && p.connected) : undefined;
    if (!gp) return;

    const focusables = Array.from(
      this.uiRoot.querySelectorAll<HTMLElement>(".ff-btn:not(:disabled), .ff-card:not([aria-disabled='true'])")
    );
    if (focusables.length === 0) return;

    const activeIdx = focusables.indexOf(document.activeElement as HTMLElement);
    const axisX = gp.axes[0] ?? 0;
    const axisY = gp.axes[1] ?? 0;
    const next = gp.buttons[15]?.pressed || gp.buttons[13]?.pressed || axisX > 0.55 || axisY > 0.55;
    const prev = gp.buttons[14]?.pressed || gp.buttons[12]?.pressed || axisX < -0.55 || axisY < -0.55;

    if (next) {
      const target = focusables[(activeIdx + 1) % focusables.length]!;
      target.focus();
      this.audio.playSfx("ui.cursor", { volume: 0.45 });
      this.gamepadCooldown = 0.2;
    } else if (prev) {
      const target = focusables[(activeIdx <= 0 ? focusables.length - 1 : activeIdx - 1)]!;
      target.focus();
      this.audio.playSfx("ui.cursor", { volume: 0.45 });
      this.gamepadCooldown = 0.2;
    } else if (gp.buttons[0]?.pressed) {
      (focusables[activeIdx >= 0 ? activeIdx : 0])?.click();
      this.gamepadCooldown = 0.25;
    } else if (gp.buttons[1]?.pressed || gp.buttons[9]?.pressed) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      this.gamepadCooldown = 0.28;
    }
  }

  private startLoop(): void {
    const frame = (now: number) => {
      this.rafId = requestAnimationFrame(frame);
      const realDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      this.pollGamepad(realDt);
      const { simDt, presentationDt } = this.stage.stepAndRender(realDt);
      this.floats.update(presentationDt);
      this.syncOverheadBars();

      if (this.bannerTimer > 0) {
        this.bannerTimer = Math.max(0, this.bannerTimer - presentationDt);
        if (this.bannerTimer === 0) {
          this.battleBanner = "";
          if (this.screen === "battle") this.render();
        }
      }

      if (this.screen === "battle" && this.battle && this.run && !this.paused) {
        if (!this.battle.finished) {
          const events = stepBattle(this.battle, this.save, this.run, simDt * this.speedMult, this.rng);
          if (events.length > 0) this.processCombatEvents(events);
        } else {
          this.battleEndDelay -= presentationDt;
          if (this.battleEndDelay <= 0) {
            this.finishBattleTransition();
            return;
          }
        }

        this.hudThrottle += presentationDt;
        if (this.hudThrottle >= 0.06) {
          this.hudThrottle = 0;
          this.render();
        }
      }
    };
    this.rafId = requestAnimationFrame(frame);
  }

  private syncOverheadBars(): void {
    if (this.screen !== "battle" || !this.battle || this.paused) {
      if (this.overheadRoot.childElementCount > 0) this.overheadRoot.innerHTML = "";
      return;
    }
    let html = "";
    for (const e of this.battle.enemies) {
      if (!e.alive) continue;
      const pos = this.stage.projectUnitHeadToScreen(e.id);
      if (!pos) continue;
      const pct = Math.max(0, Math.min(100, (e.hp / Math.max(1, e.maxHp)) * 100));
      const tag = `${e.isBoss ? "♛ " : ""}${e.name}${e.pendingSpecial ? " ⚠" : ""}`;
      html += `<div class="overhead-bar ${e.isBoss ? "overhead-bar--boss" : ""}" style="left:${pos.x.toFixed(1)}px;top:${(pos.y - 8).toFixed(1)}px">
        <div class="overhead-bar__name">${tag}</div>
        <div class="overhead-bar__track"><div class="overhead-bar__fill" style="width:${pct.toFixed(1)}%"></div></div>
      </div>`;
    }
    this.overheadRoot.innerHTML = html;
  }

  private finishBattleTransition(): void {
    if (!this.battle || !this.run) return;
    const finished = this.battle;
    this.battle = null;

    if (!finished.won) {
      this.openGravestone(
        finished.killer ?? { name: "Crypt Foe", archetypeId: "skeleton", isBoss: false, isRival: false }
      );
      return;
    }

    if (finished.floor === MAX_FLOOR && finished.isBoss) {
      // Curse Broken Victory!
      const bestSlot: ItemSlot =
        heirloomPowerScore(this.run.weapon) >= heirloomPowerScore(this.run.relic) ? "weapon" : "relic";
      this.endingVictorName = this.run.heir.name;
      const succ = commitSuccession(
        this.save,
        this.run,
        bestSlot,
        { brokeCurse: true, fellTo: "Broke the Curse" },
        this.rng
      );
      this.lastSuccession = succ;
      this.selectedVaultId = succ.passedItem.id;
      this.run = null;
      this.persistSave();
      this.screen = "ending";
      this.audio.playMusic("ending");
      this.render();
      return;
    }

    const node = this.run.currentNode ?? this.run.routeMap[0]!.nodes[0]!;
    this.nodeChoiceTitle = finished.isBoss ? `BOSS DEFEATED · FLOOR ${finished.floor}` : `FLOOR ${finished.floor} SPOILS`;
    this.nodeOptions = generateNodeChoices(this.rng, this.run, node);
    this.screen = "node_choice";
    this.maybeShowTip("node_choice");
    this.render();
  }

  private render(): void {
    let html = "";
    switch (this.screen) {
      case "title":
        html = renderTitleScreen(this.save, this.confirmReset);
        break;
      case "vane_hall":
        html = renderVaneHallScreen(this.save, this.selectedVaultId);
        break;
      case "renown_shop":
        html = renderRenownShopScreen(this.save);
        break;
      case "family_tree":
        html = renderFamilyTreeScreen(this.save);
        break;
      case "marriage":
        html = renderMarriageScreen(this.save);
        break;
      case "heir_select": {
        const carried = this.save.vault.find((v) => v.id === this.selectedVaultId) ?? this.save.vault[0]!;
        html = renderHeirSelectScreen(
          this.save,
          this.heirCandidates,
          carried,
          this.canRerollHeirs(),
          this.marriageHouse
        );
        break;
      }
      case "route_map":
        if (this.run) html = renderRouteMapScreen(this.run, this.run.routeMap);
        break;
      case "battle":
        if (this.run && this.battle) {
          html = renderBattleHud(this.save, this.run, this.battle, this.speedMult, this.battleBanner || undefined);
        }
        break;
      case "node_choice":
        if (this.run) html = renderNodeChoiceScreen(this.run, this.nodeChoiceTitle, this.nodeOptions);
        break;
      case "gravestone":
        if (this.run) {
          html = renderGravestoneScreen(
            this.run,
            this.gravestoneKiller.name,
            this.gravestoneChoice,
            this.lastSuccession?.deepenedCurse
              ? `Curse deepened: ${this.lastSuccession.deepenedCurse.curseId} ${this.lastSuccession.deepenedCurse.tier}`
              : undefined
          );
        }
        break;
      case "ending": {
        const heirloom = this.lastSuccession?.passedItem ?? this.save.vault[0]!;
        html = renderEndingScreen(this.save, this.endingVictorName, heirloom);
        break;
      }
    }

    if (this.activeTipKey && FIRST_RUN_TIPS[this.activeTipKey] && !this.paused && this.screen !== "battle") {
      html = renderTipBanner(FIRST_RUN_TIPS[this.activeTipKey]!) + html;
    }

    if (this.paused) {
      html += renderPauseModal({
        inRun: this.run !== null,
        musicVol: this.audio.getBusVolume("music"),
        sfxVol: this.audio.getBusVolume("sfx"),
        quality: this.quality,
        reducedMotion: this.reducedMotion
      });
    }

    this.uiRoot.innerHTML = html;
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.stage.dispose();
  }
}
