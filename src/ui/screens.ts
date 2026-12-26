import { ageRule } from "../sim/ageRules";
import { crestSvg, epithet, styled } from "./lineage";
import { portraitUrl } from "../art/figures/paint";
import type { StyleId } from "../stage/types";
import type { Battle } from "../sim/combat";
import { VETERAN, isWorn } from "../sim/ages";
import { NUMERAL, VOW, VOWS, bitter, dullBy, holds, isHallowed, nextVow, roseLit, vowName, vowOf } from "../sim/vows";
import { FOES, MAX_FLOOR, ROLES, doorName, isBossFloor } from "../sim/foes";
import { MAX_TIER, nextLost, paneOf, placement } from "../sim/heirloom";
import { CLASSES, PASSIVE, critChance, critMult, curseOdds, heroStats, temper } from "../sim/heroes";
import { PANES, paneDetail } from "../sim/panes";
import { STAT_KEYS, stakeOf, stakeable, startChoices } from "../sim/run";
import { EVENTS, GLAZIER_COST, PILGRIM_FLOORS, shadeOf } from "../sim/events";
import { TITLES } from "../sim/titles";
import type { Bearer, ClassId, Door, EventOption, Heir, Heirloom, House, Offer, Pane, PaneId, Run, RunNote, StatKey, Stats, Theft } from "../sim/types";
import { iconSvg } from "./icons";
import { windowHtml, type WindowView } from "./window";

const STAT_NAMES: Record<StatKey, string> = { atk: "Attack", hp: "Health", spd: "Speed", lck: "Luck" };
const NUMERALS = ["", "I", "II", "III"];
/** How often each curse rolls for its price. */
const ROLLS: Partial<Record<PaneId, string>> = { thirst: "per strike", frenzy: "per blow", pyre: "per heal", deathless: "per fight" };

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pct = (v: number): string => `${Math.round(v * 100)}%`;
/** A foe's name in the middle of a sentence. */
const mid = (name: string): string => esc(name.replace(/^The /, "the "));

function btn(label: string, action: string, cls = "", attrs = ""): string {
  return `<button type="button" class="btn ${cls}" data-action="${action}" ${attrs}><span>${label}</span></button>`;
}

const keyHint = (i: number): string => `<span class="key" aria-hidden="true">${i + 1}</span>`;

function bar(value: number, cls: string): string {
  return `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, value)).toFixed(1)}%"></i></div>`;
}

function stats(values: Stats): string {
  return `<span class="stats">${STAT_KEYS.map(
    (k) => `<span class="stat">${iconSvg(k)}<b>${values[k]}</b><small>${STAT_NAMES[k]}</small></span>`
  ).join("")}</span>`;
}

/* ── the heirloom ───────────────────────────────────────────────────────── */

/** Everything about one pane. Only ever shown when it is asked for. */
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** What a pane has done on this climb, so the forge can be decided without guessing. */
function record(run: Run | undefined, id: PaneId): string {
  if (!run) return "";
  const fired = run.fired?.[id] ?? 0;
  const bit = run.bitten?.[id] ?? 0;
  const text = fired || bit ? [fired ? `fired ${times(fired)}` : "", bit ? `bit ${times(bit)}` : ""].filter(Boolean).join(", ") : "not fired yet";
  return `<p class="record">This climb: ${text}.</p>`;
}

