import { STANCES } from "./data/classes";
import { AWAKENINGS, TITLES } from "./data/cursesTitles";
import { BLOODLINES } from "./data/dynasty";
import { BOSSES, RIVAL_CHAMPION_NAMES, biomeForFloor, createRivalArchetype, enemiesForFloor } from "./data/enemies";
import { computeEffectiveHeroStats, computeHeroMaxHp } from "./dynasty";
import { evaluateHeirloomTitles, getDamageMultAgainst, getHeirloomDisplayName, itemEffects, totalCurseTiers, tryAwakenHeirloom } from "./heirloom";
import { MAX_FLOOR } from "./routes";
import type { SeededRng } from "./rng";
import type {
  ActiveRunState,
  CombatEvent,
  CombatantState,
  DynastySave,
  EnemyArchetype,
  ItemEffectId,
  RouteNode
} from "./types";

export interface BattleSession {
  floor: number;
  biome: "crypt" | "catacombs";
  isBoss: boolean;
  hero: CombatantState;
  enemies: CombatantState[];
  elapsed: number;
  dotTimer: number;
  finished: boolean;
  won: boolean;
  killer?: { name: string; archetypeId: string; isBoss: boolean; isRival: boolean };
  firstStrikeReady: boolean;
  heroAttackCount: number;
}

function sumEffect(run: ActiveRunState, id: ItemEffectId): number {
  let total = 0;
  for (const t of [...itemEffects(run.weapon), ...itemEffects(run.relic)]) {
    if (t.id === id) total += t.value;
  }
  for (const c of run.charms) {
    if (c.effect?.id === id) total += c.effect.value;
  }
  return total;
}

function curseTierTotal(run: ActiveRunState, curseId: string): number {
  let total = 0;
  for (const c of run.weapon.curses) if (c.id === curseId) total += c.tier;
  for (const c of run.relic.curses) if (c.id === curseId) total += c.tier;
  return total;
}

function buildEnemyCombatant(
  arch: EnemyArchetype,
  floor: number,
  slotIndex: number,
  dynastyAge: number,
  save: DynastySave,
  isOssuary: boolean,
  packSize = 1
): CombatantState {
  const ageScale = 1 + (dynastyAge - 1) * 0.25;
  const ossuaryScale = isOssuary && !arch.isBoss ? 1.15 : 1;
  // Standard RPG pack balancing: multi-enemy encounters stay tactical without 4x DPS spikes
  const packHpScale = arch.isBoss ? 1 : 1 / (1 + Math.max(0, packSize - 1) * 0.36);
  const packPowScale = arch.isBoss ? 1 : 1 / (1 + Math.max(0, packSize - 1) * 0.32);

  // Gen 1 lands around the first boss (floor 5); the ramp is what an heirloom's history has to beat.
  const hpRamp = 0.9 + (floor - 1) * 0.13;
  const powRamp = 0.9 + (floor - 1) * 0.095;
  const baseHp = (112 + floor * 35 + Math.pow(floor, 1.48) * 4.5) * hpRamp * ageScale * ossuaryScale * packHpScale;
  const basePow = (19.5 + floor * 3.8 + Math.pow(floor, 1.3) * 0.65) * powRamp * ageScale * (isOssuary && !arch.isBoss ? 1.08 : 1) * packPowScale;

  const nemesis = save.nemeses.find((n) => n.enemyId === arch.id);
  const nemesisBoost = nemesis ? 1 + Math.min(0.4, nemesis.kills * 0.1) : 1;

  const maxHp = Math.round(baseHp * arch.hpMult * nemesisBoost);
  const pow = Math.round(basePow * arch.powMult * nemesisBoost);

  return {
    id: `enemy-${slotIndex}-${arch.id}`,
    archetypeId: arch.id,
    name: arch.name,
    spriteKey: arch.spriteKey,
    isHero: false,
    isBoss: Boolean(arch.isBoss),
    isRival: Boolean(arch.isRival),
    isNemesis: Boolean(nemesis),
    family: arch.family,
    slotIndex,
    hp: maxHp,
    maxHp,
    atb: 0.12 + slotIndex * 0.11,
    stats: {
      vit: Math.round(maxHp / 10),
      pow,
      spd: arch.spd,
      def: arch.def + Math.floor(floor / 5),
      crit: arch.isBoss ? 10 : 5,
      res: 0
    },
    alive: true,
    turnsTaken: 0,
    hitsTaken: 0,
    poisonStacks: 0,
    hexStacks: 0,
    guardShield: 0,
    damageReduction: arch.damageReduction ?? 0,
    phaseTriggered: false,
    windupTimer: 0,
    nemesisName: nemesis ? nemesis.victims[nemesis.victims.length - 1] : undefined,
    archetype: arch
  };
}

