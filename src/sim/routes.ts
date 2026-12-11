import { CURSES, CURSE_IDS } from "./data/cursesTitles";
import { BOSSES, biomeForFloor, enemiesForFloor } from "./data/enemies";
import { RUN_CHARMS, generateDropItem } from "./data/items";
import { getHeirloomDisplayName } from "./heirloom";
import type { SeededRng } from "./rng";
import type { ActiveRunState, LootOption, RouteChoiceRow, RouteNode, RouteNodeType } from "./types";

export const MAX_FLOOR = 20;

const NODE_META: Record<RouteNodeType, { label: string; rewardHint: string }> = {
  crypt: { label: "Crypt Hall", rewardHint: "Standard foes · Gear or Charm" },
  ossuary: { label: "Ossuary", rewardHint: "Elite pack · High Legendary odds" },
  shrine: { label: "Sanctuary Shrine", rewardHint: "Heal 50% or Purify a Curse" },
  reliquary: { label: "Reliquary", rewardHint: "Guaranteed Run Charm or Relic" },
  cursed_altar: { label: "Cursed Altar", rewardHint: "Dark Pact or Embrace Awakening" },
  boss: { label: "Boss Sanctum", rewardHint: "Boss encounter · Relic & Renown" }
};

function makeNode(rng: SeededRng, floor: number, type: RouteNodeType, idx: number): RouteNode {
  const biome = biomeForFloor(floor);
  if (type === "boss") {
    const boss = BOSSES[floor]!;
    return {
      id: `f${floor}-boss`,
      floor,
      biome,
      type: "boss",
      label: boss.name,
      enemyPreview: [boss.name],
      bossId: boss.id,
      rewardHint: floor === MAX_FLOOR ? "Break the Curse of House Vane" : "Boss Loot + Shrine Rest"
    };
  }

  const pool = enemiesForFloor(floor);
  const preview =
    type === "shrine" || type === "reliquary" || type === "cursed_altar"
      ? []
      : [rng.pick(pool).name, ...(floor >= 3 ? [rng.pick(pool).name] : [])];

  const meta = NODE_META[type];
  return {
    id: `f${floor}-${type}-${idx}`,
    floor,
    biome,
    type,
    label: type === "crypt" && biome === "catacombs" ? "Flooded Vault" : meta.label,
    enemyPreview: preview,
    rewardHint: meta.rewardHint
  };
}

/** Generates a 3-floor lookahead route map starting from `startFloor`. */
export function generateRouteRows(rng: SeededRng, startFloor: number, depth = 3): RouteChoiceRow[] {
  const rows: RouteChoiceRow[] = [];
  for (let offset = 0; offset < depth; offset++) {
    const floor = startFloor + offset;
    if (floor > MAX_FLOOR) break;
    const biome = biomeForFloor(floor);

    if (BOSSES[floor]) {
      rows.push({ floor, biome, nodes: [makeNode(rng, floor, "boss", 0)] });
      continue;
    }

    if (floor === 1) {
      rows.push({ floor, biome, nodes: [makeNode(rng, floor, "crypt", 0), makeNode(rng, floor, "ossuary", 1)] });
      continue;
    }

    // Always offer a combat route plus 1-2 tactical nodes
    const candidates: RouteNodeType[] = ["crypt"];
    const specials: RouteNodeType[] = ["ossuary", "shrine", "reliquary", "cursed_altar"];
    const picked = rng.shuffle(specials).slice(0, 2);
    // Right before a boss floor, guarantee a Shrine option for tactical prep
    if (BOSSES[floor + 1] && !picked.includes("shrine")) {
      picked[0] = "shrine";
    }
    candidates.push(...picked);
    rows.push({
      floor,
      biome,
      nodes: candidates.map((t, idx) => makeNode(rng, floor, t, idx))
    });
  }
  return rows;
}