const ORDINALS = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
const ordinal = (n: number): string => ORDINALS[n] ?? `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

/** A pane's history, written like a museum label: who set it, where, and what it has lived through. */
export function provenance(pane: Pane): string[] {
  const lines = [`Set by ${esc(pane.by)}, the ${ordinal(pane.generation)} heir, on floor ${pane.floor}.`];
  const lived: string[] = [];
  if (pane.carried) lived.push(`outlasted ${pane.carried === 1 ? "one heir" : `${pane.carried} heirs`}`);
  if (pane.fires) lived.push(`fired ${pane.fires === 1 ? "once" : `${pane.fires} times`}`);
  if (lived.length) lines.push(`${lived.join(", ").replace(/^./, (c) => c.toUpperCase())}.`);
  if (pane.slain?.length) lines.push(`Stood at the fall of ${pane.slain.map((id) => FOES[id].name.replace(/^The /, "the ")).join(", ")}.`);
  return lines;
}

function inspectCard(pane: Pane, classId: ClassId | undefined, worn = false, run?: Run, house?: House): string {
  const def = PANES[pane.id];
  const hallowed = house && isHallowed(house, pane.id)
    ? `<p class="price">Hallowed: it made the heirloom whole.</p><p class="muted">${roseLit(house) ? "The rose is lit: a tier deeper." : holds(house, VOW.darkRose) ? "Under the Dark Rose it stays unlit." : "Set all five again to light the rose."}</p>`
    : "";
  return `<div class="inspect inspect--${def.kind}">
    <div class="name">${def.name}${pane.tier > 1 ? ` <small>${NUMERALS[pane.tier]}</small>` : ""}</div>
    <p class="inspect-line">${def.line}</p>
    <div class="provenance">${provenance(pane).map((l) => `<p>${l}</p>`).join("")}${
      pane.titles?.length ? `<ul class="etched">${pane.titles.map((t) => `<li>${iconSvg("etch")}<b>${TITLES[t].name}</b> <span class="muted">${TITLES[t].line}</span></li>`).join("")}</ul>` : ""
    }</div>
    ${hallowed}
    <div class="inspect-rules">
    ${record(run, pane.id)}
    ${def.price ? `<p class="price">${def.price}</p>` : ""}
    <p class="muted">${paneDetail(worn ? { ...pane, tier: Math.max(1, pane.tier - (house ? dullBy(house) : 1)) as Pane["tier"] } : pane, classId)}</p>
    ${worn ? `<p class="price">${pane.tier > (house ? dullBy(house) : 1) ? `Dulled: ${house && dullBy(house) > 1 ? "two tiers" : "one tier"} lower.` : "Dulled: it does nothing."}</p>` : ""}
    ${pane.slain?.length ? `<p class="muted">${pane.slain.length >= VETERAN ? "A tier deeper against any boss." : "A tier deeper against the bosses it slew."}</p>` : ""}
    ${pane.bonus ? `<p class="muted">Also +${pane.bonus.amount} ${STAT_NAMES[pane.bonus.stat]}.</p>` : ""}
    </div>
  </div>`;
}

function rail(house: House, view: WindowView, classId?: ClassId, card = true, below = ""): string {
  const pane = card && view.selected !== undefined ? house.heirloom.panes[view.selected] : undefined;
  const tempered = temper(house.heirloom);
  return `<aside class="rail">
    <div class="rail-name">${(house.log ?? []).length ? crestSvg(house, "crest crest--rail") : ""}<span class="name">${esc(house.heirloom.name)}</span>${tempered ? `<span class="muted">Tempered by ${tempered} ${tempered === 1 ? "boss" : "bosses"}</span>` : ""}${vowOf(house) ? `<span class="muted">${vowName(vowOf(house))}</span>` : ""}${house.lent ? `<span class="muted lent">${iconSvg("pilgrim")} ${PANES[house.lent.pane.id].name} returns on floor ${house.lent.floor}</span>` : ""}</div>
    ${windowHtml(house.heirloom, { ...view, worn: house.worn, hallowed: house.rose?.panes, rose: house.rose ? roseLit(house) : undefined, vowsKept: house.vowsKept, dullBy: dullBy(house) })}
    ${pane ? inspectCard(pane, classId, isWorn(house, pane.id), house.run, house) : below}
  </aside>`;
}

/* ── title ──────────────────────────────────────────────────────────────── */

export function titleScreen(hasProgress: boolean, style: StyleId): string {
  return `<div class="title">
    <h1 class="logo">Heirloom<br>Climb</h1>
    <div class="row">
      ${btn(hasProgress ? "Continue" : "Begin", "begin", "btn--big btn--primary", "data-default")}
      ${hasProgress ? btn("New house", "ask-reset") : ""}
      ${btn("Settings", "open-pause")}
    </div>
  </div>`;
}

/* ── heir ───────────────────────────────────────────────────────────────── */

const theftLine = (t: Theft, cracked: boolean): string =>
  `<li class="${cracked ? "cracked" : ""}">${iconSvg(t.pane.id)}<span>${esc(t.foeName)} holds ${PANES[t.pane.id].name}, floor ${t.floor}${
    cracked ? "<small>Cracked. Lost if another pane is taken.</small>" : ""
  }</span></li>`;

/** What this age does to the window, told plainly: which panes it dulls, and what each now fires at. */
function agePanel(house: House): string {
  const rule = ageRule(house);
  const worn = (house.worn ?? []).map((id) => paneOf(house.heirloom, id)).filter((p): p is Pane => Boolean(p));
  if (!rule && !worn.length) return "";
  const by = dullBy(house);
  const chips = worn
    .map((p) => {
      const now = p.tier - by;
      return `<span class="perk perk--worn">${iconSvg(p.id)}${PANES[p.id].name} ${now >= 1 ? `${NUMERALS[p.tier]} → ${NUMERALS[now]}` : "does nothing"}</span>`;
    })
    .join("");
  return `<section class="panel age"><span class="name">${rule ? rule.name : `Age ${house.age}`}</span>${rule ? `<span class="line age-rule">${rule.line}</span>` : ""}${
    worn.length ? `<span class="line">Dulled until the age falls:</span><span class="perks">${chips}</span>` : ""
  }</section>`;
}

/** Where the next heir starts: floor 1, or past the last boss the heirloom has killed. */
function startPicker(house: House): string {
  const [one, way] = startChoices(house);
  if (!one || !way || way === one) return "";
  const chip = (floor: number, from: string, on: boolean) =>
    `<button type="button" class="btn chip ${on ? "chip--on" : ""}" data-action="start" data-from="${from}" aria-pressed="${on}"><span>Floor ${floor}</span></button>`;
  const climbing = Boolean(house.fromFloorOne);
  return `<section class="panel start"><span class="name">Start</span><div class="row">${chip(one, "one", climbing)}${chip(way, "way", !climbing)}</div></section>`;
}

/**
 * What a class does to the window, in numbers: which panes it makes stronger and by how much, and its
 * own trick. Read off the same constants the rules use, so the card cannot drift from the fight.
 */
export function classPerks(classId: ClassId): { icon: string; text: string }[] {
  const x = (n: number) => `×${n}`;
  switch (classId) {
    case "oathknight":
      return [
        { icon: "barbed", text: `Barbed cuts deeper ${x(1.6)}` },
        { icon: "ward", text: "Ward holds one more blow" },
        { icon: "hp", text: `Wounds ${pct(PASSIVE.guard)} lighter` },
        { icon: "atk", text: `Counters every third blow` }
      ];
    case "reaver":
      return [
        { icon: "leech", text: `Leech drinks deeper ${x(1.5)}` },
        { icon: "atk", text: `Wounded, strikes ${pct(PASSIVE.rageAttack)} harder` },
        { icon: "spd", text: `Wounded, ${pct(PASSIVE.rageSpeed)} quicker` }
      ];
    case "hexblade":
      return [
        { icon: "altar", text: `${pct(PASSIVE.conduit)} harder per curse tier` },
        { icon: "thirst", text: "Curses bite half as hard" }
      ];
    case "duelist":
      return [
        { icon: "keen", text: `Keen strikes truer ${x(PASSIVE.finesse)}` },
        { icon: "flurry", text: `Flurry quickens ${x(PASSIVE.finesse)}` },
        { icon: "ward", text: `Parries every ${["", "", "second", "third", "fourth", "fifth"][PASSIVE.parryEvery] ?? `${PASSIVE.parryEvery}th`} blow` }
      ];
    case "templar":
      return [
        { icon: "tear", text: `Tear mends deeper ${x(PASSIVE.devotion)}` },
        { icon: "crown", text: `${pct(PASSIVE.relic)} harder per relic tier` }
      ];
  }
}

const perksHtml = (classId: ClassId): string =>
  `<span class="perks">${classPerks(classId).map((p) => `<span class="perk">${iconSvg(p.icon)}${p.text}</span>`).join("")}</span>`;

export function heirScreen(house: House, heirs: Heir[], style: StyleId, selected?: number): string {
  const cards = heirs
    .map((heir, i) => {
      const def = CLASSES[heir.classId];
      return `<button type="button" class="card card--heir" data-action="heir" data-index="${i}" ${i === 0 ? "data-default" : ""}>
        ${keyHint(i)}
        <img class="portrait" src="${portraitUrl(def.spriteKey, style)}" alt="">
        <span class="grow">
          <span class="name">${esc(heir.name)}</span>
          <span class="class-name">${def.name}</span>
          ${perksHtml(heir.classId)}
          ${stats(heroStats(heir.classId, house.heirloom))}
        </span>
      </button>`;
    })
    .join("");
  return `${rail(house, { selected }, undefined, true, agePanel(house))}
  <main class="column">
    <header class="head">
      <h2 class="heading">Choose an heir</h2>
      <div class="row">
        ${(house.log ?? []).length
          ? btn(iconSvg("gallery"), "open-gallery", "", 'aria-label="The dynasty"')
          : house.heirloom.panes.length ? btn(iconSvg("card"), "legend", "", 'aria-label="Legend card"') : ""}
        ${btn(iconSvg("pause"), "open-pause", "", 'aria-label="Menu"')}
      </div>
    </header>
    ${house.thefts.length ? `<ul class="thefts">${house.thefts.map((t) => theftLine(t, t === nextLost(house))).join("")}</ul>` : ""}
    ${startPicker(house)}
    ${vowOffer(house, "")}
    <div class="list">${cards}</div>
  </main>`;
}

/* ── door ───────────────────────────────────────────────────────────────── */

const REWARD_NAMES = { forge: "Forge", altar: "Altar", rest: "Rest", claim: "Claim", event: "Room" } as const;

/** A room without a fight: its name, what it offers, and no foes. */
function roomCard(door: Door, i: number): string {
  const def = EVENTS[door.event!];
  return `<button type="button" class="card card--door card--room" data-action="door" data-index="${i}" ${i === 0 ? "data-default" : ""}>
    ${keyHint(i)}
    <span class="gem gem--event">${iconSvg(def.id)}</span>
    <span class="grow"><span class="name">${def.name}</span><span class="line">No fight. ${def.line}</span></span>
  </button>`;
}

function doorCard(door: Door, i: number, style: StyleId): string {
  if (door.event) return roomCard(door, i);
  const boss = door.role === "boss";
  const thief = door.role === "thief";
  const title = boss ? doorName(door) : thief ? "Thief" : REWARD_NAMES[door.reward];
  const held = door.theft ? PANES[door.theft.pane.id].name : "";
  let line: string;
  if (thief) line = `${esc(door.theft!.foeName)} holds ${held}`;
  else if (boss) {
    // The telegraph: what the boss's special does, so a death teaches.
    const special = FOES[door.foes[0]!].special!;
    line = `<b>${special.name}.</b> ${special.line}${held ? ` Holds your ${held}.` : ""}<span class="fears">Fears ${special.fears
      .map((f) => `${iconSvg(f === "cursed" ? "altar" : f)} ${f === "cursed" ? "curses" : PANES[f].name}`)
      .join(" or ")}</span>`;
  }
  else line = `${ROLES[door.role as keyof typeof ROLES].name}. ${ROLES[door.role as keyof typeof ROLES].line}`;
  const foes = door.foes.map((id) => `<img src="${portraitUrl(FOES[id].spriteKey, style)}" alt="">`).join("");
  return `<button type="button" class="card card--door ${boss ? "card--boss" : ""} ${thief ? "card--thief" : ""}" data-action="door" data-index="${i}" ${i === 0 ? "data-default" : ""}>
    ${keyHint(i)}
    <span class="gem gem--${door.reward}">${iconSvg(door.theft ? door.theft.pane.id : door.reward)}</span>
    <span class="grow"><span class="name">${esc(title)}</span><span class="line">${line}</span></span>
    <span class="foes">${foes}</span>
  </button>`;
}

export function doorScreen(house: House, run: Run, style: StyleId, selected?: number, note = "", below = ""): string {
  const values = heroStats(run.heir.classId, house.heirloom);
  const cursed = house.heirloom.panes.some((p) => PANES[p.id].kind === "cursed");
  const share = run.hp / values.hp;
  return `${rail(house, { selected }, run.heir.classId, true, below)}
  <main class="column">
    <header class="head">
      <h2 class="heading">Floor ${run.floor}<small> of ${MAX_FLOOR}</small></h2>
      ${btn(iconSvg("pause"), "open-pause", "", 'aria-label="Menu"')}
    </header>
    <section class="panel bearer">
      <div class="bearer-head">
        <span><span class="name">${esc(run.heir.name)}</span> <span class="class-name">${CLASSES[run.heir.classId].name}</span></span>
        <span class="hp-text">${note ? `<em>${note}</em> ` : ""}<b>${Math.round(run.hp)}</b> / ${values.hp}</span>
      </div>
      ${bar(share * 100, share > 0.3 ? "bar--hp" : "bar--hp bar--low")}
      ${stats(values)}
      <div class="odds">
        <span>Lucky blows ${pct(critChance(values.lck))}, striking ×${critMult(values.lck).toFixed(1)}</span>
        ${cursed ? `<span class="price">Curses bite ${pct(bitter(house, curseOdds(values.lck, run.heir.classId)))}</span>` : ""}
      </div>
    </section>
    ${stakePicker(house, run)}
    <div class="list">${run.doors.map((d, i) => doorCard(d, i, style)).join("")}</div>
  </main>`;
}

/** Before a boss: which pane goes on the line. */
function stakePicker(house: House, run: Run): string {
  const ids = stakeable(house);
  if (!isBossFloor(run.floor) || !ids.length) return "";
  const on = stakeOf(house);
  const chips = ids
    .map(
      (id) => `<button type="button" class="btn chip ${id === on ? "chip--on" : ""}" data-action="stake" data-pane="${id}" aria-pressed="${id === on}">
        ${iconSvg(id)}<span>${PANES[id].name}</span></button>`
    )
    .join("");
  return `<section class="panel stake">
    <span class="name">Stake a pane</span>
    <span class="line">${run.stake ? "Fires deeper here. Lost if you fall." : "Choose one to fire deeper. Lost if you fall."}</span>
    <div class="row">${chips}</div>
  </section>`;
}

/* ── fight ──────────────────────────────────────────────────────────────── */

export interface FightView {
  battle: Battle;
  speed: number;
  style: StyleId;
  banner: string;
  /** Panes acting right now; true means a curse collecting. */
  firing: Map<PaneId, boolean>;
}

export function fightHud(house: House, run: Run, view: FightView): string {
  const { battle, firing } = view;
  const hero = battle.hero;
  const boss = battle.enemies.find((e) => e.isBoss);
  const share = hero.hp / hero.maxHp;
  const labels = [...firing]
    .slice(-3)
    .map(([id, bite]) => `<span class="${bite ? "is-biting" : ""}">${PANES[id].name}${bite ? " bites" : ""}</span>`)
    .join("");
  return `<div class="hud">
    <div class="hud-floor">Floor ${battle.floor}</div>
    ${
      boss && boss.alive
        ? `<div class="hud-boss"><div class="name">${esc(boss.name)}</div>${bar((boss.hp / boss.maxHp) * 100, "bar--boss")}</div>`
        : "<div></div>"
    }
    <div class="hud-controls">
      ${btn(`${view.speed}×`, "cycle-speed", "", 'aria-label="Fight speed"')}
      ${btn(iconSvg("pause"), "open-pause", "", 'aria-label="Pause"')}
    </div>
    <div class="banner">${view.banner ? `<span>${esc(view.banner)}</span>` : ""}</div>
    <div class="hud-deck">
      <div class="hud-hero">
        <div class="hp"><b>${hero.hp}</b><span>/ ${hero.maxHp}${hero.shield > 0 ? ` <em>+${hero.shield}</em>` : ""}</span></div>
        ${bar(share * 100, share > 0.3 ? "bar--hp" : "bar--hp bar--low")}
        ${bar(hero.atb * 100, "bar--atb")}
        <div class="who">${esc(run.heir.name)}, ${CLASSES[run.heir.classId].name}</div>
      </div>
      <div class="hud-heirloom">
        <div class="fired">${labels}</div>
        ${windowHtml(house.heirloom, { inert: true, firing, worn: house.worn, hallowed: house.rose?.panes, rose: house.rose ? roseLit(house) : undefined, dullBy: dullBy(house) })}
      </div>
    </div>
  </div>`;
}

/* ── forge ──────────────────────────────────────────────────────────────── */

export type ForgeMode = { kind: "break"; take: number; slot?: number } | { kind: "cleanse"; slot?: number };

export interface ForgeView {
  mode?: ForgeMode;
  selected?: number;
  /** A pane was just set: hold on the window while it takes. */
  fresh?: number;
  /** Drawn under the window when no pane is being inspected: what the window did in the last fight. */
  below?: string;
}

function offerHeading(offer: Offer): string {
  if (offer.kind === "forge") return "Forge";
  if (offer.kind === "altar") return "Altar";
  if (offer.kind === "event") return EVENTS[offer.event].name;
  return offer.from === "boss" ? "Boss slain" : offer.from === "pilgrim" ? "The pilgrim returns" : "Taken back";
}

/** What the room is, in a sentence that names the history it reads. */
function roomLine(house: House, run: Run, offer: Extract<Offer, { kind: "event" }>): string {
  if (offer.event === "glazier") return `A glazier works at a bench of coloured glass. One pane, one tier deeper, for <span class="price">${pct(GLAZIER_COST)} of the heir's health</span>.`;
  if (offer.event === "pilgrim") return `A pilgrim bound for the top asks to carry one pane. It leaves a hole, and comes home a tier deeper on <b>floor ${Math.min(MAX_FLOOR, run.floor + PILGRIM_FLOORS)}</b>.`;
  const pane = shadeOf(house);
  return pane ? `The shade of ${esc(pane.by)} stands by the ${PANES[pane.id].name} they set on floor ${pane.floor}.` : "A shade stands by the glass.";
}

