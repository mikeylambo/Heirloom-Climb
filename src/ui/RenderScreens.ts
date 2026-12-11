import { portraitUrl } from "../art/figures/paint";
import { heirloomWindowUrl } from "../art/glassArt";
import type { StyleId } from "../stage/types";
import { CLASSES, STANCE_LIST } from "../sim/data/classes";
import { AWAKENINGS, CURSES, TITLES } from "../sim/data/cursesTitles";
import { BLOODLINES, MARRIAGE_HOUSE_LIST, RENOWN_UNLOCKS } from "../sim/data/dynasty";
import { EFFECT_LABELS } from "../sim/data/items";
import { canBuyUnlock } from "../sim/dynasty";
import {
  computeHeirloomStats,
  describeCurseSummary,
  getHeirloomDisplayName,
  itemEffects,
  previewReforge,
  traitSockets
} from "../sim/heirloom";
import type { BattleSession } from "../sim/combat";
import type {
  ActiveRunState,
  DynastySave,
  HeirCandidate,
  HeirloomItem,
  ItemEffect,
  ItemSlot,
  LootOption,
  MarriageHouseId,
  RouteChoiceRow,
  StatBlock
} from "../sim/types";
import { iconSvg } from "./icons";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const STAT_NAMES: [keyof StatBlock, string][] = [
  ["pow", "Power"],
  ["vit", "Vitality"],
  ["spd", "Speed"],
  ["def", "Defence"],
  ["crit", "Crit"],
  ["res", "Resist"]
];

function stats(block: Partial<StatBlock>, signed = true): string {
  return STAT_NAMES.filter(([k]) => block[k])
    .map(([k, label]) => `<span class="stat">${label} <b>${signed && block[k]! > 0 ? "+" : ""}${block[k]}</b></span>`)
    .join("");
}

const effectLabel = (effect: ItemEffect): string => EFFECT_LABELS[effect.id](effect.value);

const tag = (text: string, tone = ""): string => `<span class="tag ${tone}">${esc(text)}</span>`;

function itemTags(item: HeirloomItem): string {
  return [
    ...itemEffects(item).map((t) => tag(effectLabel(t), "tag--trait")),
    item.awakening ? tag(AWAKENINGS[item.awakening].name, "tag--gold") : "",
    ...describeCurseSummary(item).map((c) => tag(c, "tag--curse")),
    item.sanctifiedCount > 0 ? tag(`Sanctified ${item.sanctifiedCount}`, "tag--gold") : ""
  ].join("");
}

const count = (n: number, word: string): string => `${n} ${n === 1 ? word : `${word}s`}`;

function history(item: HeirloomItem): string {
  const forged = item.forgings?.length ?? 0;
  return [
    count(item.bearers.length, "bearer"),
    count(item.kills, "kill"),
    `${(item.traits ?? []).length}/${traitSockets(item)} traits`,
    forged ? `reforged ${forged}×` : "",
    item.titles.map((t) => TITLES[t]?.label ?? t).join(", ")
  ]
    .filter(Boolean)
    .join(", ");
}

function relicBlock(item: HeirloomItem): string {
  return `
    <img class="window" src="${heirloomWindowUrl(item)}" alt="" />
    <div class="grow">
      <div class="name">${esc(getHeirloomDisplayName(item))}</div>
      <div class="stats">${stats(computeHeirloomStats(item))}</div>
      <div class="tags">${itemTags(item)}</div>
      <div class="muted">${esc(history(item))}</div>
    </div>`;
}

function btn(label: string, action: string, extra = "", attrs = ""): string {
  return `<button class="btn ${extra}" data-action="${action}" ${attrs}><span>${label}</span></button>`;
}

export function styleSwitch(style: StyleId): string {
  const option = (id: StyleId, label: string) =>
    btn(label, "set-style", style === id ? "is-on" : "", `data-style-id="${id}" aria-pressed="${style === id}"`);
  return `<div class="switch" role="group" aria-label="Visual style">${option("ink", "Cut ink")}${option("glass", "Glass HD-2D")}</div>`;
}