export function createBattleSession(
  save: DynastySave,
  run: ActiveRunState,
  node: RouteNode,
  rng: SeededRng
): { session: BattleSession; events: CombatEvent[] } {
  const floor = node.floor;
  const biome = biomeForFloor(floor);
  const stats = computeEffectiveHeroStats(run);
  const maxHp = computeHeroMaxHp(stats);
  run.maxHp = maxHp;

  const soulboundTiers = curseTierTotal(run, "soulbound");
  const startHpPenalty = soulboundTiers > 0 ? Math.max(0.55, 1 - soulboundTiers * 0.08) : 1;
  const startHp = Math.min(maxHp, Math.max(1, Math.round(Math.min(run.hp, maxHp * startHpPenalty))));

  let startAtb = run.heir.classId === "duelist" ? 0.65 : 0.2;
  for (const c of run.charms) startAtb += c.atbStartBonus ?? 0;
  startAtb = Math.min(0.95, startAtb);

  let guardShield = Math.round(maxHp * sumEffect(run, "ward_burst"));
  if (run.weapon.awakening === "aegis_of_ash" || run.relic.awakening === "aegis_of_ash") {
    guardShield += Math.round(maxHp * 0.28);
  }

  const hero: CombatantState = {
    id: "hero",
    archetypeId: run.heir.classId,
    name: run.heir.name,
    spriteKey: `hero.${run.heir.classId}`,
    isHero: true,
    isBoss: false,
    isRival: false,
    isNemesis: false,
    family: "knight",
    slotIndex: 0,
    hp: startHp,
    maxHp,
    atb: startAtb,
    stats,
    alive: true,
    turnsTaken: 0,
    hitsTaken: 0,
    poisonStacks: 0,
    hexStacks: 0,
    guardShield,
    damageReduction: 0,
    phaseTriggered: false,
    windupTimer: 0
  };

  const enemies: CombatantState[] = [];
  const isBoss = node.type === "boss" && Boolean(BOSSES[floor]);
  const isOssuary = node.type === "ossuary";
  let nemesisBanner: string | undefined;
  let rivalBanner: string | undefined;

  if (isBoss) {
    const bossArch = BOSSES[floor]!;
    const bossUnit = buildEnemyCombatant(bossArch, floor, 0, save.dynastyAge, save, false);
    enemies.push(bossUnit);
    if (bossUnit.isNemesis && bossUnit.nemesisName) {
      nemesisBanner = `YOUR NEMESIS · SLAYER OF ${bossUnit.nemesisName.toUpperCase()}`;
    }
  } else {
    const pool = enemiesForFloor(floor);
    const huntedTiers = curseTierTotal(run, "hunted");
    const extraFromHunted = huntedTiers >= 3 ? 2 : huntedTiers >= 1 ? 1 : 0;
    const baseCount = Math.min(3, 1 + Math.floor((floor - 1) / 4)) + (isOssuary ? 1 : 0);
    const totalCount = Math.min(4, baseCount + extraFromHunted);

    // House Morrow Rival invasion check (from Floor 4+, once per run)
    const activeRival = save.nemeses.find((n) => n.isRival);
    const rivalChance = activeRival ? 0.28 : 0.14;
    if (floor >= 4 && !run.rivalSpawned && rng.chance(rivalChance)) {
      run.rivalSpawned = true;
      const rivalName = activeRival ? activeRival.name : rng.pick(RIVAL_CHAMPION_NAMES);
      const rivalArch = createRivalArchetype(rivalName);
      if (activeRival) rivalArch.id = activeRival.enemyId;
      const rivalUnit = buildEnemyCombatant(rivalArch, floor, 0, save.dynastyAge, save, false, totalCount);
      enemies.push(rivalUnit);
      rivalBanner = rivalUnit.isNemesis
        ? `RIVAL RETURNS · ${rivalName.toUpperCase()}`
        : `HOUSE MORROW CHAMPION · ${rivalName.toUpperCase()}`;
    }

    while (enemies.length < totalCount) {
      const arch = rng.pick(pool);
      enemies.push(buildEnemyCombatant(arch, floor, enemies.length, save.dynastyAge, save, isOssuary, totalCount));
    }
  }

  const events: CombatEvent[] = [
    { type: "battle.start", floor, biome, isBoss, nemesisBanner, rivalBanner }
  ];
  if (guardShield > 0) {
    events.push({ type: "status", targetId: "hero", label: `GUARD +${guardShield}`, color: "#6cb6ff" });
  }

  return {
    session: {
      floor,
      biome,
      isBoss,
      hero,
      enemies,
      elapsed: 0,
      dotTimer: 0,
      finished: false,
      won: false,
      firstStrikeReady: true,
      heroAttackCount: 0
    },
    events
  };
}