/** One choice in a room, drawn like a pane offer. */
function roomOption(house: House, run: Run, offer: Extract<Offer, { kind: "event" }>, option: EventOption, i: number, compact = false): string {
  const pane = option.pane ? house.heirloom.panes.find((p) => p.id === option.pane) : undefined;
  let gem = iconSvg("rest");
  let kind = "rest";
  let name = "Their blessing";
  let line = "The heir is made whole again.";
  let extra = "";
  let verb = "Rest";
  if (pane) {
    const def = PANES[pane.id];
    gem = iconSvg(pane.id);
    kind = def.kind;
    const next = Math.min(MAX_TIER, pane.tier + 1);
    if (option.act === "deepen") {
      name = `${def.name} <small>${NUMERALS[next]}</small>`;
      line = def.line;
      extra = offer.event === "shade" ? `<span class="bonus">Their strength: a tier deeper, still in their name.</span>` : "";
      verb = "Deepen";
    } else {
      name = def.name;
      line = def.line;
      verb = "Lend";
    }
  }
  return `<button type="button" class="card card--offer ${compact ? "card--choice" : ""} ${kind === "cursed" ? "card--cursed" : ""}" data-action="take" data-index="${i}" ${i === 0 ? "data-default" : ""}>
    ${keyHint(i)}<span class="gem gem--${kind}">${gem}</span>
    <span class="grow"><span class="name">${name}</span><span class="line">${line}</span>${extra}</span><span class="verb">${verb}</span>
  </button>`;
}

