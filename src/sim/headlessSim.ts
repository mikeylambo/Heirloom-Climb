import { createBattleSession, stepBattle } from "./combat";
import { RENOWN_UNLOCKS, MARRIAGE_HOUSE_LIST } from "./data/dynasty";
import {
  applyLootChoice,
  buyRenownUnlock,
  commitSuccession,
  generateHeirCandidates,
  healBetweenFloors,
  startRun
} from "./dynasty";
import { heirloomPowerScore } from "./heirloom";
import { MAX_FLOOR, generateNodeChoices, generateRouteRows } from "./routes";
import { SeededRng } from "./rng";
import { createFreshDynasty } from "./save";
import type { DynastySave, ItemSlot, RouteNode, StanceId } from "./types";

export interface SimulatedHouseResult {
  cleared: boolean;
  generationsToClear: number | null;
  deepestFloor: number;
  floorHistory: number[];
  awakenings: number;
  titlesOnFinalHeirloom: number;
}

export interface BalanceReport {
  houses: number;
  clearRate: number;
  medianGenerationsToClear: number;
  minGenerationsToClear: number;
  maxGenerationsToClear: number;
  avgGen1Floor: number;
  avgDeepestFloor: number;
  awakeningRate: number;
}

/**
 * Simulates an entire multi-generation House Vane dynasty headlessly in milliseconds.
 * Used by tests/sim.balance.test.ts to pin the 5-8 generation Curse-Break curve.
 */
export function simulateHouse(
  seed: number,
  options: { maxGenerations?: number; smartBot?: boolean } = {}
): SimulatedHouseResult {
  const maxGen = options.maxGenerations ?? 12;
  const smart = options.smartBot ?? true;
  const rng = new SeededRng(seed);
  const save: DynastySave = createFreshDynasty(seed);
  const floorHistory: number[] = [];

  for (let gen = 1; gen <= maxGen; gen++) {
    // Spend Renown when smart bot can afford upgrades
    if (smart) {
      for (const unlock of RENOWN_UNLOCKS) {
        buyRenownUnlock(save, unlock.id);
      }
    }

    const marriage = gen > 1 ? rng.pick(MARRIAGE_HOUSE_LIST).id : undefined;
    const candidates = generateHeirCandidates(save, rng, marriage);

    // Pick best vault heirloom
    const bestVault = [...save.vault].sort((a, b) => heirloomPowerScore(b) - heirloomPowerScore(a))[0];

    // Smart bot matches class to heirloom curse state
    let heir = candidates[0]!;
    if (smart && bestVault) {
      const hasBlood = bestVault.curses.some((c) => c.id === "bloodthirst");
      const hasCurses = bestVault.curses.length > 0;
      const match =
        (hasBlood && candidates.find((c) => c.classId === "reaver")) ||
        (hasCurses && candidates.find((c) => c.classId === "hexblade" || c.classId === "templar")) ||
        candidates[0]!;
      heir = match;
    }

    const run = startRun(save, heir, bestVault?.id, rng);
    let brokeCurse = false;
    let fellTo = "Crypt Skeleton";
    let killerArchetypeId = "skeleton";
    let killerIsBoss = false;
    let killerIsRival = false;

    while (run.floor <= MAX_FLOOR) {
      const row = run.routeMap[0] ?? generateRouteRows(rng, run.floor, 1)[0]!;
      const node = pickRouteNode(row.nodes, run.hp / run.maxHp, smart);
      run.currentNode = node;
      run.stance = pickStance(run.heir.classId, node.type === "boss", run.hp / run.maxHp, smart);

      if (node.type === "shrine" || node.type === "reliquary" || node.type === "cursed_altar") {
        const choices = generateNodeChoices(rng, run, node);
        const picked = pickLootOption(choices, run, smart);
        applyLootChoice(run, picked, rng);
      } else {
        const { session } = createBattleSession(save, run, node, rng);
        let guardTicks = 0;
        while (!session.finished && guardTicks < 4000) {
          stepBattle(session, save, run, 0.1, rng);
          guardTicks++;
        }

        if (!session.won) {
          fellTo = session.killer?.name ?? "Crypt Foe";
          killerArchetypeId = session.killer?.archetypeId ?? "skeleton";
          killerIsBoss = Boolean(session.killer?.isBoss);
          killerIsRival = Boolean(session.killer?.isRival);
          break;
        }

        if (run.floor === MAX_FLOOR && node.type === "boss") {
          brokeCurse = true;
          break;
        }

        const choices = generateNodeChoices(rng, run, node);
        const picked = pickLootOption(choices, run, smart);
        applyLootChoice(run, picked, rng);
      }

      run.floor += 1;
      const nextIsBoss = run.floor === 5 || run.floor === 10 || run.floor === 15 || run.floor === 20;
      healBetweenFloors(run, nextIsBoss);
      run.routeMap = generateRouteRows(rng, run.floor, 3);
    }

    floorHistory.push(run.floor);

    // Choose stronger / more storied heirloom at gravestone
    const chosenSlot: ItemSlot =
      heirloomPowerScore(run.weapon) >= heirloomPowerScore(run.relic) ? "weapon" : "relic";
    commitSuccession(
      save,
      run,
      chosenSlot,
      { brokeCurse, fellTo, killerArchetypeId, killerIsBoss, killerIsRival },
      rng
    );

    if (brokeCurse) {
      const top = [...save.vault].sort((a, b) => heirloomPowerScore(b) - heirloomPowerScore(a))[0];
      return {
        cleared: true,
        generationsToClear: gen,
        deepestFloor: save.deepestFloor,
        floorHistory,
        awakenings: save.vault.filter((v) => Boolean(v.awakening)).length,
        titlesOnFinalHeirloom: top?.titles.length ?? 0
      };
    }
  }

  const top = [...save.vault].sort((a, b) => heirloomPowerScore(b) - heirloomPowerScore(a))[0];
  return {
    cleared: false,
    generationsToClear: null,
    deepestFloor: save.deepestFloor,
    floorHistory,
    awakenings: save.vault.filter((v) => Boolean(v.awakening)).length,
    titlesOnFinalHeirloom: top?.titles.length ?? 0
  };
}