function effectiveHeroPowAndSpd(session: BattleSession, run: ActiveRunState): { pow: number; spd: number; crit: number } {
  const stance = STANCES[run.stance];
  const base = session.hero.stats;
  let powMult = stance.powMult;
  let spdMult = stance.spdMult;
  const crit = Math.min(90, base.crit + stance.critAdd);

  const missingPct = Math.max(0, 1 - session.hero.hp / Math.max(1, session.hero.maxHp));
  if (run.heir.classId === "reaver") {
    powMult += missingPct * 1.2;
    spdMult += missingPct * 0.9;
  }

  const curseTiers = totalCurseTiers(run.weapon) + totalCurseTiers(run.relic);
  if (run.heir.classId === "hexblade" && curseTiers > 0) {
    powMult += curseTiers * 0.18;
  }

  const bloodCurseBonus = BLOODLINES[run.heir.bloodline].cursePowerBonus ?? 0;
  if (bloodCurseBonus > 0 && curseTiers > 0) {
    powMult += curseTiers * bloodCurseBonus;
  }

  for (const charm of run.charms) {
    if (charm.cursePowBonus && curseTiers > 0) powMult += curseTiers * charm.cursePowBonus;
    if (charm.lowHpPowBonus && missingPct >= 0.5) powMult += charm.lowHpPowBonus;
  }

  return {
    pow: base.pow * powMult,
    spd: base.spd * spdMult,
    crit
  };
}

function applyDamageToHero(
  session: BattleSession,
  run: ActiveRunState,
  rawDamage: number,
  source: { name: string; archetypeId: string; isBoss: boolean; isRival: boolean },
  events: CombatEvent[],
  isDot = false
): number {
  const stance = STANCES[run.stance];
  const resFactor = Math.max(0.55, 1 - session.hero.stats.res * 0.015);
  const brittleTiers = curseTierTotal(run, "brittle");
  const brittleMult = isDot ? 1 : 1 + brittleTiers * 0.14 * resFactor;

  let dmg = rawDamage;
  if (!isDot) {
    const defMit = session.hero.stats.def * stance.defMult * 0.65;
    dmg = Math.max(2, (rawDamage - defMit) * stance.damageTakenMult * brittleMult);
  }
  dmg = Math.max(1, Math.round(dmg));

  // Absorb with Guard Shield first
  if (session.hero.guardShield > 0 && !isDot) {
    const absorbed = Math.min(session.hero.guardShield, dmg);
    session.hero.guardShield -= absorbed;
    dmg -= absorbed;
  }

  session.hero.hp = Math.max(0, session.hero.hp - dmg);
  if (session.hero.hp <= 0) {
    session.hero.alive = false;
    session.finished = true;
    session.won = false;
    session.killer = source;
    events.push({ type: "unit.died", unitId: "hero", killerId: source.archetypeId, isBoss: false, isRival: false });
    events.push({
      type: "battle.lost",
      floor: session.floor,
      killerName: source.name,
      killerArchetypeId: source.archetypeId,
      killerIsBoss: source.isBoss,
      killerIsRival: source.isRival
    });
  }
  return dmg;
}