function offerBody(house: House, run: Run, pane: Pane): string {
  const def = PANES[pane.id];
  const held = paneOf(house.heirloom, pane.id);
  const tier = held ? Math.min(MAX_TIER, held.tier + pane.tier) : pane.tier;
  const lck = heroStats(run.heir.classId, house.heirloom).lck;
  return `<span class="gem gem--${def.kind}">${iconSvg(pane.id)}</span>
    <span class="grow">
      <span class="name">${def.name}${tier > 1 ? ` <small>${NUMERALS[tier]}</small>` : ""}</span>
      <span class="line">${def.line}</span>
      ${def.price ? `<span class="price">${def.price} ${pct(bitter(house, curseOdds(lck, run.heir.classId)))} ${ROLLS[pane.id]}.</span>` : ""}
      ${pane.bonus ? `<span class="bonus">${iconSvg(pane.bonus.stat)}Also +${pane.bonus.amount} ${STAT_NAMES[pane.bonus.stat]}</span>` : ""}
    </span>`;
}

export function forgeScreen(house: House, run: Run, view: ForgeView): string {
  const offer = run.offers[0];
  const panes = house.heirloom.panes;
  const mode = view.mode;
  const cursed = panes.flatMap((p, i) => (PANES[p.id].kind === "cursed" ? [i] : []));

  const railView: WindowView = { selected: view.selected, fresh: view.fresh };
  if (mode?.kind === "break") railView.targets = panes.map((_, i) => i);
  if (mode?.kind === "cleanse") railView.targets = cursed;
  if (mode) railView.selected = mode.slot;

  // Every candidate with its line and its record, so nothing has to be hovered to be compared.
  const choices = (slots: number[]) => `<div class="list list--compact">${slots
    .map((slot) => {
      const pane = panes[slot]!;
      const def = PANES[pane.id];
      return `<button type="button" class="card card--offer card--choice ${def.kind === "cursed" ? "card--cursed" : ""}" data-action="pane" data-slot="${slot}">
        <span class="gem">${iconSvg(pane.id)}</span>
        <span class="grow"><span class="name">${def.name}${pane.tier > 1 ? ` <small>${NUMERALS[pane.tier]}</small>` : ""}</span><span class="line">${def.line}</span>${record(run, pane.id)}</span>
      </button>`;
    })
    .join("")}</div>`;

  let body = "";
  let heading = offer ? offerHeading(offer) : "Set";

  if (offer && mode?.kind === "break") {
    heading = "Make room";
    const incoming = offer.panes[mode.take]!;
    const doomed = mode.slot !== undefined ? panes[mode.slot] : undefined;
    body = `<div class="card card--offer card--static">${offerBody(house, run, incoming)}</div>
      ${doomed ? inspectCard(doomed, run.heir.classId, false, run) : choices(panes.map((_, i) => i))}
      <div class="row">
        ${doomed ? btn(`Break ${PANES[doomed.id].name}`, "confirm-mode", "btn--big btn--danger", "data-default") : ""}
        ${btn("Back", "cancel-mode")}
      </div>`;
  } else if (offer && mode?.kind === "cleanse") {
    heading = "Lift a curse";
    const doomed = mode.slot !== undefined ? panes[mode.slot] : undefined;
    body = `${doomed ? inspectCard(doomed, run.heir.classId, false, run) : choices(cursed)}
      <div class="row">
        ${doomed ? btn(`Lift ${PANES[doomed.id].name}`, "confirm-mode", "btn--big btn--primary", "data-default") : ""}
        ${btn("Back", "cancel-mode")}
      </div>`;
  } else if (offer?.kind === "event") {
    body = `<p class="meta room-line">${roomLine(house, run, offer)}</p>
      <div class="list ${offer.options.length > 3 ? "list--compact" : ""}">${offer.options.map((o, i) => roomOption(house, run, offer, o, i, offer.options.length > 3)).join("")}</div>
      <div class="row">${btn("Leave", "skip")}</div>`;
  } else if (offer) {
    let first = true;
    const cards = offer.panes
      .map((pane, i) => {
        const where = placement(house.heirloom, pane);
        if (where === "full") return "";
        const verb = where === "deepen" ? "Deepen" : where === "fill" ? "Set" : "Break a pane";
        const fallback = first ? "data-default" : "";
        first = false;
        // A boss's own pane is a relic: only a boss gives one, so it is drawn as the prize it is.
        const relic = PANES[pane.id].kind === "earned";
        return `<button type="button" class="card card--offer ${PANES[pane.id].kind === "cursed" ? "card--cursed" : ""} ${relic ? "card--relic" : ""}" data-action="take" data-index="${i}" ${fallback}>
          ${keyHint(i)}${relic ? `<span class="relic-tag">Boss relic</span>` : ""}${offerBody(house, run, pane)}<span class="verb">${verb}</span>
        </button>`;
      })
      .join("");
    body = `<div class="list">${cards}</div>
      <div class="row">
        ${offer.kind === "altar" && cursed.length ? btn("Lift a curse", "start-cleanse") : ""}
        ${btn("Walk on", "skip")}
      </div>`;
  }

  return `${rail(house, railView, run.heir.classId, !mode, mode ? "" : view.below)}
  <main class="column ${view.fresh !== undefined ? "is-forging" : ""}">
    <header class="head">
      <h2 class="heading">${heading}</h2>
      ${btn(iconSvg("pause"), "open-pause", "", 'aria-label="Menu"')}
    </header>
    ${body}
  </main>`;
}