export function renderTitleScreen(save: DynastySave, confirmReset: boolean, style: StyleId): string {
  const hasHistory = save.roster.length > 0 || save.generation > 1;
  const nemesis = save.nemeses[0];
  return `
    <div class="title">
      <h1 class="logo">Heirloom<br />Climb</h1>
      <p class="tagline">Every heir dies. Every heirloom remembers.</p>
      ${
        hasHistory
          ? `<div class="tags">${tag(`Generation ${save.generation}`, "tag--gold")}${tag(`Deepest floor ${save.deepestFloor}`)}${tag(`${save.renown} renown`)}${
              nemesis ? tag(`Nemesis: ${nemesis.name}`, "tag--curse") : ""
            }</div>`
          : ""
      }
      ${
        confirmReset
          ? `<div class="panel confirm">
              <div class="name">Erase this house and everything it owns?</div>
              <div class="row">${btn("Erase", "confirm-reset-yes", "btn--danger")}${btn("Cancel", "confirm-reset-no")}</div>
            </div>`
          : `<div class="row">
              ${btn(hasHistory ? "Continue" : "Begin", "enter-hall", "btn--primary btn--big")}
              ${hasHistory ? btn("New house", "request-reset") : ""}
              ${btn("Settings", "open-settings")}
            </div>`
      }
      ${styleSwitch(style)}
    </div>`;
}

function head(title: string, meta: string, actions: string): string {
  return `
    <header class="head">
      <div>
        <h2 class="heading">${title}</h2>
        <div class="meta">${meta}</div>
      </div>
      <div class="row">${actions}</div>
    </header>`;
}

export function renderVaneHallScreen(save: DynastySave, selectedVaultId: string, style: StyleId): string {
  const fallen = [...save.roster].reverse().slice(0, 6);
  const selected = save.vault.find((v) => v.id === selectedVaultId) ?? save.vault[0]!;
  const nemesis = save.nemeses[0];
  return `
    <div class="column">
      ${head(
        "Vane Hall",
        `Generation ${save.generation}, deepest floor ${save.deepestFloor}, ${save.renown} renown`,
        `${btn("Choose heir", "start-delve", "btn--primary btn--big")}`
      )}
      <div class="row">
        ${btn("Renown", "open-renown")}${btn("Family", "open-tree")}
        ${btn(`${iconSvg("card")} Legend card`, "export-legend", "", `data-id="${esc(selected.id)}"`)}
        ${btn("Title", "back-title")}
      </div>
      <div class="list">
        ${save.vault
          .map(
            (item) => `
          <button class="card card--item ${item.id === selected.id ? "is-on" : ""}" data-action="select-vault" data-id="${esc(item.id)}">
            ${relicBlock(item)}
          </button>`
          )
          .join("")}
      </div>
      ${
        fallen.length
          ? `<div class="subhead"><span>The fallen</span>${nemesis ? tag(`${nemesis.isRival ? "Rival" : "Nemesis"}: ${nemesis.name}`, "tag--curse") : ""}</div>
             <div class="fallen">
              ${fallen
                .map(
                  (h) => `
                <figure>
                  <img class="portrait ${h.brokeCurse ? "" : "portrait--fallen"}" src="${portraitUrl(CLASSES[h.classId].spriteKey, style)}" alt="" />
                  <figcaption><b>${esc(h.name)}</b><span>Floor ${h.deepestFloor}, ${esc(h.fellTo)}</span></figcaption>
                </figure>`
                )
                .join("")}
             </div>`
          : ""
      }
    </div>`;
}

export function renderRenownShopScreen(save: DynastySave): string {
  return `
    <div class="sheet">
      ${head("Renown", `${save.renown} to spend`, btn("Back", "back-hall"))}
      <div class="grid">
        ${RENOWN_UNLOCKS.map((u) => {
          const owned = save.unlocks.includes(u.id);
          const disabled = owned || !canBuyUnlock(save, u.id);
          return `
            <button class="card ${owned ? "is-owned" : ""}" data-action="buy-unlock" data-id="${u.id}" ${disabled ? 'aria-disabled="true"' : ""}>
              <div class="name">${esc(u.name)}</div>
              <div>${esc(u.summary)}</div>
              ${tag(owned ? "Owned" : `${u.cost} renown`, owned ? "tag--gold" : "")}
            </button>`;
        }).join("")}
      </div>
    </div>`;
}