function healHero(session: BattleSession, run: ActiveRunState, rawHeal: number, events: CombatEvent[], label?: string): number {
  if (!session.hero.alive || rawHeal <= 0) return 0;
  const hexTiers = curseTierTotal(run, "hexed");
  const mult = Math.max(0.4, 1 - hexTiers * 0.08);
  const amount = Math.max(1, Math.round(rawHeal * mult));
  const before = session.hero.hp;
  session.hero.hp = Math.min(session.hero.maxHp, session.hero.hp + amount);
  const actual = session.hero.hp - before;
  if (actual > 0) {
    events.push({ type: "heal", targetId: "hero", amount: actual, label });
  }
  return actual;
}

function handleEnemyKill(
  session: BattleSession,
  save: DynastySave,
  run: ActiveRunState,
  enemy: CombatantState,
  events: CombatEvent[]
): void {
  enemy.alive = false;
  run.kills += 1;
  if (enemy.isBoss) {
    run.bossesSlain += 1;
    run.forgesLeft += 1;
  }

  const isAvenging = Boolean(
    enemy.isNemesis &&
      save.nemeses.some((n) => n.enemyId === enemy.archetypeId && n.victims.length > 0)
  );

  // Credit kills to BOTH equipped weapon & relic so whichever passes on remembers the run!
  for (const item of [run.weapon, run.relic]) {
    item.kills += 1;
    item.killsByFamily[enemy.family] = (item.killsByFamily[enemy.family] ?? 0) + 1;
    if (enemy.isBoss) item.bossKills += 1;

    const gained = evaluateHeirloomTitles(item, { avengedNemesis: isAvenging });
    for (const t of gained) {
      events.push({ type: "title.earned", itemId: item.id, titleId: t, titleLabel: TITLES[t].label });
    }
    const awakened = tryAwakenHeirloom(item);
    if (awakened) {
      events.push({
        type: "awakening",
        itemId: item.id,
        awakenedName: getHeirloomDisplayName(item),
        awakeningLabel: AWAKENINGS[awakened].name
      });
    }
  }

  // Remove defeated Nemesis from active list
  if (isAvenging) {
    const idx = save.nemeses.findIndex((n) => n.enemyId === enemy.archetypeId);
    if (idx >= 0) save.nemeses.splice(idx, 1);
  }

  // On-kill healing (Templar passive + Crimson Tithe awakening)
  if (run.heir.classId === "templar") {
    healHero(session, run, session.hero.maxHp * 0.06, events, "SANCTIFY");
  }
  if (run.weapon.awakening === "crimson_tithe" || run.relic.awakening === "crimson_tithe") {
    healHero(session, run, session.hero.maxHp * 0.1, events, "TITHE");
  }

  events.push({
    type: "unit.died",
    unitId: enemy.id,
    killerId: "hero",
    isBoss: enemy.isBoss,
    isRival: enemy.isRival
  });
}

