import { spriteManifest } from "../art/SpriteManifest";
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
  RouteChoiceRow
} from "../sim/types";
import { iconSvg } from "./icons";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function statPillsHtml(stats: Partial<Record<"vit" | "pow" | "spd" | "def" | "crit" | "res", number>>): string {
  const entries: [string, number | undefined][] = [
    ["POW", stats.pow],
    ["VIT", stats.vit],
    ["SPD", stats.spd],
    ["DEF", stats.def],
    ["CRIT", stats.crit],
    ["RES", stats.res]
  ];
  return entries
    .filter(([, v]) => v !== undefined && v !== 0)
    .map(([k, v]) => `<span class="stat-pill">${k} ${v! > 0 ? `+${v}` : v}</span>`)
    .join("");
}

function heirloomDetailsHtml(item: HeirloomItem, compact = false): string {
  const stats = computeHeirloomStats(item);
  const curses = describeCurseSummary(item);
  const aw = item.awakening ? AWAKENINGS[item.awakening] : null;
  const display = getHeirloomDisplayName(item);
  const color = item.awakening ? "var(--ff-gold)" : item.curses.length > 0 ? "var(--ff-violet)" : "#fff";

  return `
    <div class="row row--between" style="gap:6px;align-items:flex-start">
      <div class="row" style="gap:6px;min-width:0;flex:1">
        ${iconSvg(item.icon, color)}
        <strong style="color:${color};font-family:var(--font-serif);font-size:${compact ? "13px" : "15px"};line-height:1.2;word-break:break-word">${esc(display)}</strong>
      </div>
      <span class="ff-label" style="flex-shrink:0;white-space:nowrap">${esc(item.rarity)} ${esc(item.slot)}</span>
    </div>
    <div class="stat-pills">${statPillsHtml(stats)}</div>
    <div class="stat-pills">
      ${itemEffects(item)
        .map((t) => `<span class="stat-pill stat-pill--cyan">${esc(effectLabel(t))}</span>`)
        .join("")}
      ${aw ? `<span class="stat-pill stat-pill--gold">★ ${esc(aw.name)}</span>` : ""}
      ${curses.map((c) => `<span class="stat-pill stat-pill--curse">${esc(c)}</span>`).join("")}
      ${item.sanctifiedCount > 0 ? `<span class="stat-pill stat-pill--gold">Sanctified +${item.sanctifiedCount}</span>` : ""}
    </div>
    ${
      !compact
        ? `<div class="ff-label" style="margin-top:2px">
            ${item.kills} ${item.kills === 1 ? "kill" : "kills"} · ${item.bearers.length} ${item.bearers.length === 1 ? "bearer" : "bearers"} · ${(item.traits ?? []).length}/${traitSockets(item)} traits${
              (item.forgings ?? []).length > 0 ? ` · reforged ${item.forgings!.length}×` : ""
            }${
              item.titles.length > 0 ? ` · ${item.titles.map((t) => TITLES[t]?.label ?? t).join(", ")}` : ""
            }
          </div>`
        : ""
    }
  `;
}

function effectLabel(effect: ItemEffect): string {
  return EFFECT_LABELS[effect.id](effect.value);
}

/** What melting `material` into `target` would change. */
function reforgePreviewHtml(target: HeirloomItem, material: HeirloomItem): string {
  const preview = previewReforge(target, material);
  const trait = preview.trait
    ? `<span class="stat-pill stat-pill--cyan">${preview.deepensTrait ? "▲" : "+"} ${esc(effectLabel(preview.trait))}</span>`
    : "";
  const displaced = preview.displaced
    ? `<span class="stat-pill stat-pill--curse">− ${esc(effectLabel(preview.displaced))}</span>`
    : "";
  const curses = preview.curses
    .map((id) => `<span class="stat-pill stat-pill--curse">+ ${esc(CURSES[id].name)}</span>`)
    .join("");

  return `
    <div class="ff-label">Into ${esc(getHeirloomDisplayName(target))}</div>
    <div class="stat-pills">${statPillsHtml(preview.gains)}</div>
    <div class="stat-pills">${trait}${displaced}${curses}</div>
  `;
}

const HOUSE_VANE_EMBLEM = `
<svg class="title-emblem" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M32 4L54 14V31C54 45 44 55 32 60C20 55 10 45 10 31V14L32 4Z" fill="#111b44" stroke="#f5d061" stroke-width="2.5"/>
  <path d="M32 10L48 17.5V30.5C48 41.2 40.8 49.2 32 53.5C23.2 49.2 16 41.2 16 30.5V17.5L32 10Z" fill="none" stroke="rgba(245,208,97,0.45)" stroke-width="1.2"/>
  <path d="M32 15V47M22 25H42M27 42L32 47L37 42" stroke="#f5d061" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="32" cy="25" r="3.5" fill="#66f5ff"/>
</svg>`;

