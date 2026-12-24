import { foeAttackMult, underAge } from "./ageRules";
import { FOES, bossAt, depthOf, feared, fearedIn, floorScale, isBossFloor, scaleFloorAt } from "./foes";
import { CLASSES, PASSIVE, critChance, critMult, curseOdds, heroStats } from "./heroes";
import { VETERAN, addBossKills, dulled } from "./ages";
import { paneOf, stealable } from "./heirloom";
import { VOW, VOW_DIALS, bitter, holds, isHallowed, roseLit } from "./vows";
import { PANES, POWER, PRICE, SAINT_SHIELD } from "./panes";
import type { SeededRng } from "./rng";
import type { CombatEvent, Combatant, Door, House, PaneId, Run, Stats } from "./types";

/** Fights advance in fixed steps, so a seed always plays out the same way on any device. */
export const STEP = 0.05;

export interface Battle {
  floor: number;
  door: Door;
  hero: Combatant;
  enemies: Combatant[];
  stats: Stats;
  elapsed: number;
  burnTimer: number;
  finished: boolean;
  won: boolean;
  killer?: Combatant;
  strikes: number;
  wounds: number;
  wardLeft: number;
  tearUsed: boolean;
  deathlessUsed: boolean;
  struck: Set<string>;
  /** Blows foes have aimed at the heir this fight, warded or not (the Duelist parries every few). */
  blowsAimed: number;
  /** Curse bites Saint's Lead can still take this fight. */
  saintLeft: number;
}

type Events = CombatEvent[];

/** How deep a pane fires. A pane deliberately staked on a boss fires one tier deeper than it is set. */
function tierOf(house: House, id: PaneId): number {
  const pane = paneOf(house.heirloom, id);
  const held = pane?.tier ?? 0;
  let tier = underAge(house, id, dulled(house, id, held), held);
  // A pane remembers the boss it stood against when that boss fell, and fires a tier deeper against it again.
  // One that has stood against enough of them fires deeper against any boss.
  const run = house.run;
  // The rose: while the five panes that made the heirloom whole are all set, they fire a tier deeper.
  if (tier && isHallowed(house, id) && roseLit(house)) tier += 1;
  if (tier && pane?.slain && run && isBossFloor(run.floor) && (pane.slain.length >= VETERAN || pane.slain.includes(bossAt(run.floor, house.age)!))) tier += 1;
  // Staking a dulled pane puts back the tier the age took, but never lights one that went dark.
  return tier && house.run?.stake === id && staked(house) === id ? tier + 1 : tier;
}

/** The pane on the line, while a boss is being fought. */
export function staked(house: House): PaneId | undefined {
  const run = house.run;
  if (!run || !isBossFloor(run.floor)) return undefined;
  const chosen = run.stake && paneOf(house.heirloom, run.stake);
  // A curse can be staked only where the boss fears it; otherwise curses cling.
  if (chosen && (PANES[chosen.id].kind !== "cursed" || stakesCurse(run.floor, chosen.id, house.age))) return chosen.id;
  // Left unchosen, the stake is what a killer would take anyway.
  return house.heirloom.panes[stealable(house.heirloom)]?.id;
}

/** Whether this floor's boss fears this curse, which is what lets it be staked. */
export const stakesCurse = (floor: number, id: PaneId, age = 1): boolean => {
  const boss = bossAt(floor, age);
  return Boolean(boss && FOES[boss].special && feared(FOES[boss].special!.fears, id));
};

export function curseTiers(house: House): number {
  return house.heirloom.panes.reduce((sum, p) => sum + (PANES[p.id].kind === "cursed" ? p.tier : 0), 0);
}

/** Tiers of earned panes: relics of bosses the house has felled (the Templar's strength). */
export function earnedTiers(house: House): number {
  return house.heirloom.panes.reduce((sum, p) => sum + (PANES[p.id].kind === "earned" ? p.tier : 0), 0);
}