/* ── grave ──────────────────────────────────────────────────────────────── */

export interface GraveView {
  bearer: Bearer;
  theft?: Theft;
  /** Stolen panes that fell off the thief list with this death: gone for good. */
  lost?: Theft[];
  /** A second pane taken by a boss under the vow of the Grasp. */
  also?: Theft;
  /** The heirloom became whole with this win, or a vow was kept by it. */
  fused?: boolean;
  kept?: number;
  selected?: number;
  /** What the window did in the heir's last fight. */
  below?: string;
}

/** The age just ended, written out as a line of names: every heir who carried the heirloom through it, the last in gold. */
export function chronicle(house: House): string {
  const log = house.log ?? [];
  const last = log[log.length - 1];
  if (!last?.won) return "";
  const line = log.filter((n) => n.age === last.age && (n.vow ?? 0) === (last.vow ?? 0) && n.name);
  if (line.length < 2) return "";
  const names = line.slice(-14).map((n, i, all) => (i === all.length - 1 ? `<b>${esc(styled(n.name!, n))}</b>` : esc(n.name!)));
  return `<div class="chronicle"><span class="chronicle-title">The line of the ${ordinal(last.age)} age</span><p>${line.length > 14 ? "… " : ""}${names.join(" · ")}</p></div>`;
}