function applyDamageToEnemy(
  session: BattleSession,
  save: DynastySave,
  run: ActiveRunState,
  enemy: CombatantState,
  rawDamage: number,
  crit: boolean,
  events: CombatEvent[],
  options: { label?: string; heavy?: boolean; isCounter?: boolean; allowEcho?: boolean } = {}
): number {
  if (!enemy.alive) return 0;

  const isBossOrRival = enemy.isBoss || enemy.isRival;
  const weaponMult = getDamageMultAgainst(run.weapon, enemy.family, isBossOrRival);
  const relicMult = getDamageMultAgainst(run.relic, enemy.family, isBossOrRival);
  const titleMult = weaponMult * relicMult;

  const hexMult = enemy.hexStacks > 0 ? 1 + Math.min(0.45, enemy.hexStacks * 0.15) : 1;
  const execVal = sumEffect(run, "execute");
  const execMult = execVal > 0 && enemy.hp / enemy.maxHp <= 0.35 ? 1 + execVal : 1;

  const critMult = crit ? (run.heir.classId === "duelist" ? 2.1 : 1.75) : 1;
  const defMit = enemy.stats.def * 0.45;
  const dmg = Math.max(
    2,
    Math.round((rawDamage * titleMult * hexMult * execMult * critMult - defMit) * (1 - enemy.damageReduction))
  );

  enemy.hp = Math.max(0, enemy.hp - dmg);
  enemy.hitsTaken += 1;

  if (options.isCounter) {
    events.push({ type: "counter", attackerId: "hero", targetId: enemy.id, damage: dmg, label: options.label ?? "COUNTER" });
  } else {
    events.push({
      type: "attack",
      attackerId: "hero",
      targetId: enemy.id,
      damage: dmg,
      crit,
      label: options.label,
      heavy: options.heavy || crit
    });
  }

  // Lifesteal
  let ls = sumEffect(run, "lifesteal");
  if (run.weapon.awakening === "crimson_tithe" || run.relic.awakening === "crimson_tithe") ls += 0.2;
  if (ls > 0) healHero(session, run, dmg * ls, events);

  // Templar crit heal
  if (crit && run.heir.classId === "templar") {
    healHero(session, run, session.hero.maxHp * 0.06, events);
  }

  // Hex application (Hexblade, Hex Touch, Oathbreaker awakening)
  const hexTouch = sumEffect(run, "hex_touch");
  const curseTiers = totalCurseTiers(run.weapon) + totalCurseTiers(run.relic);
  if (
    (run.heir.classId === "hexblade" && curseTiers > 0) ||
    hexTouch > 0 ||
    run.weapon.awakening === "oathbreaker" ||
    run.relic.awakening === "oathbreaker"
  ) {
    if (enemy.hexStacks < 3) {
      enemy.hexStacks += 1;
      events.push({ type: "status", targetId: enemy.id, label: "HEX", color: "#c678ff" });
    }
  }

  if (enemy.hp <= 0) {
    handleEnemyKill(session, save, run, enemy, events);
    return dmg;
  }

  // Hollow Father 50% HP phase shift
  if (enemy.archetype?.specialKind === "unmaking" && !enemy.phaseTriggered && enemy.hp <= enemy.maxHp * 0.5) {
    enemy.phaseTriggered = true;
    enemy.pendingSpecial = enemy.archetype.specialName;
    enemy.windupTimer = 0.5;
    events.push({ type: "boss.windup", attackerId: enemy.id, specialName: "Unmaking" });
  }

  // Grave Echo awakening: phantom follow-up on crits
  if (
    crit &&
    options.allowEcho !== false &&
    enemy.alive &&
    (run.weapon.awakening === "grave_echo" || run.relic.awakening === "grave_echo")
  ) {
    applyDamageToEnemy(session, save, run, enemy, rawDamage * 0.45, false, events, {
      label: "GRAVE ECHO",
      allowEcho: false
    });
  }

  return dmg;
}