export function renderFamilyTreeScreen(save: DynastySave, style: StyleId): string {
  const ordered = [...save.roster].reverse();
  return `
    <div class="sheet">
      ${head("Family", `${save.roster.length} heirs, ${save.cursesBroken} curses broken`, btn("Back", "back-hall"))}
      <div class="list">
        ${
          ordered.length === 0
            ? `<div class="panel muted">No heirs have fallen yet.</div>`
            : ordered
                .map(
                  (h) => `
          <div class="panel line">
            <img class="portrait ${h.brokeCurse ? "" : "portrait--fallen"}" src="${portraitUrl(CLASSES[h.classId].spriteKey, style)}" alt="" />
            <div class="grow">
              <div class="name">${esc(h.name)}</div>
              <div class="muted">Generation ${h.generation} ${esc(CLASSES[h.classId].name)}, ${esc(BLOODLINES[h.bloodline].name)}${h.inheritedFrom ? ` from ${esc(h.inheritedFrom)}` : ""}</div>
              <div class="muted">Floor ${h.deepestFloor}, ${h.kills} kills, ${esc(h.fellTo)}${h.heirloomPassedName ? `. Passed on ${esc(h.heirloomPassedName)}` : ""}</div>
            </div>
            ${tag(`+${h.renownEarned} renown`, "tag--gold")}
          </div>`
                )
                .join("")
        }
      </div>
    </div>`;
}

export function renderMarriageScreen(save: DynastySave): string {
  return `
    <div class="sheet">
      ${head("Choose a union", `Generation ${save.generation}`, btn("Back", "back-hall"))}
      <div class="grid">
        ${MARRIAGE_HOUSE_LIST.map(
          (house, i) => `
          <button class="card" data-action="pick-marriage" data-id="${house.id}">
            <span class="key">${i + 1}</span>
            ${iconSvg(house.crest)}
            <div class="name">${esc(house.name)}</div>
            <div>${esc(house.summary)}</div>
          </button>`
        ).join("")}
      </div>
    </div>`;
}

export function renderHeirSelectScreen(
  save: DynastySave,
  candidates: HeirCandidate[],
  carried: HeirloomItem,
  canReroll: boolean,
  style: StyleId,
  marriageHouse?: MarriageHouseId
): string {
  const house = MARRIAGE_HOUSE_LIST.find((h) => h.id === marriageHouse);
  return `
    <div class="sheet">
      ${head(
        "Choose an heir",
        `Inherits ${esc(getHeirloomDisplayName(carried))}${house ? `. Union with ${esc(house.name)}` : ""}`,
        `${canReroll ? btn("Reroll", "reroll-heirs") : ""}${btn("Back", "back-hall")}`
      )}
      <div class="grid grid--heirs">
        ${candidates
          .map((c, i) => {
            const cls = CLASSES[c.classId];
            const blood = BLOODLINES[c.bloodline];
            return `
            <button class="card card--heir" data-action="pick-heir" data-index="${i}">
              <span class="key">${i + 1}</span>
              <img class="portrait portrait--big" src="${portraitUrl(cls.spriteKey, style)}" alt="" />
              <div class="name">${esc(c.name)}</div>
              <div class="class-name">${esc(cls.name)}</div>
              <div class="stats">${stats(c.baseStats, false)}</div>
              <div><b>${esc(cls.passiveName)}.</b> ${esc(cls.passiveSummary)}</div>
              <div class="muted">${esc(blood.name)}${c.inheritedFrom ? ` from ${esc(c.inheritedFrom)}` : ""}. ${esc(blood.summary)}</div>
            </button>`;
          })
          .join("")}
      </div>
    </div>`;
}