/** The next vow, offered once the heirloom is whole: a name, its rule, and the button that swears it. */
function vowOffer(house: House, cls = "btn--primary"): string {
  const n = nextVow(house);
  if (!n) return "";
  const vow = VOWS[n - 1]!;
  return `<div class="card card--offer card--static card--vow">
      <span class="gem vow-numeral" aria-hidden="true">${NUMERAL[n]}</span>
      <span class="grow">
        <span class="name">${vowName(n)}</span>
        <span class="line">${vow.line}${n > 1 ? " Earlier vows still hold." : ""}</span>
      </span>
    </div>
    <div class="row">${btn(`Swear vow ${NUMERAL[n]}`, "swear", `btn--big ${cls}`)}</div>`;
}

/** What the grave says when a curse breaks: whole for the first time, a vow kept, or simply the next age. */
function wonLines(house: House, view: GraveView): string {
  if (view.fused) {
    return `<p class="meta">Its five panes fuse into a rose window. They are hallowed: while all five are set, they fire a tier deeper.</p>
      <p class="meta">You may swear a vow and climb the five ages again under a harder rule, or play on.</p>`;
  }
  if (view.kept) return `<p class="meta">${vowName(view.kept)} is kept, and etched on the frame.</p>`;
  const worn = (house.worn ?? []).map((id) => PANES[id].name);
  const rule = ageRule(house);
  const dull = worn.length
    ? ` Its foes know your deepest glass: ${worn.join(", ")} ${worn.length === 1 ? "fires" : "fire"} ${dullBy(house) > 1 ? "two tiers" : "a tier"} lower until it falls.`
    : "";
  return `${rule ? `<p class="meta age-begins"><strong>${rule.name} begins.</strong> ${rule.line}</p>` : ""}<p class="meta">${rule ? "" : `Age ${house.age} begins.`}${dull}</p>`;
}