/** Generates interactive post-floor or special-node choices (Loot, Shrine, Reliquary, Cursed Altar). */
export function generateNodeChoices(rng: SeededRng, run: ActiveRunState, node: RouteNode): LootOption[] {
  const huntedTiers =
    run.weapon.curses.reduce((s, c) => s + (c.id === "hunted" ? c.tier : 0), 0) +
    run.relic.curses.reduce((s, c) => s + (c.id === "hunted" ? c.tier : 0), 0);

  if (node.type === "shrine") {
    const options: LootOption[] = [
      {
        id: "shrine-heal",
        kind: "heal",
        title: "Drink from the Basin",
        subtitle: "Restore 55% of Max HP and cleanse poison.",
        badge: "flame"
      }
    ];
    if (run.weapon.curses.length > 0) {
      options.push({
        id: "shrine-purify-weapon",
        kind: "purify",
        targetSlot: "weapon",
        title: `Purify ${getHeirloomDisplayName(run.weapon)}`,
        subtitle:
          run.heir.classId === "templar"
            ? "Templar Rite: Strip up to 2 Curse tiers & gain +2 Sanctified."
            : "Strip 1 Curse tier & etch +1 Sanctified power.",
        badge: "halo"
      });
    }
    if (run.relic.curses.length > 0) {
      options.push({
        id: "shrine-purify-relic",
        kind: "purify",
        targetSlot: "relic",
        title: `Purify ${getHeirloomDisplayName(run.relic)}`,
        subtitle:
          run.heir.classId === "templar"
            ? "Templar Rite: Strip up to 2 Curse tiers & gain +2 Sanctified."
            : "Strip 1 Curse tier & etch +1 Sanctified power.",
        badge: "halo"
      });
    }
    if (options.length < 3) {
      const charm = pickFreshCharm(rng, run);
      options.push({
        id: `shrine-charm-${charm.id}`,
        kind: "charm",
        charm,
        title: `Take ${charm.name}`,
        subtitle: charm.summary,
        badge: "charm"
      });
    }
    return options;
  }

  if (node.type === "cursed_altar") {
    const curse1 = rng.pick(CURSE_IDS);
    const curse2 = rng.pick(CURSE_IDS);
    const options: LootOption[] = [
      {
        id: "altar-pact-weapon",
        kind: "dark_pact",
        targetSlot: "weapon",
        curseToAdd: curse1,
        title: `Dark Pact: ${run.weapon.baseName}`,
        subtitle: `+6 POW & inflict ${CURSES[curse1].name} (deepens if present).`,
        badge: "sigil",
        cursed: true
      },
      {
        id: "altar-embrace-weapon",
        kind: "embrace",
        targetSlot: "weapon",
        title: `Embrace Curse (${run.weapon.baseName})`,
        subtitle: "Deepen & lock a curse; Tier III immediately Awakens a Mythic.",
        badge: "sigil",
        cursed: true
      },
      {
        id: "altar-pact-relic",
        kind: "dark_pact",
        targetSlot: "relic",
        curseToAdd: curse2,
        title: `Dark Pact: ${run.relic.baseName}`,
        subtitle: `+8 VIT & inflict ${CURSES[curse2].name}.`,
        badge: "sigil",
        cursed: true
      },
      {
        id: "altar-leave",
        kind: "keep",
        title: "Walk Away",
        subtitle: "Leave the altar untouched and press deeper.",
        badge: "pack"
      }
    ];
    return options.slice(0, 3);
  }

  const canForge = run.forgesLeft > 0;

  if (node.type === "reliquary") {
    const c1 = pickFreshCharm(rng, run);
    const c2 = pickFreshCharm(rng, run, [c1.id]);
    const relic = generateDropItem(rng, run.floor, { slot: "relic", bossBonus: true, luckBonus: huntedTiers });
    const third: LootOption = canForge
      ? {
          id: `rel-item-${relic.id}`,
          kind: "item",
          item: relic,
          title: relic.baseName,
          subtitle: `Reforge your relic · ${relic.rarity}`,
          badge: "relic",
          cursed: relic.curses.length > 0
        }
      : restOption();
    return [
      {
        id: `rel-charm-${c1.id}`,
        kind: "charm",
        charm: c1,
        title: c1.name,
        subtitle: `Run Charm · ${c1.summary}`,
        badge: "charm"
      },
      {
        id: `rel-charm-${c2.id}`,
        kind: "charm",
        charm: c2,
        title: c2.name,
        subtitle: `Run Charm · ${c2.summary}`,
        badge: "charm"
      },
      third
    ];
  }

  // Standard combat / Ossuary / Boss loot
  const bossBonus = node.type === "boss" || node.type === "ossuary";
  const drop1 = generateDropItem(rng, run.floor, { bossBonus, luckBonus: huntedTiers });
  const options: LootOption[] = [
    canForge
      ? {
          id: `loot-item-${drop1.id}`,
          kind: "item",
          item: drop1,
          title: drop1.baseName,
          subtitle: `Reforge your ${drop1.slot} · ${drop1.rarity}`,
          badge: drop1.slot,
          cursed: drop1.curses.length > 0
        }
      : restOption()
  ];

  // Offer a Run Charm if hero has open slots (or swap), or a Cursed/Dark Pact card
  if (run.charms.length < 3 || rng.chance(0.45)) {
    const charm = pickFreshCharm(rng, run);
    options.push({
      id: `loot-charm-${charm.id}`,
      kind: "charm",
      charm,
      title: charm.name,
      subtitle: `Run Charm (${run.charms.length}/3) · ${charm.summary}`,
      badge: "charm"
    });
  } else {
    const curseId = rng.pick(CURSE_IDS);
    options.push({
      id: `loot-pact-${curseId}`,
      kind: "dark_pact",
      targetSlot: "weapon",
      curseToAdd: curseId,
      title: `Dark Pact: Empower ${run.weapon.baseName}`,
      subtitle: `+5 POW & add/deepen ${CURSES[curseId].name}.`,
      badge: "sigil",
      cursed: true
    });
  }

  // Third option: Cursed drop OR Keep & Temper current heirloom
  if (canForge && rng.chance(0.5)) {
    const cursedDrop = generateDropItem(rng, run.floor, {
      forceCursed: true,
      slot: drop1.slot === "weapon" ? "relic" : "weapon",
      luckBonus: huntedTiers
    });
    options.push({
      id: `loot-cursed-${cursedDrop.id}`,
      kind: "item",
      item: cursedDrop,
      title: cursedDrop.baseName,
      subtitle: `Reforge your ${cursedDrop.slot} · cursed`,
      badge: cursedDrop.slot,
      cursed: true
    });
  } else if (canForge) {
    options.push(restOption());
  } else {
    const spare = pickFreshCharm(rng, run, options.flatMap((o) => (o.charm ? [o.charm.id] : [])));
    options.push({
      id: `loot-spare-${spare.id}`,
      kind: "charm",
      charm: spare,
      title: spare.name,
      subtitle: `Run Charm · ${spare.summary}`,
      badge: "charm"
    });
  }

  return options;
}

function restOption(): LootOption {
  return {
    id: "loot-keep-temper",
    kind: "keep",
    title: "Rest",
    subtitle: "Leave your heirlooms as they are and restore 15% HP.",
    badge: "pack"
  };
}

function pickFreshCharm(rng: SeededRng, run: ActiveRunState, excludeIds: string[] = []) {
  const owned = new Set([...run.charms.map((c) => c.id), ...excludeIds]);
  const fresh = RUN_CHARMS.filter((c) => !owned.has(c.id));
  return rng.pick(fresh.length > 0 ? fresh : RUN_CHARMS);
}