const NODE_ICONS: Record<string, string> = {
  crypt: "skull",
  ossuary: "crown",
  shrine: "flame",
  reliquary: "charm",
  cursed_altar: "sigil",
  boss: "crown"
};

export function renderRouteMapScreen(run: ActiveRunState, rows: RouteChoiceRow[]): string {
  const current = rows[0]!;
  return `
    <div class="column">
      ${head(
        `Floor ${run.floor}`,
        `${esc(run.heir.name)}, ${esc(CLASSES[run.heir.classId].name)}. ${run.hp} / ${run.maxHp} health, ${count(run.forgesLeft, "forge")}`,
        btn(iconSvg("pause"), "open-pause", "", 'aria-label="Pause"')
      )}
      <div class="list">
        ${current.nodes
          .map(
            (node, i) => `
          <button class="card card--route card--${node.type}" data-action="pick-route" data-index="${i}">
            <span class="key">${i + 1}</span>
            <span class="route-icon">${iconSvg(NODE_ICONS[node.type] ?? "skull")}</span>
            <div class="grow">
              <div class="name">${esc(node.label)}</div>
              <div>${esc(node.rewardHint)}</div>
              ${node.enemyPreview.length ? `<div class="muted">${esc(node.enemyPreview.join(", "))}</div>` : ""}
            </div>
          </button>`
          )
          .join("")}
      </div>
      <div class="ahead">
        ${rows
          .slice(1)
          .map((r) => `<div><b>Floor ${r.floor}</b><span>${r.nodes.map((n) => `${iconSvg(NODE_ICONS[n.type] ?? "skull")} ${esc(n.label)}`).join(" ")}</span></div>`)
          .join("")}
      </div>
      <div class="stances" role="group" aria-label="Stance">
        ${STANCE_LIST.map(
          (s) => `
          <button class="btn btn--stance ${run.stance === s.id ? "is-on" : ""}" data-action="pick-stance" data-id="${s.id}" aria-pressed="${run.stance === s.id}">
            <span>${iconSvg(s.badge)} ${esc(s.name)}</span>
            <small>${esc(s.summary)}</small>
          </button>`
        ).join("")}
      </div>
    </div>`;
}

/** Segmented bar; the break between lit and dark is a crack. */
function bar(pct: number, cls: string, segments = 0): string {
  return `<div class="bar ${cls}" ${segments ? `style="--segments:${segments}"` : ""}><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%"></i></div>`;
}

export function renderBattleHud(
  run: ActiveRunState,
  session: BattleSession,
  speedMult: number,
  style: StyleId,
  bannerText?: string
): string {
  const hero = session.hero;
  const boss = session.enemies.find((e) => e.isBoss);
  const nemesis = session.enemies.find((e) => e.isNemesis);
  const weapon = run.weapon;
  const relic = run.relic;
  const charms = Array.from({ length: 3 }, (_, i) => {
    const c = run.charms[i];
    return c
      ? `<span class="charm" title="${esc(c.name)}: ${esc(c.summary)}">${iconSvg(c.icon)}</span>`
      : `<span class="charm charm--empty"></span>`;
  }).join("");

  return `
    <div class="hud">
      <div class="hud-floor">Floor ${session.floor}</div>
      ${
        boss
          ? `<div class="hud-boss">
              <div class="name">${esc(boss.name)}</div>
              ${bar((boss.hp / boss.maxHp) * 100, "bar--boss", 22)}
            </div>`
          : ""
      }
      ${nemesis && !boss ? `<div class="hud-boss"><div class="name">${esc(nemesis.name)}</div></div>` : ""}
      <div class="hud-controls">
        ${btn(style === "ink" ? "Glass" : "Ink", "toggle-style", "", 'aria-label="Switch visual style"')}
        ${btn(`${speedMult}×`, "cycle-speed", "", 'aria-label="Battle speed"')}
        ${btn(iconSvg("pause"), "open-pause", "", 'aria-label="Pause"')}
      </div>
      ${bannerText ? `<div class="banner"><span>${esc(bannerText)}</span></div>` : ""}
      <div class="hud-deck">
        <div class="hud-hero">
          <div class="hp"><b>${hero.hp}</b><span>/ ${hero.maxHp}${hero.guardShield > 0 ? ` <em>+${hero.guardShield}</em>` : ""}</span></div>
          ${bar((hero.hp / hero.maxHp) * 100, (hero.hp / hero.maxHp) > 0.3 ? "bar--hp" : "bar--hp bar--low")}
          ${bar(hero.atb * 100, "bar--atb")}
          <div class="who">${esc(run.heir.name)}, ${esc(CLASSES[run.heir.classId].name)}</div>
        </div>
        <div class="hud-heirlooms">
          <div class="hud-item">
            <img class="window" src="${heirloomWindowUrl(weapon)}" alt="" />
            <div>
              <div class="name">${esc(getHeirloomDisplayName(weapon))}</div>
              <div class="tags">${itemTags(weapon)}</div>
            </div>
          </div>
          <div class="hud-item hud-item--relic">
            <img class="window" src="${heirloomWindowUrl(relic)}" alt="" />
            <div>
              <div class="name">${esc(getHeirloomDisplayName(relic))}</div>
              <div class="tags">${itemTags(relic)}</div>
            </div>
          </div>
        </div>
        <div class="hud-charms">${charms}</div>
      </div>
    </div>`;
}