export function renderTitleScreen(save: DynastySave, confirmReset: boolean): string {
  const hasHistory = save.roster.length > 0 || save.generation > 1;
  const topNemesis = save.nemeses[0];

  return `
    <div class="title-stage">
      <div class="title-crest-wrap">
        ${HOUSE_VANE_EMBLEM}
        <div class="ff-label" style="color:var(--ff-gold);letter-spacing:0.24em">HOUSE VANE · DYNASTY AGE ${save.dynastyAge}</div>
        <h1 class="logo-main">HEIRLOOM CLIMB</h1>
        <p class="logo-sub">Every heir dies. Every heirloom remembers.</p>
      </div>

      <div class="ff-win ff-win--ornate title-dock">
        ${
          hasHistory
            ? `<div class="stat-pills" style="justify-content:center">
                <span class="stat-pill stat-pill--gold">Gen ${save.generation}</span>
                <span class="stat-pill">Deepest Fl.${save.deepestFloor} / 20</span>
                <span class="stat-pill stat-pill--cyan">${save.renown} Renown</span>
                ${save.cursesBroken > 0 ? `<span class="stat-pill stat-pill--gold">Curses Broken: ${save.cursesBroken}</span>` : ""}
                ${topNemesis ? `<span class="stat-pill stat-pill--curse">Nemesis: ${esc(topNemesis.name)}</span>` : ""}
              </div>`
            : ""
        }

        ${
          confirmReset
            ? `<div class="ff-win ff-win--cursed" style="padding:12px 16px;width:100%;text-align:center">
                <div style="margin-bottom:10px;font-weight:700;font-size:15px">Erase House Vane, Vault, and Family Tree?</div>
                <div class="row" style="justify-content:center">
                  <button class="ff-btn ff-btn--danger" data-action="confirm-reset-yes">Yes, New House (Y)</button>
                  <button class="ff-btn" data-action="confirm-reset-no">Cancel (N)</button>
                </div>
              </div>`
            : `<div class="row" style="justify-content:center;flex-wrap:wrap;gap:10px">
                <button class="ff-btn ff-btn--gold" data-action="enter-hall">${hasHistory ? "Continue House Vane" : "Enter Vane Hall"} (Space)</button>
                ${hasHistory ? `<button class="ff-btn" data-action="request-reset">New House (N)</button>` : ""}
                <button class="ff-btn" data-action="open-settings">Settings</button>
              </div>`
        }
        <div class="ff-label">Keyboard · Mouse · Gamepad · Touch</div>
      </div>
    </div>
  `;
}