/** Advances deterministic combat simulation by `dt` seconds. Returns all semantic events emitted. */
export function stepBattle(
  session: BattleSession,
  save: DynastySave,
  run: ActiveRunState,
  dt: number,
  rng: SeededRng
): CombatEvent[] {
  if (session.finished) return [];
  const events: CombatEvent[] = [];

  session.elapsed += dt;
  session.dotTimer += dt;

  // 1-second DoT tick (Bloodthirst curse, Poison, Hex burn)
  while (session.dotTimer >= 1 && !session.finished) {
    session.dotTimer -= 1;

    const bloodTiers = curseTierTotal(run, "bloodthirst");
    if (bloodTiers > 0 && session.hero.alive) {
      const resFactor = Math.max(0.55, 1 - session.hero.stats.res * 0.018);
      const tick = Math.max(1, Math.round(bloodTiers * 2.5 * resFactor));
      events.push({ type: "dot", targetId: "hero", damage: tick, kind: "bloodthirst" });
      applyDamageToHero(
        session,
        run,
        tick,
        { name: "Bloodthirst Curse", archetypeId: "curse_bloodthirst", isBoss: false, isRival: false },
        events,
        true
      );
      // Reaver turns Bloodthirst self-bleed into ATB surge
      if (session.hero.alive && run.heir.classId === "reaver") {
        session.hero.atb = Math.min(1, session.hero.atb + 0.05 * bloodTiers);
      }
      if (session.finished) break;
    }

    if (session.hero.poisonStacks > 0 && session.hero.alive) {
      const tick = Math.max(1, Math.round(session.hero.poisonStacks));
      session.hero.poisonStacks = Math.max(0, session.hero.poisonStacks - 1);
      events.push({ type: "dot", targetId: "hero", damage: tick, kind: "poison" });
      applyDamageToHero(
        session,
        run,
        tick,
        { name: "Plague Poison", archetypeId: "plague_ghoul", isBoss: false, isRival: false },
        events,
        true
      );
      if (session.finished) break;
    }

    for (const enemy of session.enemies) {
      if (!enemy.alive || enemy.hexStacks <= 0) continue;
      const hexDmg = Math.max(2, Math.round(enemy.hexStacks * (3 + session.hero.stats.res * 0.35)));
      enemy.hp = Math.max(0, enemy.hp - hexDmg);
      events.push({ type: "dot", targetId: enemy.id, damage: hexDmg, kind: "hex" });
      if (enemy.hp <= 0) {
        handleEnemyKill(session, save, run, enemy, events);
      }
    }
  }

  if (session.finished) {
    run.hp = session.hero.hp;
    return events;
  }

  // Advance Hero ATB
  const { pow: heroPow, spd: heroSpd, crit: heroCrit } = effectiveHeroPowAndSpd(session, run);
  session.hero.atb += (heroSpd / 16) * dt;

  if (session.hero.atb >= 1 && session.hero.alive) {
    session.hero.atb -= 1;
    session.hero.turnsTaken += 1;
    session.heroAttackCount += 1;

    const living = session.enemies.filter((e) => e.alive);
    if (living.length > 0) {
      // Focus priority: Siren healer first, else frontmost living enemy
      const target = living.find((e) => e.archetype?.healsAlliesEvery) ?? living[0]!;

      let atkPow = heroPow * rng.range(0.92, 1.08);
      let label: string | undefined;
      if (session.firstStrikeReady) {
        session.firstStrikeReady = false;
        const fs = sumEffect(run, "first_strike");
        if (fs > 0) {
          const mult = run.heir.classId === "duelist" ? fs * 2 : fs;
          atkPow *= 1 + mult;
          label = "FIRST STRIKE";
        }
      }

      const crit = rng.chance(heroCrit / 100);
      applyDamageToEnemy(session, save, run, target, atkPow, crit, events, { label });

      // Soul Cleave awakening: every 3rd attack hits all living enemies
      if (
        session.heroAttackCount % 3 === 0 &&
        (run.weapon.awakening === "soul_cleave" || run.relic.awakening === "soul_cleave")
      ) {
        for (const foe of session.enemies) {
          if (foe.alive && foe.id !== target.id) {
            applyDamageToEnemy(session, save, run, foe, heroPow * 0.55, false, events, {
              label: "SOUL CLEAVE",
              allowEcho: false
            });
          }
        }
      }
    }
  }

  // Check victory
  if (session.enemies.every((e) => !e.alive)) {
    session.finished = true;
    session.won = true;
    run.hp = session.hero.hp;
    const boss = session.enemies.find((e) => e.isBoss);
    events.push({
      type: "battle.won",
      floor: session.floor,
      isBoss: session.isBoss,
      bossName: boss?.name,
      curseBroken: session.floor === MAX_FLOOR && Boolean(boss)
    });
    return events;
  }

  // Advance Enemy ATB & boss windups
  for (const enemy of session.enemies) {
    if (!enemy.alive || session.finished) continue;

    if (enemy.windupTimer > 0) {
      enemy.windupTimer -= dt;
      if (enemy.windupTimer <= 0 && enemy.pendingSpecial) {
        const spName = enemy.pendingSpecial;
        enemy.pendingSpecial = undefined;
        const kind = enemy.archetype?.specialKind;
        const mult = kind === "unmaking" ? 1.55 : kind === "heartbeat" ? 1.5 : 1.38;
        const dealt = applyDamageToHero(
          session,
          run,
          enemy.stats.pow * mult,
          { name: enemy.name, archetypeId: enemy.archetypeId, isBoss: enemy.isBoss, isRival: enemy.isRival },
          events
        );
        let bossHeal: number | undefined;
        if (kind === "lament" || kind === "heartbeat") {
          const healAmt = Math.round(enemy.maxHp * (kind === "heartbeat" ? 0.06 : 0.08));
          enemy.hp = Math.min(enemy.maxHp, enemy.hp + healAmt);
          bossHeal = healAmt;
        }
        events.push({
          type: "boss.special",
          attackerId: enemy.id,
          targetId: "hero",
          specialName: spName,
          damage: dealt,
          heal: bossHeal
        });
      }
      continue;
    }

    enemy.atb += (enemy.stats.spd / 18) * dt;
    if (enemy.atb >= 1) {
      enemy.atb -= 1;
      enemy.turnsTaken += 1;

      // Siren ally heal
      if (enemy.archetype?.healsAlliesEvery && enemy.turnsTaken % enemy.archetype.healsAlliesEvery === 0) {
        const injured = session.enemies
          .filter((e) => e.alive)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (injured) {
          const amt = Math.round(injured.maxHp * 0.16);
          injured.hp = Math.min(injured.maxHp, injured.hp + amt);
          events.push({ type: "heal", targetId: injured.id, amount: amt, label: "SIREN SONG" });
          continue;
        }
      }

      // Boss / Rival windup telegraph
      if (enemy.archetype?.specialEvery && enemy.archetype.specialName && enemy.turnsTaken % enemy.archetype.specialEvery === 0) {
        enemy.pendingSpecial = enemy.archetype.specialName;
        enemy.windupTimer = 0.65;
        events.push({ type: "boss.windup", attackerId: enemy.id, specialName: enemy.archetype.specialName });
        continue;
      }

      // Standard enemy attack
      const crit = rng.chance(enemy.stats.crit / 100);
      const raw = enemy.stats.pow * rng.range(0.9, 1.1) * (crit ? 1.4 : 1);
      const dealt = applyDamageToHero(
        session,
        run,
        raw,
        { name: enemy.name, archetypeId: enemy.archetypeId, isBoss: enemy.isBoss, isRival: enemy.isRival },
        events
      );
      events.push({ type: "attack", attackerId: enemy.id, targetId: "hero", damage: dealt, crit });

      if (!session.hero.alive) break;
      session.hero.hitsTaken += 1;

      if (enemy.archetype?.poisonOnHit) {
        session.hero.poisonStacks = Math.min(15, session.hero.poisonStacks + enemy.archetype.poisonOnHit);
        events.push({ type: "status", targetId: "hero", label: "POISON", color: "#76e07d" });
      }

      // Thorns reflection
      const thornsPct = sumEffect(run, "thorns") + STANCES[run.stance].thornsBonus + (run.heir.classId === "oathknight" ? 0.14 : 0);
      if (thornsPct > 0 && enemy.alive) {
        const thornsDmg = Math.max(2, Math.round(dealt * thornsPct));
        enemy.hp = Math.max(0, enemy.hp - thornsDmg);
        events.push({ type: "thorns", sourceId: "hero", targetId: enemy.id, damage: thornsDmg });
        if (enemy.hp <= 0) handleEnemyKill(session, save, run, enemy, events);
      }

      // Oathknight Bulwark Guard + every-3rd-hit counter-slash
      if (run.heir.classId === "oathknight" && session.hero.alive) {
        session.hero.guardShield += Math.max(2, Math.round(session.hero.stats.def * 0.45));
        if (session.hero.hitsTaken % 3 === 0 && enemy.alive) {
          applyDamageToEnemy(session, save, run, enemy, heroPow * 1.4, false, events, {
            isCounter: true,
            label: "BULWARK"
          });
        }
      }
    }
  }

  // Re-check victory in case Thorns or Bulwark Counter finished the last enemy
  if (!session.finished && session.enemies.every((e) => !e.alive)) {
    session.finished = true;
    session.won = true;
    const boss = session.enemies.find((e) => e.isBoss);
    events.push({
      type: "battle.won",
      floor: session.floor,
      isBoss: session.isBoss,
      bossName: boss?.name,
      curseBroken: session.floor === MAX_FLOOR && Boolean(boss)
    });
  }

  run.hp = session.hero.hp;
  return events;
}