function buildFoe(house: House, door: Door, index: number, floor: number, age: number): Combatant {
  const def = FOES[door.foes[index]!];
  // Only the boss's own door carries its reach; a thief on that floor fights at the floor's strength.
  const scale = floorScale(door.role === "boss" ? scaleFloorAt(floor, age) + (holds(house, VOW.highTower) ? VOW_DIALS.highTower : 0) : depthOf(floor), age);
  const thief = door.role === "thief";
  const isBoss = door.role === "boss" && Boolean(def.special);
  const holder = isBoss && house.thefts.some((t) => t.foe === def.id);
  // A thief is a champion whatever it started as; a boss holding a pane is a little hardier.
  const hp = Math.round(scale.hp * (thief ? 2.1 : def.hp * (holder ? 1.12 : 1)));
  return {
    id: `foe-${index}`,
    name: thief ? door.theft!.foeName : def.name,
    spriteKey: def.spriteKey,
    isHero: false,
    isBoss,
    isThief: thief,
    hp,
    maxHp: hp,
    atb: 0.1 + index * 0.13,
    atk: Math.round(scale.atk * (thief ? 1.35 : def.atk) * foeAttackMult(house)),
    spd: def.spd,
    armour: Math.round(scale.armour * def.armour),
    alive: true,
    turns: 0,
    burn: 0,
    shield: 0,
    windup: 0,
    mends: Boolean(def.mends),
    special: def.special
  };
}

export function createBattle(house: House, run: Run, door: Door, rng: SeededRng): { battle: Battle; events: Events } {
  const events: Events = [];
  const stats = heroStats(run.heir.classId, house.heirloom);
  const hero: Combatant = {
    id: "hero",
    name: run.heir.name,
    spriteKey: CLASSES[run.heir.classId].spriteKey,
    isHero: true,
    isBoss: false,
    isThief: false,
    hp: Math.max(1, Math.min(stats.hp, Math.round(run.hp))),
    maxHp: stats.hp,
    atb: 0.3,
    atk: stats.atk,
    spd: stats.spd,
    armour: 0,
    alive: true,
    turns: 0,
    burn: 0,
    shield: 0,
    windup: 0,
    mends: false
  };
  const ward = tierOf(house, "ward");
  const battle: Battle = {
    floor: run.floor,
    door,
    hero,
    enemies: door.foes.map((_, i) => buildFoe(house, door, i, run.floor, house.age)),
    stats,
    elapsed: 0,
    burnTimer: 0,
    finished: false,
    won: false,
    strikes: 0,
    wounds: 0,
    wardLeft: ward ? POWER.ward(ward, run.heir.classId) : 0,
    tearUsed: false,
    deathlessUsed: false,
    saintLeft: 0,
    blowsAimed: 0,
    struck: new Set()
  };
  const banner =
    // A boss is named by its own bar at the top; a banner over it would hide the boss itself.
    door.role === "boss" ? undefined : door.theft ? `${door.theft.foeName} holds ${PANES[door.theft.pane.id].name}` : undefined;
  events.push({ type: "battle.start", banner });

  // Panes that read the window settle what they give before the first blow.
  const kindred = tierOf(house, "kindred");
  const deepened = house.heirloom.panes.reduce((n, p) => n + (p.id === "kindred" ? 0 : p.tier - 1), 0);
  if (kindred && deepened) {
    hero.shield += Math.round(hero.maxHp * POWER.kindred(kindred) * deepened);
    events.push({ type: "pane", pane: "kindred" });
  }
  const saint = tierOf(house, "saint");
  if (saint) battle.saintLeft = POWER.saint(saint);
  if (tierOf(house, "young") && shallowPanes(house)) events.push({ type: "pane", pane: "young" });

  const deathless = tierOf(house, "deathless");
  // Deathless collects only after it has saved someone: the fight after it rises may start wounded.
  if (deathless && run.debt && rng.chance(bitter(house, curseOdds(stats.lck, run.heir.classId))) && !saintTakes(battle, events)) {
    hero.hp = Math.max(1, hero.hp - Math.round(hero.maxHp * PRICE.deathless(deathless)));
    events.push({ type: "pane", pane: "deathless", bite: true });
  }
  run.debt = false;
  return { battle, events };
}