function pickRouteNode(nodes: RouteNode[], hpRatio: number, smart: boolean): RouteNode {
  if (!smart || nodes.length === 1) return nodes[0]!;
  if (hpRatio < 0.62) {
    const shrine = nodes.find((n) => n.type === "shrine");
    if (shrine) return shrine;
  }
  const reliquary = nodes.find((n) => n.type === "reliquary");
  if (reliquary) return reliquary;
  const ossuary = nodes.find((n) => n.type === "ossuary");
  if (ossuary && hpRatio > 0.78) return ossuary;
  return nodes.find((n) => n.type === "crypt") ?? nodes[0]!;
}

function pickStance(classId: string, isBoss: boolean, hpRatio: number, smart: boolean): StanceId {
  if (!smart) return "steady";
  if (classId === "oathknight") return "guarded";
  if (classId === "duelist") return hpRatio > 0.65 ? "reckless" : "aggressive";
  if (classId === "reaver") return "aggressive";
  if (isBoss && hpRatio < 0.6) return "guarded";
  return "aggressive";
}

function pickLootOption(
  options: ReturnType<typeof generateNodeChoices>,
  run: ReturnType<typeof startRun>,
  smart: boolean
) {
  if (!smart) return options[0]!;
  const heal = options.find((o) => o.kind === "heal");
  if (heal && run.hp / run.maxHp < 0.72) return heal;

  if (run.charms.length < 3) {
    const charm = options.find((o) => o.kind === "charm");
    if (charm) return charm;
  }

  // Prefer keeping storied ancestral weapon unless a drop is dramatically stronger
  const bestItem = options
    .filter((o) => o.kind === "item" && o.item)
    .sort((a, b) => heirloomPowerScore(b.item!) - heirloomPowerScore(a.item!))[0];

  if (bestItem?.item) {
    const current = bestItem.item.slot === "weapon" ? run.weapon : run.relic;
    const swapThreshold = current.bearers.length >= 1 ? 1.55 : 1.18;
    if (heirloomPowerScore(bestItem.item) > heirloomPowerScore(current) * swapThreshold) {
      return bestItem;
    }
  }

  const pact = options.find((o) => o.kind === "dark_pact" && run.weapon.curses.length < 2);
  if (pact) return pact;

  const keep = options.find((o) => o.kind === "keep");
  if (keep) return keep;

  return options[0]!;
}

export function runBalanceReport(houses = 200, baseSeed = 1000, smartBot = true): BalanceReport {
  const clearGens: number[] = [];
  let gen1Sum = 0;
  let deepestSum = 0;
  let awakenedHouses = 0;

  for (let i = 0; i < houses; i++) {
    const res = simulateHouse(baseSeed + i * 37, { maxGenerations: 14, smartBot });
    gen1Sum += res.floorHistory[0] ?? 0;
    deepestSum += res.deepestFloor;
    if (res.awakenings > 0) awakenedHouses += 1;
    if (res.cleared && res.generationsToClear !== null) {
      clearGens.push(res.generationsToClear);
    }
  }

  clearGens.sort((a, b) => a - b);
  const median =
    clearGens.length > 0 ? clearGens[Math.floor(clearGens.length / 2)]! : Number.POSITIVE_INFINITY;

  return {
    houses,
    clearRate: clearGens.length / houses,
    medianGenerationsToClear: median,
    minGenerationsToClear: clearGens[0] ?? 99,
    maxGenerationsToClear: clearGens[clearGens.length - 1] ?? 99,
    avgGen1Floor: Number((gen1Sum / houses).toFixed(2)),
    avgDeepestFloor: Number((deepestSum / houses).toFixed(2)),
    awakeningRate: awakenedHouses / houses
  };
}