export function renderVaneHallScreen(save: DynastySave, selectedVaultId: string): string {
  const recentFallen = [...save.roster].reverse().slice(0, 6);
  const selectedItem = save.vault.find((v) => v.id === selectedVaultId) ?? save.vault[0]!;

  return `
    <div class="screen-center">
      <div class="ff-win ff-win--ornate" style="padding:13px 18px">
        <div class="row row--between row--wrap">
          <div>
            <h2 class="ff-title" style="font-size:23px">VANE HALL · DYNASTY AGE ${save.dynastyAge}</h2>
            <div class="stat-pills" style="margin-top:5px">
              <span class="stat-pill stat-pill--gold">Generation ${save.generation}</span>
              <span class="stat-pill">Deepest Fl.${save.deepestFloor} / 20</span>
              <span class="stat-pill stat-pill--cyan">${save.renown} Renown</span>
              <span class="stat-pill">Vault ${save.vault.length}/${save.vaultCapacity}</span>
            </div>
          </div>
          <div class="row row--wrap">
            <button class="ff-btn ff-btn--gold" data-action="start-delve">Choose Next Heir (Space)</button>
            <button class="ff-btn" data-action="open-renown">Renown Shop (U)</button>
            <button class="ff-btn" data-action="open-tree">Family Tree (T)</button>
            <button class="ff-btn ff-btn--sm" data-action="back-title">Title (Esc)</button>
          </div>
        </div>
      </div>

      <div class="hall-grid">
        <div class="ff-win ff-win--ornate" style="padding:13px 15px;display:flex;flex-direction:column;gap:10px">
          <div class="row row--between">
            <span class="ff-label" style="color:var(--ff-gold)">HEIRLOOM VAULT · SELECT FOR NEXT DELVE</span>
            <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="export-legend" data-id="${esc(selectedItem.id)}">
              ${iconSvg("card", "var(--ff-gold)")} Legend Card PNG
            </button>
          </div>
          <div class="ff-divider">❖</div>
          ${save.vault
            .map((item) => {
              const sel = item.id === selectedItem.id;
              const cls = item.awakening ? "ff-win--awakened" : item.curses.length > 0 ? "ff-win--cursed" : "";
              return `<button class="ff-win ff-card ${cls} ${sel ? "ff-selected" : ""}" data-action="select-vault" data-id="${esc(item.id)}">
                ${heirloomDetailsHtml(item)}
              </button>`;
            })
            .join("")}
        </div>

        <div class="ff-win ff-win--ornate" style="padding:13px 15px;display:flex;flex-direction:column;gap:10px">
          <div class="row row--between">
            <span class="ff-label" style="color:var(--ff-gold)">GALLERY OF THE FALLEN</span>
            ${
              save.nemeses.length > 0
                ? `<span class="stat-pill stat-pill--curse">${esc(save.nemeses[0]!.isRival ? "Rival" : "Nemesis")}: ${esc(save.nemeses[0]!.name)}</span>`
                : `<span class="ff-label">No Active Nemesis</span>`
            }
          </div>
          <div class="ff-divider">❖</div>
          ${
            recentFallen.length === 0
              ? `<div style="padding:26px 12px;text-align:center;color:var(--ff-muted);font-size:14px">
                  The portrait arches await House Vane's first champion.
                </div>`
              : `<div class="fallen-strip">
                  ${recentFallen
                    .map(
                      (h) => `
                    <div class="fallen-tile">
                      <div class="portrait-box portrait-box--sm ${h.brokeCurse ? "" : "portrait-box--fallen"}" style="border-color:${CLASSES[h.classId].accentHex}">
                        <img src="${spriteManifest.getPortraitDataUrl(CLASSES[h.classId].spriteKey)}" alt="${esc(h.name)}" />
                      </div>
                      <strong style="font-family:var(--font-serif);font-size:12px;color:${h.brokeCurse ? "var(--ff-gold)" : "#fff"}">${esc(h.name)}</strong>
                      <span class="ff-label">Gen ${h.generation} · ${esc(CLASSES[h.classId].name)}</span>
                      <span style="color:var(--ff-muted);font-size:11px">Fl.${h.deepestFloor} · ${esc(h.fellTo)}</span>
                    </div>`
                    )
                    .join("")}
                </div>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderRenownShopScreen(save: DynastySave): string {
  return `
    <div class="screen-center">
      <div class="ff-win ff-win--ornate" style="padding:12px 16px">
        <div class="row row--between">
          <div>
            <h2 class="ff-title" style="font-size:21px">HOUSE VANE RENOWN</h2>
            <span class="stat-pill stat-pill--cyan">${save.renown} Renown Available</span>
          </div>
          <button class="ff-btn" data-action="back-hall">Back to Hall (Esc)</button>
        </div>
      </div>

      <div class="card-grid">
        ${RENOWN_UNLOCKS.map((u) => {
          const owned = save.unlocks.includes(u.id);
          const buyable = canBuyUnlock(save, u.id);
          return `
            <button
              class="ff-win ff-card ${owned ? "ff-win--awakened" : ""}"
              data-action="buy-unlock"
              data-id="${u.id}"
              ${owned || !buyable ? 'aria-disabled="true"' : ""}
            >
              <div class="row row--between">
                <strong style="font-family:var(--font-serif);color:var(--ff-gold);font-size:15px">${esc(u.name)}</strong>
                <span class="stat-pill ${owned ? "stat-pill--gold" : "stat-pill--cyan"}">
                  ${owned ? "UNLOCKED" : `${u.cost} Renown`}
                </span>
              </div>
              <div style="font-size:13px;color:#dbe8ff">${esc(u.summary)}</div>
            </button>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

export function renderFamilyTreeScreen(save: DynastySave): string {
  const ordered = [...save.roster].reverse();
  return `
    <div class="screen-center">
      <div class="ff-win ff-win--ornate" style="padding:12px 16px">
        <div class="row row--between">
          <div>
            <h2 class="ff-title" style="font-size:21px">LINEAGE OF HOUSE VANE</h2>
            <span class="ff-label">${save.roster.length} Recorded Heirs · ${save.cursesBroken} Curses Broken</span>
          </div>
          <button class="ff-btn" data-action="back-hall">Back to Hall (Esc)</button>
        </div>
      </div>

      <div class="ff-win" style="padding:12px 14px">
        ${
          ordered.length === 0
            ? `<div style="padding:20px;text-align:center;color:var(--ff-muted)">No fallen heirs yet.</div>`
            : `<div class="tree-list">
                ${ordered
                  .map(
                    (h) => `
                  <div class="tree-row">
                    <div class="portrait-box portrait-box--sm ${h.brokeCurse ? "" : "portrait-box--fallen"}" style="border-color:${CLASSES[h.classId].accentHex}">
                      <img src="${spriteManifest.getPortraitDataUrl(CLASSES[h.classId].spriteKey)}" alt="${esc(h.name)}" />
                    </div>
                    <div>
                      <div class="row row--wrap" style="gap:6px">
                        <strong style="font-family:var(--font-serif);color:${h.brokeCurse ? "var(--ff-gold)" : "#fff"}">Gen ${h.generation} · ${esc(h.name)}</strong>
                        <span class="stat-pill">${esc(CLASSES[h.classId].name)}</span>
                        <span class="stat-pill stat-pill--cyan">${esc(BLOODLINES[h.bloodline].name)}${h.inheritedFrom ? ` (from ${esc(h.inheritedFrom)})` : ""}</span>
                      </div>
                      <div style="font-size:12px;color:var(--ff-muted);margin-top:3px">
                        Floor ${h.deepestFloor} · ${h.kills} kills · ${esc(h.fellTo)}${
                          h.heirloomPassedName ? ` · Passed ${esc(h.heirloomPassedName)}` : ""
                        }
                      </div>
                    </div>
                    <span class="stat-pill stat-pill--gold">+${h.renownEarned} Renown</span>
                  </div>`
                  )
                  .join("")}
              </div>`
        }
      </div>
    </div>
  `;
}

export function renderMarriageScreen(save: DynastySave): string {
  return `
    <div class="screen-center">
      <div class="ff-win ff-win--ornate" style="padding:12px 16px">
        <div class="row row--between">
          <div>
            <h2 class="ff-title" style="font-size:21px">ALLIANCE OF GENERATION ${save.generation}</h2>
            <div class="ff-label">Choose a spouse house to shape the next heirs' classes and bloodlines</div>
          </div>
          <button class="ff-btn ff-btn--sm" data-action="back-hall">Back (Esc)</button>
        </div>
      </div>

      <div class="card-grid">
        ${MARRIAGE_HOUSE_LIST.map(
          (house, idx) => `
          <button class="ff-win ff-win--ornate ff-card" data-action="pick-marriage" data-id="${house.id}">
            <div class="row row--between">
              <div class="row" style="gap:7px">
                ${iconSvg(house.crest, "var(--ff-gold)")}
                <strong style="font-family:var(--font-serif);color:var(--ff-gold);font-size:16px">${esc(house.name)}</strong>
              </div>
              <span class="stat-pill">${idx + 1}</span>
            </div>
            <div style="font-size:13px;color:#dce8ff">${esc(house.summary)}</div>
          </button>`
        ).join("")}
      </div>
    </div>
  `;
}

export function renderHeirSelectScreen(
  save: DynastySave,
  candidates: HeirCandidate[],
  carriedItem: HeirloomItem,
  canReroll: boolean,
  marriageHouse?: MarriageHouseId
): string {
  return `
    <div class="screen-center">
      <div class="ff-win ff-win--ornate" style="padding:12px 16px">
        <div class="row row--between row--wrap">
          <div>
            <h2 class="ff-title" style="font-size:21px">CHOOSE HEIR · GENERATION ${save.generation}</h2>
            <div class="ff-label">
              Inheriting: <span style="color:var(--ff-gold)">${esc(getHeirloomDisplayName(carriedItem))}</span>
              ${marriageHouse ? ` · Union with ${esc(marriageHouse)}` : ""}
            </div>
          </div>
          <div class="row">
            ${canReroll ? `<button class="ff-btn ff-btn--gold ff-btn--sm" data-action="reroll-heirs">Fate's Reroll (R)</button>` : ""}
            <button class="ff-btn ff-btn--sm" data-action="back-hall">Back (Esc)</button>
          </div>
        </div>
      </div>

      <div class="card-grid">
        ${candidates
          .map((c, idx) => {
            const cls = CLASSES[c.classId];
            const blood = BLOODLINES[c.bloodline];
            return `
            <button class="ff-win ff-win--ornate ff-card" data-action="pick-heir" data-index="${idx}">
              <div class="row">
                <div class="portrait-box" style="border-color:${cls.accentHex}">
                  <img src="${spriteManifest.getPortraitDataUrl(cls.spriteKey)}" alt="${esc(c.name)}" />
                </div>
                <div style="min-width:0;flex:1">
                  <div class="row row--between">
                    <strong style="font-family:var(--font-serif);font-size:16px">${esc(c.name)}</strong>
                    <span class="stat-pill">${idx + 1}</span>
                  </div>
                  <div class="row" style="gap:5px;margin-top:3px">
                    ${iconSvg(cls.badge, cls.accentHex)}
                    <span style="color:${cls.accentHex};font-weight:700;font-size:14px;letter-spacing:0.06em;text-transform:uppercase">${esc(cls.name)}</span>
                  </div>
                  <div style="font-size:12px;color:var(--ff-cyan);margin-top:2px;font-weight:600">
                    ${esc(blood.name)}${c.inheritedFrom ? ` · from ${esc(c.inheritedFrom)}` : ""}
                  </div>
                </div>
              </div>
              <div class="ff-divider">❖</div>
              <div class="stat-pills">${statPillsHtml(c.baseStats)}</div>
              <div style="font-size:13px;color:#e4eeff"><strong>${esc(cls.passiveName)}:</strong> ${esc(cls.passiveSummary)}</div>
              <div style="font-size:12px;color:var(--ff-muted)">${esc(blood.summary)}</div>
            </button>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

export function renderRouteMapScreen(run: ActiveRunState, rows: RouteChoiceRow[]): string {
  const currentRow = rows[0]!;
  const nodeIcons: Record<string, string> = {
    crypt: "skull",
    ossuary: "crown",
    shrine: "flame",
    reliquary: "charm",
    cursed_altar: "sigil",
    boss: "crown"
  };

  return `
    <div class="screen-center">
      <div class="ff-win ff-win--ornate" style="padding:11px 16px">
        <div class="row row--between row--wrap">
          <div>
            <h2 class="ff-title" style="font-size:20px">
              FLOOR ${run.floor} / 20 · ${run.floor >= 11 ? "THE FLOODED CATACOMBS" : "THE CANDLELIT CRYPT"}
            </h2>
            <div class="stat-pills" style="margin-top:4px">
              <span class="stat-pill">${esc(run.heir.name)} · ${esc(CLASSES[run.heir.classId].name)}</span>
              <span class="stat-pill stat-pill--gold">HP ${run.hp} / ${run.maxHp}</span>
              <span class="stat-pill stat-pill--cyan">Charms ${run.charms.length}/3</span>
            </div>
          </div>
          <button class="ff-btn ff-btn--sm" data-action="open-pause">${iconSvg("pause")} Pause (Esc)</button>
        </div>
      </div>

      <div class="ff-win" style="padding:10px 14px">
        <div class="ff-label" style="margin-bottom:6px;color:var(--ff-gold)">3-FLOOR DESCENT CHART</div>
        <div class="route-path-preview">
          ${rows
            .map(
              (r, rIdx) => `
            <div class="route-tier ${rIdx === 0 ? "route-tier--now" : ""}">
              <span class="ff-label" style="color:${rIdx === 0 ? "var(--ff-gold)" : "var(--ff-muted)"}">
                ${rIdx === 0 ? `▶ FLOOR ${r.floor} (NOW)` : `FLOOR ${r.floor}`}
              </span>
              <div style="font-size:13px;font-weight:600;color:${rIdx === 0 ? "#fff" : "#a8bfe3"}">
                ${r.nodes.map((n) => esc(n.label)).join("  ·  ")}
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="card-grid">
        ${currentRow.nodes
          .map((node, idx) => {
            const isCursed = node.type === "cursed_altar";
            const isBoss = node.type === "boss";
            return `
            <button class="ff-win ff-win--ornate ff-card ${isCursed ? "ff-win--cursed" : isBoss ? "ff-win--awakened" : ""}" data-action="pick-route" data-index="${idx}">
              <div class="row row--between">
                <div class="row" style="gap:7px">
                  ${iconSvg(nodeIcons[node.type] ?? "skull", isBoss ? "var(--ff-gold)" : isCursed ? "var(--ff-violet)" : "var(--ff-cyan)")}
                  <strong style="font-family:var(--font-serif);font-size:16px">${esc(node.label)}</strong>
                </div>
                <span class="stat-pill">${idx + 1}</span>
              </div>
              <div style="font-size:13px;color:#e2edff">${esc(node.rewardHint)}</div>
              ${
                node.enemyPreview.length > 0
                  ? `<div class="ff-label">Foes: ${esc(node.enemyPreview.join(", "))}</div>`
                  : `<div class="ff-label" style="color:var(--ff-green)">Sanctuary Chamber</div>`
              }
            </button>`;
          })
          .join("")}
      </div>

      <div class="ff-win" style="padding:10px 14px">
        <div class="ff-label" style="margin-bottom:6px">COMBAT STANCE</div>
        <div class="row row--wrap" style="gap:8px">
          ${STANCE_LIST.map(
            (s) => `
            <button class="ff-btn ff-btn--sm ${run.stance === s.id ? "ff-selected ff-btn--gold" : ""}" data-action="pick-stance" data-id="${s.id}">
              ${iconSvg(s.badge)} ${esc(s.name)}
              <span style="font-weight:500;font-size:11px;opacity:0.86;text-transform:none">— ${esc(s.summary)}</span>
            </button>`
          ).join("")}
        </div>
      </div>
    </div>
  `;
}

export function renderBattleHud(
  save: DynastySave,
  run: ActiveRunState,
  session: BattleSession,
  speedMult: number,
  bannerText?: string
): string {
  const hpPct = Math.max(0, Math.min(100, (session.hero.hp / Math.max(1, session.hero.maxHp)) * 100));
  const hpClass = hpPct > 50 ? "bar-fill--hp" : hpPct > 25 ? "bar-fill--hp-mid" : "bar-fill--hp-low";
  const atbPct = Math.max(0, Math.min(100, session.hero.atb * 100));
  const atbReady = atbPct >= 94;
  const nemesis = session.enemies.find((e) => e.isNemesis);
  const cls = CLASSES[run.heir.classId];

  const charmSockets = Array.from({ length: 3 }, (_, i) => {
    const c = run.charms[i];
    return c
      ? `<span class="charm-socket">${iconSvg("charm", "var(--ff-cyan)")} ${esc(c.name)}</span>`
      : `<span class="charm-socket charm-socket--empty">◇ Empty</span>`;
  }).join("");

  return `
    <div class="battle-hud">
      <div class="battle-top">
        <div class="ff-win equip-ribbon ${run.weapon.awakening ? "ff-win--awakened" : run.weapon.curses.length > 0 ? "ff-win--cursed" : ""}">
          ${heirloomDetailsHtml(run.weapon, true)}
        </div>

        <div class="ff-win ff-win--ornate floor-crest">
          <div class="floor-crest__title">FLOOR ${session.floor} / 20</div>
          <div class="ff-label">${session.biome === "catacombs" ? "FLOODED CATACOMBS" : "CANDLELIT CRYPT"} · BEST ${Math.max(save.deepestFloor, session.floor)}</div>
          ${nemesis ? `<div style="font-size:11px;color:var(--ff-gold);font-weight:700;margin-top:2px">★ NEMESIS: ${esc(nemesis.name)}</div>` : ""}
          <div class="battle-controls">
            <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="cycle-speed">${iconSvg("speed")} ${speedMult}×</button>
            <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="open-pause">${iconSvg("pause")} Pause</button>
          </div>
        </div>

        <div class="ff-win equip-ribbon equip-ribbon--right ${run.relic.awakening ? "ff-win--awakened" : run.relic.curses.length > 0 ? "ff-win--cursed" : ""}">
          ${heirloomDetailsHtml(run.relic, true)}
        </div>
      </div>

      ${
        bannerText
          ? `<div class="ff-win ff-win--awakened ff-win--ornate banner-overlay"><h2>${esc(bannerText)}</h2></div>`
          : ""
      }

      <div class="battle-deck">
        <div class="ff-win battle-cmd-box">
          <div class="ff-label" style="color:var(--ff-gold)">ENEMY LEDGER</div>
          ${session.enemies
            .map((e) => {
              const epct = Math.max(0, Math.min(100, (e.hp / Math.max(1, e.maxHp)) * 100));
              return `
              <div class="enemy-row ${e.alive ? "" : "enemy-row--dead"}">
                <span style="font-weight:700;color:${e.isBoss ? "var(--ff-gold)" : e.isRival ? "var(--ff-crimson)" : "#fff"};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                  ${e.isBoss ? "♛ " : ""}${esc(e.name)}${e.hexStacks > 0 ? ` [HEX×${e.hexStacks}]` : ""}${e.pendingSpecial ? ` ⚠` : ""}
                </span>
                <div class="bar-track"><div class="bar-fill bar-fill--enemy" style="width:${epct}%"></div></div>
                <span class="ff-num" style="text-align:right;font-weight:700">${e.hp}/${e.maxHp}</span>
              </div>`;
            })
            .join("")}
        </div>

        <div class="ff-win ff-win--ornate battle-cmd-box">
          <div class="hero-deck-grid">
            <div class="portrait-box portrait-box--hud" style="border-color:${cls.accentHex}">
              <img src="${spriteManifest.getPortraitDataUrl(cls.spriteKey)}" alt="${esc(run.heir.name)}" />
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;min-width:0">
              <div class="row row--between">
                <div class="row" style="gap:6px;min-width:0">
                  ${iconSvg(cls.badge, cls.accentHex)}
                  <strong style="font-family:var(--font-serif);font-size:15px;white-space:nowrap">${esc(run.heir.name)}</strong>
                  <span class="ff-label">Gen ${run.heir.generation} · ${esc(cls.name)} · ${esc(run.stance)}</span>
                </div>
                <span class="ff-num" style="font-weight:700;font-size:15px">
                  HP ${session.hero.hp}/${session.hero.maxHp}${session.hero.guardShield > 0 ? ` <span style="color:#6cb6ff">(+${session.hero.guardShield})</span>` : ""}
                </span>
              </div>
              <div class="bar-track" style="height:12px"><div class="bar-fill ${hpClass}" style="width:${hpPct}%"></div></div>
              <div class="row" style="gap:8px">
                <span class="ff-label" style="width:42px;color:${atbReady ? "#fff" : "var(--ff-cyan)"}">${atbReady ? "READY" : "ATB"}</span>
                <div class="bar-track" style="height:8px"><div class="bar-fill ${atbReady ? "bar-fill--atb-ready" : "bar-fill--atb"}" style="width:${atbPct}%"></div></div>
              </div>
              <div class="charm-sockets">${charmSockets}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderNodeChoiceScreen(
  run: ActiveRunState,
  headerTitle: string,
  options: LootOption[]
): string {
  return `
    <div class="screen-center">
      <div class="ff-win ff-win--ornate" style="padding:11px 16px">
        <div class="row row--between">
          <div>
            <h2 class="ff-title" style="font-size:21px">${esc(headerTitle)}</h2>
            <div class="ff-label">Floor ${run.floor} · HP ${run.hp}/${run.maxHp} · Forges ${run.forgesLeft} · Weapon: ${esc(run.weapon.baseName)} · Relic: ${esc(run.relic.baseName)}</div>
          </div>
          <button class="ff-btn ff-btn--sm" data-action="open-pause">Pause (Esc)</button>
        </div>
      </div>

      <div class="card-grid">
        ${options
          .map((opt, idx) => {
            const cls = opt.cursed ? "ff-win--cursed" : opt.item?.rarity === "legendary" ? "ff-win--awakened" : "";
            return `
            <button class="ff-win ff-win--ornate ff-card ${cls}" data-action="pick-loot" data-index="${idx}">
              <div class="row row--between">
                <div class="row" style="gap:6px">
                  ${iconSvg(opt.badge, opt.cursed ? "var(--ff-violet)" : "var(--ff-gold)")}
                  <strong style="font-family:var(--font-serif);font-size:16px">${esc(opt.title)}</strong>
                </div>
                <span class="stat-pill">${idx + 1}</span>
              </div>
              <div style="font-size:13px;color:#e2edff">${esc(opt.subtitle)}</div>
              ${
                opt.item
                  ? `<div class="ff-divider">❖</div>${reforgePreviewHtml(opt.item.slot === "weapon" ? run.weapon : run.relic, opt.item)}`
                  : ""
              }
            </button>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

export function renderGravestoneScreen(
  run: ActiveRunState,
  killerName: string,
  chosenSlot: ItemSlot | null,
  deepenedNote?: string
): string {
  const cls = CLASSES[run.heir.classId];
  return `
    <div class="screen-center">
      <div class="ff-win ff-win--cursed ff-win--ornate" style="padding:15px 20px">
        <div class="row row--wrap">
          <div class="portrait-box portrait-box--fallen" style="border-color:${cls.accentHex}">
            <img src="${spriteManifest.getPortraitDataUrl(cls.spriteKey)}" alt="${esc(run.heir.name)}" />
          </div>
          <div style="flex:1">
            <div class="ff-label" style="color:var(--ff-crimson)">HERE LIES GENERATION ${run.heir.generation} OF HOUSE VANE</div>
            <h2 class="ff-title" style="font-size:25px">${esc(run.heir.name)} · ${esc(cls.name)}</h2>
            <div style="font-size:14px;color:#e2edff">
              Fell on Floor ${run.floor} to <strong>${esc(killerName)}</strong> · ${run.kills} kills
            </div>
          </div>
        </div>
      </div>

      <div class="ff-win ff-win--ornate" style="padding:12px 16px">
        <div class="ff-label" style="margin-bottom:8px;color:var(--ff-gold)">CHOOSE WHICH HEIRLOOM PASSES TO HOUSE VANE (1 OR 2)</div>
        <div class="card-grid card-grid--2">
          ${(["weapon", "relic"] as const)
            .map((slot, idx) => {
              const item = slot === "weapon" ? run.weapon : run.relic;
              const isChosen = chosenSlot === slot;
              const isLost = chosenSlot !== null && chosenSlot !== slot;
              return `
              <button
                class="ff-win ff-card ${isChosen ? "ff-win--awakened ff-selected" : item.curses.length > 0 ? "ff-win--cursed" : ""}"
                style="${isLost ? "opacity:0.42;filter:grayscale(0.6)" : ""}"
                data-action="choose-heirloom"
                data-slot="${slot}"
              >
                <div class="row row--between">
                  <span class="stat-pill ${isChosen ? "stat-pill--gold" : ""}">
                    ${isChosen ? "★ WILL PASS ON" : isLost ? "LOST TO THE CRYPT" : `PRESS ${idx + 1} TO KEEP`}
                  </span>
                </div>
                ${heirloomDetailsHtml(item)}
              </button>`;
            })
            .join("")}
        </div>
      </div>

      ${
        chosenSlot
          ? `<div class="ff-win ff-win--awakened" style="padding:12px 16px">
              <div class="row row--between row--wrap">
                <div style="font-size:14px;color:var(--ff-gold);font-weight:600">
                  ${deepenedNote ? esc(deepenedNote) : "The heirloom returns to Vane Hall with its history etched in steel."}
                </div>
                <div class="row">
                  <button class="ff-btn ff-btn--sm" data-action="export-gravestone-card">
                    ${iconSvg("card", "var(--ff-gold)")} Legend Card PNG
                  </button>
                  <button class="ff-btn ff-btn--gold" data-action="finish-gravestone">Return to Vane Hall (Space)</button>
                </div>
              </div>
            </div>`
          : ""
      }
    </div>
  `;
}

export function renderEndingScreen(save: DynastySave, victorName: string, heirloom: HeirloomItem): string {
  const recent = save.roster.slice(-8);
  return `
    <div class="screen-center">
      <div class="ff-win ff-win--awakened ff-win--ornate" style="padding:22px 26px;text-align:center">
        <div class="ff-label" style="color:var(--ff-gold)">DYNASTY AGE ${save.dynastyAge - 1} COMPLETE</div>
        <h1 class="logo-main" style="font-size:40px">THE CURSE IS BROKEN</h1>
        <div class="ff-divider">❖</div>
        <p style="font-size:16px;color:#fff;margin:8px 0">
          <strong>${esc(victorName)}</strong> slew the Heart of the Crypt bearing
          <strong style="color:var(--ff-gold)">${esc(getHeirloomDisplayName(heirloom))}</strong>.
        </p>
        <div class="stat-pills" style="justify-content:center;margin:12px 0">
          ${recent.map((r) => `<span class="stat-pill">Gen ${r.generation}: ${esc(r.name)} (Fl.${r.deepestFloor})</span>`).join("")}
        </div>
        <div class="row" style="justify-content:center;margin-top:16px">
          <button class="ff-btn" data-action="export-legend" data-id="${esc(heirloom.id)}">${iconSvg("card", "var(--ff-gold)")} Export Legend Card</button>
          <button class="ff-btn ff-btn--gold" data-action="begin-next-age">Begin Dynasty Age ${save.dynastyAge} (Space)</button>
        </div>
      </div>
    </div>
  `;
}

export function renderPauseModal(opts: {
  inRun: boolean;
  musicVol: number;
  sfxVol: number;
  quality: "low" | "med" | "high";
  reducedMotion: boolean;
}): string {
  return `
    <div class="modal-backdrop">
      <div class="ff-win ff-win--ornate" style="padding:18px 22px;width:min(430px, 94%)">
        <h2 class="ff-title" style="font-size:21px;margin-bottom:8px">${opts.inRun ? "PAUSED" : "SETTINGS"}</h2>
        <div class="ff-divider" style="margin-bottom:12px">❖</div>

        <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px">
          <div class="row row--between">
            <span class="ff-label">Music Volume (${Math.round(opts.musicVol * 100)}%)</span>
            <div class="row">
              <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="vol-music-down">−</button>
              <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="vol-music-up">+</button>
            </div>
          </div>

          <div class="row row--between">
            <span class="ff-label">SFX Volume (${Math.round(opts.sfxVol * 100)}%)</span>
            <div class="row">
              <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="vol-sfx-down">−</button>
              <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="vol-sfx-up">+</button>
            </div>
          </div>

          <div class="row row--between">
            <span class="ff-label">HD-2D Quality</span>
            <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="cycle-quality">${opts.quality.toUpperCase()}</button>
          </div>

          <div class="row row--between">
            <span class="ff-label">Reduced Motion / Flash</span>
            <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="toggle-reduced-motion">${opts.reducedMotion ? "ON" : "OFF"}</button>
          </div>
        </div>

        <div class="row row--wrap" style="justify-content:center">
          <button class="ff-btn ff-btn--gold" data-action="resume-game">Resume (Esc)</button>
          ${opts.inRun ? `<button class="ff-btn ff-btn--danger" data-action="abandon-run">Abandon Run</button>` : ""}
          <button class="ff-btn" data-action="return-title">Title</button>
        </div>
      </div>
    </div>
  `;
}

export function renderTipBanner(tipText: string): string {
  return `
    <div class="ff-win tip-banner">
      <span style="color:var(--ff-gold);font-weight:700;letter-spacing:0.08em">TIP:</span>
      <span style="flex:1">${esc(tipText)}</span>
      <button class="ff-btn ff-btn--sm ff-btn--compact" data-action="dismiss-tip">Got it</button>
    </div>
  `;
}