/** Other panes still at their first tier: Young Glass runs on breadth, Kindred on depth. */
const shallowPanes = (house: House): number => house.heirloom.panes.filter((p) => p.id !== "young" && p.tier === 1).length;

/** Saint's Lead takes a curse's bite in the heir's place, while it has bites left this fight. */
function saintTakes(battle: Battle, events: Events): boolean {
  if (battle.saintLeft <= 0) return false;
  battle.saintLeft -= 1;
  battle.hero.shield += Math.round(battle.hero.maxHp * SAINT_SHIELD);
  events.push({ type: "pane", pane: "saint" });
  return true;
}

function heal(battle: Battle, house: House, run: Run, amount: number, rng: SeededRng, events: Events): void {
  const hero = battle.hero;
  if (!hero.alive || amount < 1 || hero.hp >= hero.maxHp) return;
  if (tierOf(house, "pyre") && rng.chance(bitter(house, curseOdds(battle.stats.lck, run.heir.classId))) && !saintTakes(battle, events)) {
    events.push({ type: "pane", pane: "pyre", bite: true });
    return;
  }
  const before = hero.hp;
  hero.hp = Math.min(hero.maxHp, hero.hp + Math.round(amount));
  events.push({ type: "heal", targetId: "hero", amount: hero.hp - before });
}

function onKill(battle: Battle, house: House, run: Run, foe: Combatant, events: Events): void {
  foe.alive = false;
  run.kills += 1;
  house.heirloom.kills += 1;
  if (foe.isBoss) addBossKills(house.heirloom, 1);
  const crown = tierOf(house, "crown");
  if (crown) {
    battle.hero.shield += Math.round(battle.hero.maxHp * POWER.crown(crown));
    events.push({ type: "pane", pane: "crown" });
  }
  events.push({ type: "unit.died", unitId: foe.id, isBoss: foe.isBoss });
}

/** Damage from the hero to a foe, after armour. Does not trigger anything else. */
function wound(battle: Battle, house: House, run: Run, foe: Combatant, raw: number, crit: boolean, events: Events): number {
  if (!foe.alive) return 0;
  const armour = tierOf(house, "hollow") ? 0 : foe.armour;
  const dmg = Math.max(1, Math.round(raw - armour));
  foe.hp = Math.max(0, foe.hp - dmg);
  events.push({ type: "attack", attackerId: "hero", targetId: foe.id, damage: dmg, crit });
  if (foe.hp <= 0) onKill(battle, house, run, foe, events);
  return dmg;
}

/** Everything that makes the hero's blow bigger right now. */
function attackPower(battle: Battle, house: House, run: Run): number {
  const hero = battle.hero;
  let mult = 1;
  if (run.heir.classId === "reaver") mult += (1 - hero.hp / hero.maxHp) * PASSIVE.rageAttack;
  if (run.heir.classId === "hexblade") mult += curseTiers(house) * PASSIVE.conduit;
  if (run.heir.classId === "templar") mult += earnedTiers(house) * PASSIVE.relic;
  const thirst = tierOf(house, "thirst");
  if (thirst) mult += POWER.thirst(thirst);
  const heart = tierOf(house, "heart");
  if (heart) mult += POWER.heart(heart);
  const hollow = tierOf(house, "hollow");
  if (hollow) mult += POWER.hollow(hollow);
  return hero.atk * mult;
}

function heroSpeed(battle: Battle, house: House, run: Run): number {
  const hero = battle.hero;
  let mult = 1;
  if (run.heir.classId === "reaver") mult += (1 - hero.hp / hero.maxHp) * PASSIVE.rageSpeed;
  const frenzy = tierOf(house, "frenzy");
  if (frenzy) mult += POWER.frenzy(frenzy);
  const heart = tierOf(house, "heart");
  if (heart) mult += POWER.heart(heart);
  const young = tierOf(house, "young");
  if (young) mult += POWER.young(young) * shallowPanes(house);
  return hero.spd * mult;
}