export function graveScreen(house: House, view: GraveView): string {
  const { bearer, theft } = view;
  const gone = (view.lost ?? [])
    .map(
      (t) => `<div class="card card--offer card--static card--lost">
        <span class="gem">${iconSvg(t.pane.id)}</span>
        <span class="grow">
          <span class="name">${PANES[t.pane.id].name} is lost for good</span>
          <span class="line">${mid(t.foeName)} kept it too long.</span>
        </span>
      </div>`
    )
    .join("");
  const lost = theft
    ? `<div class="card card--offer card--static card--thief">
        <span class="gem">${iconSvg(theft.pane.id)}</span>
        <span class="grow">
          <span class="name">${esc(theft.foeName)} took ${PANES[theft.pane.id].name}</span>
          <span class="line">Win it back ${isBossFloor(theft.floor) ? "on" : "from"} floor ${theft.floor}.</span>
        </span>
      </div>`
    : "";
  const also = view.also
    ? `<div class="card card--offer card--static card--thief">
        <span class="gem">${iconSvg(view.also.pane.id)}</span>
        <span class="grow">
          <span class="name">${esc(view.also.foeName)} took ${PANES[view.also.pane.id].name} too</span>
          <span class="line">The Grasp: win it back on floor ${view.also.floor}.</span>
        </span>
      </div>`
    : "";
  return `${rail(house, { selected: view.selected, fusing: view.fused }, bearer.classId, true, view.below)}
  <main class="column">
    <header class="head"><h2 class="heading">${bearer.won ? (view.fused ? "The heirloom is whole" : view.kept ? "The vow is kept" : "The curse is broken") : `${esc(bearer.name)} has fallen`}</h2></header>
    <p class="meta">${bearer.won ? `${esc(bearer.name)} carried it to the top.` : `Floor ${bearer.floor}, to ${mid(bearer.fellTo)}.`}</p>
    ${bearer.won ? chronicle(house) + wonLines(house, view) : lost + also + gone}
    ${bearer.won ? vowOffer(house) : ""}
    <div class="row">
      ${btn(bearer.won ? (nextVow(house) ? "Play on" : "Next age") : "Next heir", "next-heir", `btn--big ${bearer.won && nextVow(house) ? "" : "btn--primary"}`, "data-default")}
      ${btn("Legend card", "legend")}
    </div>
  </main>`;
}

/* ── dialogs ────────────────────────────────────────────────────────────── */

export function pauseModal(opts: {
  inRun: boolean;
  onTitle: boolean;
  musicVol: number;
  sfxVol: number;
  quality: "low" | "med" | "high";
  reducedMotion: boolean;
  lessons: boolean;
  style: StyleId;
}): string {
  const volume = (label: string, id: string, v: number) => `
    <div class="setting"><span>${label}</span><div class="row">
      ${btn("−", `vol-${id}-down`, "", `aria-label="${label} quieter"`)}
      <b>${Math.round(v * 100)}</b>
      ${btn("+", `vol-${id}-up`, "", `aria-label="${label} louder"`)}
    </div></div>`;
  return `<div class="modal"><div class="panel panel--modal" role="dialog" aria-modal="true" aria-label="${opts.onTitle ? "Settings" : "Paused"}">
    <h2 class="heading">${opts.onTitle ? "Settings" : "Paused"}</h2>
    ${volume("Music", "music", opts.musicVol)}
    ${volume("Sound", "sfx", opts.sfxVol)}
    <div class="setting"><span>Quality</span>${btn(opts.quality, "cycle-quality", "btn--cap")}</div>
    <div class="setting"><span>First-time lessons</span>${btn(opts.lessons ? "On" : "Off", "toggle-lessons")}</div>
    <div class="setting"><span>Reduced motion and flashes</span>${btn(opts.reducedMotion ? "On" : "Off", "toggle-reduced-motion")}</div>
    <div class="row row--end">
      ${btn("Dynasty", "open-gallery")}
      ${btn("Run log", "open-log")}
      ${btn("Save code", "open-code")}
      ${btn(opts.onTitle ? "Close" : "Resume", "resume", "btn--primary", "data-default")}
      ${opts.inRun ? btn("Abandon heir", "ask-abandon", "btn--danger") : ""}
      ${opts.onTitle ? "" : btn("Title", "to-title")}
    </div>
  </div></div>`;
}

/* ── the dynasty ────────────────────────────────────────────────────────── */

/** A run note's panes back as glass: `keen2*1` is Keen at tier II with one boss etched on it. */
function notedWindow(note: RunNote): Heirloom {
  const panes: Pane[] = note.panes.flatMap((token, i) => {
    const m = /^([a-z]+)(\d)/.exec(token);
    if (!m || !(m[1]! in PANES)) return [];
    return [{ id: m[1] as PaneId, tier: Number(m[2]) as Pane["tier"], slot: note.slots?.[i] ?? i, by: "", floor: 0, generation: 0 }];
  });
  return { name: "", panes, kills: 0, bossKills: 0 };
}