/** What melting `material` into `target` would change. */
function reforgePreview(target: HeirloomItem, material: HeirloomItem): string {
  const preview = previewReforge(target, material);
  return `
    <div class="muted">Into ${esc(getHeirloomDisplayName(target))}</div>
    <div class="stats">${stats(preview.gains)}</div>
    <div class="tags">
      ${preview.trait ? tag(`${preview.deepensTrait ? "Deepens" : "Gains"} ${effectLabel(preview.trait)}`, "tag--trait") : ""}
      ${preview.displaced ? tag(`Loses ${effectLabel(preview.displaced)}`, "tag--curse") : ""}
      ${preview.curses.map((id) => tag(`Curse: ${CURSES[id].name}`, "tag--curse")).join("")}
    </div>`;
}

const VERBS: Record<LootOption["kind"], string> = {
  item: "Reforge",
  charm: "Take",
  dark_pact: "Accept",
  keep: "Rest",
  purify: "Purify",
  embrace: "Embrace",
  heal: "Heal"
};

export function renderNodeChoiceScreen(
  run: ActiveRunState,
  headerTitle: string,
  options: LootOption[],
  forged: boolean
): string {
  const canForge = options.some((o) => o.item);
  return `
    <div class="column ${forged ? "is-forging" : ""}">
      ${head(
        esc(canForge ? "Reforge" : headerTitle),
        `${count(run.forgesLeft, "forge")} left, ${run.hp} / ${run.maxHp} health`,
        btn(iconSvg("pause"), "open-pause", "", 'aria-label="Pause"')
      )}
      <div class="list">
        ${options
          .map(
            (opt, i) => `
          <button class="card card--loot ${opt.cursed ? "card--cursed" : ""}" data-action="pick-loot" data-index="${i}">
            <span class="key">${i + 1}</span>
            <span class="route-icon">${iconSvg(opt.badge)}</span>
            <div class="grow">
              <div class="name">${esc(opt.title)}</div>
              ${opt.item ? reforgePreview(opt.item.slot === "weapon" ? run.weapon : run.relic, opt.item) : `<div>${esc(opt.subtitle)}</div>`}
            </div>
            <span class="verb">${VERBS[opt.kind]}</span>
          </button>`
          )
          .join("")}
      </div>
    </div>`;
}