/** One swing at one foe, with every pane that reacts to it. */
function swing(battle: Battle, house: House, run: Run, foe: Combatant, scale: number, rng: SeededRng, events: Events): void {
  let raw = attackPower(battle, house, run) * scale * rng.range(0.92, 1.08);

  const first = tierOf(house, "firstblood");
  if (first && !battle.struck.has(foe.id)) {
    raw *= 1 + POWER.firstblood(first);
    events.push({ type: "pane", pane: "firstblood" });
  }
  battle.struck.add(foe.id);
  const headsman = tierOf(house, "headsman");
  if (headsman && foe.hp / foe.maxHp < 0.4) {
    raw *= 1 + POWER.headsman(headsman);
    events.push({ type: "pane", pane: "headsman" });
  }

  const crit = rng.chance(critChance(battle.stats.lck));
  if (crit) raw *= critMult(battle.stats.lck);
  let dealt = wound(battle, house, run, foe, raw, crit, events);

  const keen = tierOf(house, "keen");
  // Keen opens wounds: its second strike lands only on a foe still above half health.
  if (crit && keen && foe.alive && foe.hp > foe.maxHp * 0.5) {
    events.push({ type: "pane", pane: "keen" });
    dealt += wound(battle, house, run, foe, raw * POWER.keen(keen, run.heir.classId), false, events);
  }

  const cleave = tierOf(house, "cleave");
  if (cleave) {
    const others = battle.enemies.filter((e) => e.alive && e !== foe);
    if (others.length) events.push({ type: "pane", pane: "cleave" });
    for (const other of others) dealt += wound(battle, house, run, other, raw * POWER.cleave(cleave), false, events);
  }

  if (tierOf(house, "pyre") && foe.alive) foe.burn = Math.min(3, foe.burn + 1);

  const leech = tierOf(house, "leech");
  // Leech drinks only once there is something to heal.
  if (leech && battle.hero.hp < battle.hero.maxHp * 0.85) {
    events.push({ type: "pane", pane: "leech" });
    heal(battle, house, run, dealt * POWER.leech(leech, run.heir.classId), rng, events);
  }
}

function fall(battle: Battle, killer: Combatant, events: Events): void {
  battle.hero.alive = false;
  battle.finished = true;
  battle.won = false;
  battle.killer = killer;
  events.push({ type: "unit.died", unitId: "hero", isBoss: false });
  events.push({ type: "battle.lost", killer: killer.name });
}

/** Takes health from the hero and handles everything that can stop that being the end. */
function lose(battle: Battle, house: House, run: Run, amount: number, killer: Combatant, rng: SeededRng, events: Events): void {
  const hero = battle.hero;
  hero.hp = Math.max(0, hero.hp - amount);
  if (hero.hp <= 0) {
    const deathless = tierOf(house, "deathless");
    if (deathless && !battle.deathlessUsed) {
      battle.deathlessUsed = true;
      run.debt = true;
      hero.hp = Math.max(1, Math.round(hero.maxHp * POWER.deathless(deathless)));
      events.push({ type: "pane", pane: "deathless" });
    } else {
      fall(battle, killer, events);
      return;
    }
  }
  const tear = tierOf(house, "tear");
  if (tear && !battle.tearUsed && hero.hp / hero.maxHp < 0.3) {
    battle.tearUsed = true;
    events.push({ type: "pane", pane: "tear" });
    heal(battle, house, run, hero.maxHp * POWER.tear(tear, run.heir.classId), rng, events);
  }
}