/** The window as each heir left it, newest first: the house's history read off its glass. */
export function galleryModal(house: House): string {
  const log = house.log ?? [];
  const names = new Map(house.fallen.map((b) => [b.generation, b.name]));
  const ages = log.filter((n) => n.won).length;
  // The lineage, one branch per age (and vow), newest branch first; within a branch, heirs in the order they climbed.
  const branches: RunNote[][] = [];
  for (const n of log) {
    const last = branches[branches.length - 1];
    const head = last?.[0];
    if (last && head && head.age === n.age && (head.vow ?? 0) === (n.vow ?? 0) && !last[last.length - 1]!.won) last.push(n);
    else branches.push([n]);
  }
  const card = (n: RunNote) => {
    const name = n.name ?? names.get(n.generation) ?? `Heir ${n.generation}`;
    const title = epithet(n);
    const end = n.won ? `<span class="won">Broke the curse</span>` : `Fell on floor ${n.floor}${n.fellTo ? `, to ${mid(n.fellTo)}` : ""}`;
    return `<li class="gallery-card ${n.won ? "is-won" : ""} ${title ? "has-epithet" : ""}">
        ${windowHtml(notedWindow(n), { inert: true })}
        <span class="name">${esc(name)}</span>
        ${title ? `<span class="epithet">${title}</span>` : ""}
        <span class="class-name">${CLASSES[n.classId].name}</span>
        <span class="line">${end}</span>
        <span class="muted">The ${ordinal(n.generation)} heir</span>
      </li>`;
  };
  const tree = [...branches]
    .reverse()
    .map((branch) => {
      const head = branch[0]!;
      const last = branch[branch.length - 1]!;
      const by = last.won ? `broken by ${esc(styled(last.name ?? names.get(last.generation) ?? "an heir", last))}` : "unbroken";
      return `<section class="branch">
        <h3 class="branch-title">The ${ordinal(head.age)} age${head.vow ? `, under vow ${NUMERAL[head.vow]}` : ""} <span class="muted">· ${branch.length} ${branch.length === 1 ? "heir" : "heirs"}, ${by}</span></h3>
        <ol class="gallery">${branch.map(card).join("")}</ol>
      </section>`;
    })
    .join("");
  const etched = house.heirloom.panes.filter((p) => p.titles?.length);
  const glass = etched.length
    ? `<p class="meta gallery-etched">${etched.map((p) => `${iconSvg(p.id)} ${PANES[p.id].name}: ${p.titles!.map((t) => TITLES[t].name).join(", ")}`).join(" · ")}</p>`
    : "";
  return `<div class="modal"><div class="panel panel--modal panel--gallery" role="dialog" aria-modal="true" aria-label="The dynasty">
    <header class="head"><div class="gallery-house">${crestSvg(house, "crest crest--gallery")}<h2 class="heading">The dynasty</h2></div><div class="row">${btn("Legend card", "legend")}${btn("Close", "close-gallery", "btn--primary", "data-default")}</div></header>
    <p class="meta">${esc(house.heirloom.name)}: ${house.generation - 1} ${house.generation - 1 === 1 ? "heir" : "heirs"}, ${ages} ${ages === 1 ? "age" : "ages"} broken, deepest floor ${house.deepestFloor}.</p>
    ${glass}
    ${tree || `<p class="muted">No heir has carried it yet.</p>`}
  </div></div>`;
}

/** What a playtest looked like, as text to select and paste. */
export function logModal(text: string): string {
  return `<div class="modal"><div class="panel panel--modal panel--log" role="dialog" aria-modal="true" aria-label="Run log">
    <textarea class="log" readonly spellcheck="false" aria-label="Run log">${esc(text)}</textarea>
    <div class="row row--end">${btn("Copy", "copy-log")}${btn("Close", "close-log", "btn--primary", "data-default")}</div>
  </div></div>`;
}

/** The whole house as text to keep, and a box to paste one back into. */
export function codeModal(code: string, note: string): string {
  return `<div class="modal"><div class="panel panel--modal panel--log" role="dialog" aria-modal="true" aria-label="Save code">
    <textarea class="log" id="save-code" spellcheck="false" aria-label="Save code">${esc(code)}</textarea>
    ${note ? `<p class="meta">${esc(note)}</p>` : ""}
    <div class="row row--end">${btn("Copy", "copy-code")}${btn("Load", "load-code")}${btn("Close", "close-code", "btn--primary", "data-default")}</div>
  </div></div>`;
}

export function confirmModal(title: string, line: string, yes: string, action: string): string {
  return `<div class="modal"><div class="panel panel--modal" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
    <h2 class="heading">${esc(title)}</h2>
    <p>${esc(line)}</p>
    <div class="row row--end">
      ${btn("Keep", "cancel-confirm", "btn--primary", "data-default")}
      ${btn(yes, action, "btn--danger")}
    </div>
  </div></div>`;
}

export function legendModal(url: string, name: string): string {
  // Embedded pages often block downloads, so offer the button only where it works.
  const save =
    window.self === window.top
      ? `<a class="btn" href="${url}" download="${esc(name.replace(/[^a-z0-9]+/gi, "-"))}.png"><span>Save image</span></a>`
      : "";
  return `<div class="modal"><div class="panel panel--modal panel--legend" role="dialog" aria-modal="true" aria-label="Legend card">
    <img src="${url}" alt="Legend card for ${esc(name)}">
    <div class="row row--end">${save}${btn("Close", "close-legend", "btn--primary", "data-default")}</div>
  </div></div>`;
}