export function renderGravestoneScreen(
  run: ActiveRunState,
  killerName: string,
  chosenSlot: ItemSlot | null,
  deepenedNote?: string
): string {
  return `
    <div class="column">
      ${head(
        `${esc(run.heir.name)} has fallen`,
        `Floor ${run.floor}, to ${esc(killerName)}, after ${count(run.kills, "kill")}. Choose what the house keeps.`,
        ""
      )}
      <div class="list">
        ${(["weapon", "relic"] as const)
          .map((slot, i) => {
            const item = slot === "weapon" ? run.weapon : run.relic;
            const state = chosenSlot === null ? "" : chosenSlot === slot ? "is-on" : "is-lost";
            return `
            <button class="card card--item ${state}" data-action="choose-heirloom" data-slot="${slot}">
              <span class="key">${i + 1}</span>
              ${relicBlock(item)}
            </button>`;
          })
          .join("")}
      </div>
      ${
        chosenSlot
          ? `${deepenedNote ? `<div class="panel">${esc(deepenedNote)}</div>` : ""}
             <div class="row">
              ${btn("Pass it on", "finish-gravestone", "btn--primary btn--big")}
              ${btn(`${iconSvg("card")} Legend card`, "export-gravestone-card")}
             </div>`
          : ""
      }
    </div>`;
}

export function renderEndingScreen(save: DynastySave, victorName: string, heirloom: HeirloomItem): string {
  return `
    <div class="column">
      <h1 class="logo">The curse<br />is broken</h1>
      <div class="panel">${esc(victorName)} slew the Heart of the Crypt carrying ${esc(getHeirloomDisplayName(heirloom))}.</div>
      <div class="card card--item">${relicBlock(heirloom)}</div>
      <div class="tags">${save.roster.slice(-8).map((r) => tag(`${r.name}, floor ${r.deepestFloor}`)).join("")}</div>
      <div class="row">
        ${btn("Next age", "begin-next-age", "btn--primary btn--big")}
        ${btn(`${iconSvg("card")} Legend card`, "export-legend", "", `data-id="${esc(heirloom.id)}"`)}
      </div>
    </div>`;
}

export function renderPauseModal(opts: {
  inRun: boolean;
  musicVol: number;
  sfxVol: number;
  quality: "low" | "med" | "high";
  reducedMotion: boolean;
  style: StyleId;
}): string {
  const volume = (label: string, id: string, v: number) => `
    <div class="setting">
      <span>${label} ${Math.round(v * 100)}%</span>
      <div class="row">${btn("−", `vol-${id}-down`, "", `aria-label="${label} down"`)}${btn("+", `vol-${id}-up`, "", `aria-label="${label} up"`)}</div>
    </div>`;
  return `
    <div class="modal">
      <div class="panel panel--modal">
        <h2 class="heading">${opts.inRun ? "Paused" : "Settings"}</h2>
        ${volume("Music", "music", opts.musicVol)}
        ${volume("Sound", "sfx", opts.sfxVol)}
        <div class="setting"><span>Quality</span>${btn(opts.quality, "cycle-quality", "btn--cap")}</div>
        <div class="setting"><span>Reduced motion and flashes</span>${btn(opts.reducedMotion ? "On" : "Off", "toggle-reduced-motion")}</div>
        <div class="setting"><span>Style</span>${styleSwitch(opts.style)}</div>
        <div class="row row--end">
          ${btn("Resume", "resume-game", "btn--primary")}
          ${opts.inRun ? btn("Abandon run", "abandon-run", "btn--danger") : ""}
          ${btn("Title", "return-title")}
        </div>
      </div>
    </div>`;
}

export function renderLegendModal(url: string, name: string): string {
  // Embedded pages often block downloads, so offer the button only where it works.
  const canSave = window.self === window.top;
  const save = canSave
    ? `<a class="btn" href="${url}" download="${esc(name.replace(/[^a-z0-9]+/gi, "-"))}.png"><span>Save image</span></a>`
    : "";
  return `
    <div class="modal">
      <div class="panel panel--modal panel--legend">
        <img src="${url}" alt="Legend card for ${esc(name)}" />
        <div class="row row--end">
          ${save}
          ${btn("Close", "close-legend", "btn--primary")}
        </div>
      </div>
    </div>`;
}

export function renderTipBanner(tipText: string): string {
  return `
    <div class="tip">
      <span class="grow">${esc(tipText)}</span>
      ${btn("Got it", "dismiss-tip")}
    </div>`;
}