/** A foe's blow landing on the hero. Returns the damage that got through. */
function strikeHero(
  battle: Battle,
  house: House,
  run: Run,
  foe: Combatant,
  raw: number,
  rng: SeededRng,
  events: Events
): number {
  const hero = battle.hero;
  if (battle.wardLeft > 0) {
    battle.wardLeft -= 1;
    events.push({ type: "pane", pane: "ward" });
    events.push({ type: "block", attackerId: foe.id, targetId: "hero" });
    return 0;
  }
  battle.blowsAimed += 1;
  if (run.heir.classId === "duelist" && battle.blowsAimed % PASSIVE.parryEvery === 0) {
    // the Duelist turns the blade aside and answers it
    events.push({ type: "block", attackerId: foe.id, targetId: "hero", parry: true });
    if (foe.alive) swing(battle, house, run, foe, PASSIVE.riposte, rng, events);
    return 0;
  }
  let dmg = run.heir.classId === "oathknight" ? raw * (1 - PASSIVE.guard) : raw;
  const frenzy = tierOf(house, "frenzy");
  if (frenzy && rng.chance(bitter(house, curseOdds(battle.stats.lck, run.heir.classId))) && !saintTakes(battle, events)) {
    dmg *= 1 + PRICE.frenzy(frenzy);
    events.push({ type: "pane", pane: "frenzy", bite: true });
  }
  dmg = Math.max(1, Math.round(dmg));
  const absorbed = Math.min(hero.shield, dmg);
  hero.shield -= absorbed;
  const through = dmg - absorbed;
  battle.wounds += 1;
  if (through > 0) lose(battle, house, run, through, foe, rng, events);

  const barbed = tierOf(house, "barbed");
  if (barbed && foe.alive) {
    events.push({ type: "pane", pane: "barbed" });
    wound(battle, house, run, foe, dmg * POWER.barbed(barbed, run.heir.classId) + foe.armour, false, events);
  }
  if (run.heir.classId === "oathknight" && hero.alive && foe.alive && battle.wounds % 3 === 0) {
    swing(battle, house, run, foe, PASSIVE.counter, rng, events);
  }
  return through;
}

function heroTurn(battle: Battle, house: House, run: Run, rng: SeededRng, events: Events): void {
  const living = battle.enemies.filter((e) => e.alive);
  if (!living.length) return;
  // Healers first, then the court, then whoever they serve.
  const target = living.find((e) => e.mends) ?? living.find((e) => !e.isBoss) ?? living[0]!;
  battle.strikes += 1;
  swing(battle, house, run, target, 1, rng, events);
  const flurry = tierOf(house, "flurry");
  if (flurry && battle.strikes % 3 === 0) {
    const next = target.alive ? target : battle.enemies.find((e) => e.alive);
    if (next) {
      events.push({ type: "pane", pane: "flurry" });
      swing(battle, house, run, next, POWER.flurry(flurry, run.heir.classId), rng, events);
    }
  }
  const thirst = tierOf(house, "thirst");
  if (thirst && battle.hero.alive && battle.enemies.some((e) => e.alive) && rng.chance(bitter(house, curseOdds(battle.stats.lck, run.heir.classId))) && !saintTakes(battle, events)) {
    const bite = Math.max(1, Math.round(battle.hero.maxHp * PRICE.thirst(thirst)));
    events.push({ type: "pane", pane: "thirst", bite: true });
    events.push({ type: "dot", targetId: "hero", damage: bite, kind: "bite" });
    lose(battle, house, run, bite, target, rng, events);
  }
}

function foeTurn(battle: Battle, house: House, run: Run, foe: Combatant, rng: SeededRng, events: Events): void {
  foe.turns += 1;
  if (foe.mends && foe.turns % 2 === 0) {
    const hurt = battle.enemies.filter((e) => e.alive && e.hp < e.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) {
      if (tierOf(house, "hollow")) {
        events.push({ type: "pane", pane: "hollow" });
      } else {
        const amount = Math.min(hurt.maxHp - hurt.hp, Math.round(hurt.maxHp * 0.2));
        hurt.hp += amount;
        events.push({ type: "heal", targetId: hurt.id, amount });
      }
      return;
    }
  }
  if (foe.special && foe.turns % foe.special.every === 0) {
    foe.windup = 0.65;
    events.push({ type: "boss.windup", attackerId: foe.id, name: foe.special.name });
    return;
  }
  const crit = rng.chance(0.06);
  const dealt = strikeHero(battle, house, run, foe, foe.atk * rng.range(0.9, 1.1) * (crit ? 1.4 : 1), rng, events);
  if (dealt > 0) events.push({ type: "attack", attackerId: foe.id, targetId: "hero", damage: dealt, crit });
}

