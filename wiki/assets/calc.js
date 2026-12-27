window.Calc=(()=>{// The damage and effective health calculator. Every formula is a copy of a rule in the game code,
// and its comment names the class and method of that rule. Attack timing and hit counts are not
// formulas: they come from fights in the real game code (see lib/sim.mjs).
//
// scripts/wiki.mjs also puts this file into a browser script for the calculator page. So it cannot
// import anything, and every export must begin its own line.

/** @typedef {Record<string, number>} Modifiers Such as { alldamage: 0.2, maxhealthflat: 50 }. */

/** These modifiers multiply. All others add (BuffModifiers, ModifierList). */
const MULTIPLY = new Set([
  'incomingdamagemod',
  'outgoingdamagemod',
  'knockbackincomingmod',
  'potionduration',
]);

/**
 * Nobody takes this many boss hits in one fight. Without a limit, armor that turns hits into
 * 1 damage beats every weapon.
 */
const ENOUGH_HITS = 30;

const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Adds up modifier lists as the game's buff manager does.
 * @param {(Modifiers | null | undefined)[]} lists
 * @returns {Modifiers}
 */
function sumModifiers(lists) {
  const total = {};
  for (const list of lists) {
    for (const [name, value] of Object.entries(list || {})) {
      if (typeof value !== 'number') continue;
      if (MULTIPLY.has(name)) total[name] = (total[name] ?? 1) * value;
      else total[name] = (total[name] ?? 0) + value;
    }
  }
  return total;
}

/**
 * GameDamage.getTotalDamage: each point of armor that is left after penetration removes half a
 * point of damage.
 */
function armorReduction(armor, penetration = 0) {
  return Math.max(0, armor - penetration) * 0.5;
}

/** GameDamage.getArmorPenBuffed */
function armorPen(weaponPen, modifiers = {}) {
  const flat = modifiers.armorpenflat || 0;
  return Math.trunc((weaponPen + flat) * (1 + (modifiers.armorpen || 0)));
}

/** The game itself spells this one name without the "d" (BuffModifiers.RANGED_DAMAGE). */
const damageKey = type => (type === 'ranged' ? 'rangedamage' : `${type}damage`);

/** GameDamage.getBuffedDamage: all-damage and type damage add up, and then multiply the base. */
function buffedDamage(base, type, modifiers) {
  const factor = 1 + (modifiers.alldamage || 0) + (modifiers[damageKey(type)] || 0);
  return base * Math.max(0, factor);
}

function critChance(weaponCrit, type, modifiers = {}) {
  const chance = weaponCrit + (modifiers.critchance || 0) + (modifiers[`${type}critchance`] || 0);
  return Math.min(1, Math.max(0, chance));
}

/** A critical hit does 2 times the damage before other bonuses. */
function critMultiplier(type, modifiers) {
  return 2 + (modifiers.critdamage || 0) + (modifiers[`${type}critdamage`] || 0);
}

/**
 * The average damage of one hit. The game rolls 80% to 120% and drops the fraction, so the average
 * is half a point lower.
 */
function averageHit({
  base,
  type,
  pen = 0,
  crit = 0,
  armor = 0,
  modifiers = {},
  targetIncoming = 1,
}) {
  const normal = Math.max(
    0,
    buffedDamage(base, type, modifiers) - armorReduction(armor, armorPen(pen, modifiers)),
  );
  const critBonus = critChance(crit, type, modifiers) * (critMultiplier(type, modifiers) - 1);
  const rolled = normal * (1 + critBonus) * targetIncoming * (modifiers.outgoingdamagemod ?? 1);
  return Math.max(1, rolled - 0.5);
}

/** ToolItem.getAttackSpeedModifier */
function attackSpeed(type, modifiers = {}) {
  return Math.max(0, 1 + (modifiers.attackspeed || 0) + (modifiers[`${type}attackspeed`] || 0));
}

/** The game updates 20 times a second, and one kind of hit lands at most once in each update. */
const TICKS_PER_SECOND = 20;

/** Some lists have one entry for each tier, and others only one entry for all tiers. */
const atTier = (values, tier) =>
  Array.isArray(values) ? values[Math.min(tier, values.length - 1)] : values;

/** The measured hits of a weapon at the highest measured tier that is not above `tier`. */
function hitsAtTier(src, tier) {
  const measured = Object.keys(src ?? {}).map(Number);
  return src?.[Math.max(...measured.filter(at => at <= tier))] ?? [];
}

/**
 * Hits a second with a speed bonus. `speedGain` is the part of the bonus that a test fight measured
 * (data/profiles.json).
 */
function hitsPerSecond(hits, speedGain, bonus) {
  const faster = hits * (1 + bonus * speedGain);
  return bonus > 0 ? Math.min(faster, Math.max(hits, TICKS_PER_SECOND)) : faster;
}

/** Mob.getArmor */
function totalArmor(modifiers = {}) {
  return Math.max(0, (modifiers.armorflat || 0) * (1 + (modifiers.armor || 0)));
}

/** PlayerMob.getMaxHealth */
function maxHealth(base, modifiers = {}) {
  const flat = modifiers.maxhealthflat || 0;
  return Math.max(1, Math.round((base + flat) * (1 + (modifiers.maxhealth || 0))));
}

function maxResilience(modifiers) {
  const flat = modifiers.maxresilienceflat || 0;
  return Math.max(0, Math.round(flat * (1 + (modifiers.maxresilience || 0))));
}

/** This trinket follows your health, so the fixed numbers that the extractor saw are only a sample. */
const CLOCKWORK_HEART = 'clockworkheart';

/**
 * Adds the bonuses that grow with another stat: ClockworkHeartBuff, and then AmethystSetBonusBuff and
 * RubySetBonusBuff, which read the resilience that the heart gives.
 */
function withGrowingBonuses(modifiers, { baseHealth, hasClockworkHeart, setBonus }) {
  const lists = [modifiers];
  if (hasClockworkHeart) {
    // The heart adds the half that it took back before it takes half again, so a health bonus in
    // percent makes the part that it turns smaller.
    const turned = maxHealth(baseHealth, modifiers) / (1 + (modifiers.maxhealth || 0) / 2) / 2;
    const half = Math.trunc(turned);
    lists.push({ maxhealthflat: -half, maxresilienceflat: half });
  }
  const resilience = maxResilience(sumModifiers(lists));
  if (setBonus === 'amethystsetbonus') lists.push({ alldamage: resilience / 1000 });
  if (setBonus === 'rubysetbonus') lists.push({ maxsummons: Math.floor(resilience / 150) });
  return sumModifiers(lists);
}

/**
 * How much damage a boss must send before you die.
 *
 * The game multiplies a hit by `scale` before armor (GameDamage.getDamageModifier). So each point of
 * armor always removes half a point, and armor alone does not keep up with the incursion tiers.
 * @param {object} fight
 * @param {number} [fight.baseHealth]
 * @param {Modifiers} [fight.modifiers]
 * @param {number[]} fight.hits The damage of each attack of the boss, before armor.
 * @param {number} [fight.scale] The damage bonus of the incursion tier or of the difficulty.
 * @param {number} [fight.seconds] The length of the fight, for health regeneration.
 * @param {number} [fight.resilience] What you have when a hit lands.
 * @param {number} [fight.incoming] One more factor on the damage that you take.
 */
function effectiveHealth({
  baseHealth = 100,
  modifiers = {},
  hits,
  scale = 1,
  seconds = 60,
  resilience = maxResilience(modifiers) * 0.5,
  incoming = 1,
}) {
  const armor = totalArmor(modifiers);
  const multiplier = (modifiers.incomingdamagemod ?? 1) * incoming;
  const sent = average(hits) * scale;
  const taken = average(hits.map(hit => damageTaken(hit * scale, armor, multiplier)));
  const regenerated = Math.max(0, modifiers.combathealthregenflat || 0) * seconds;
  const pool = maxHealth(baseHealth, modifiers) + resilience + regenerated;
  const hitsToDie = pool / taken;
  return {
    pool,
    taken,
    sent,
    hits: hitsToDie,
    ehp: hitsToDie * sent,
    useful: Math.min(hitsToDie, ENOUGH_HITS) * sent,
  };
}

/**
 * The average damage of one enemy hit on you. `hit` already has the bonus of the tier, and only
 * `multiplier` comes after armor. A hit always does 1 or more.
 */
function damageTaken(hit, armor, multiplier = 1) {
  return Math.max(1, (hit - armorReduction(armor)) * multiplier);
}

/**
 * One number for a loadout. `alpha` is the weight of damage. The rest is the weight of the useful
 * part of effective health.
 */
function score(dps, ehp, alpha = 0.5) {
  return Math.max(dps, 1e-6) ** alpha * Math.max(ehp, 1e-6) ** (1 - alpha);
}
return{sumModifiers,averageHit,atTier,attackSpeed,hitsAtTier,hitsPerSecond,totalArmor,maxHealth,effectiveHealth,CLOCKWORK_HEART,withGrowingBonuses}})();