function landSpecial(battle: Battle, house: House, run: Run, foe: Combatant, rng: SeededRng, events: Events): void {
  const special = foe.special!;
  // The answer is on the door: the pane the boss fears blunts the special, and staked it breaks it.
  const pane = fearedIn(special.fears, house.heirloom.panes, house.run?.stake);
  const read = pane ? fearOf(house, pane) : undefined;
  // The vow of the Fearless: a staked fear blunts the special like a set one, and no longer breaks it.
  const fear = read === "staked" && holds(house, VOW.fearless) ? "set" : read;
  if (fear === "staked") {
    events.push({ type: "pane", pane: pane!, fear: true });
    events.push({ type: "boss.special", attackerId: foe.id, targetId: "hero", name: `${special.name} breaks`, damage: 0 });
    return;
  }
  if (fear === "set") events.push({ type: "pane", pane: pane!, fear: true });
  const mult = fear === "set" ? 1 + (special.mult - 1) * FEAR_SOFTEN : special.mult;
  const damage = strikeHero(battle, house, run, foe, foe.atk * mult, rng, events);
  events.push({ type: "boss.special", attackerId: foe.id, targetId: "hero", name: special.name, damage });
  if (special.heal && foe.alive && !tierOf(house, "hollow")) {
    const amount = Math.min(foe.maxHp - foe.hp, Math.round(foe.maxHp * special.heal));
    foe.hp += amount;
    if (amount > 0) events.push({ type: "heal", targetId: foe.id, amount });
  }
}

/** Share of a special's extra force left when the feared pane is merely set. */
export const FEAR_SOFTEN = 0.75;

/** Whether the pane a boss fears is in the window, and whether it was deliberately staked. */
export function fearOf(house: House, id: PaneId): "staked" | "set" | undefined {
  if (!paneOf(house.heirloom, id)) return undefined;
  return house.run?.stake === id && staked(house) === id ? "staked" : "set";
}

function settle(battle: Battle, events: Events): void {
  if (!battle.finished && battle.enemies.every((e) => !e.alive)) {
    battle.finished = true;
    battle.won = true;
    events.push({ type: "battle.won" });
  }
}

/** Advances the fight by one STEP. */
export function stepBattle(battle: Battle, house: House, run: Run, rng: SeededRng): Events {
  if (battle.finished) return [];
  const events: Events = [];
  const hero = battle.hero;
  battle.elapsed += STEP;
  battle.burnTimer += STEP;

  if (battle.burnTimer >= 1) {
    battle.burnTimer -= 1;
    const pyre = tierOf(house, "pyre");
    for (const foe of battle.enemies) {
      if (!foe.alive || foe.burn <= 0 || !pyre) continue;
      const damage = Math.max(1, Math.round(foe.burn * attackPower(battle, house, run) * POWER.pyre(pyre)));
      foe.hp = Math.max(0, foe.hp - damage);
      events.push({ type: "dot", targetId: foe.id, damage, kind: "burn" });
      if (foe.hp <= 0) onKill(battle, house, run, foe, events);
    }
    // A fight that drags on turns against the hero, so no build can stall forever.
    if (battle.elapsed > 45) {
      for (const foe of battle.enemies) foe.atk = Math.ceil(foe.atk * 1.08);
    }
  }
  settle(battle, events);

  if (!battle.finished) {
    hero.atb += (heroSpeed(battle, house, run) / 16) * STEP;
    if (hero.atb >= 1) {
      hero.atb -= 1;
      heroTurn(battle, house, run, rng, events);
    }
    settle(battle, events);
  }

  for (const foe of battle.enemies) {
    if (battle.finished) break;
    if (!foe.alive) continue;
    if (foe.windup > 0) {
      foe.windup -= STEP;
      if (foe.windup <= 0) landSpecial(battle, house, run, foe, rng, events);
    } else {
      foe.atb += (foe.spd / 18) * STEP;
      if (foe.atb >= 1) {
        foe.atb -= 1;
        foeTurn(battle, house, run, foe, rng, events);
      }
    }
    settle(battle, events);
  }

  run.hp = hero.hp;
  return events;
}
