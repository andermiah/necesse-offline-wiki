// Turns game records into links, icons and sentences. The page generator runs this file in Node and
// the browser loads it as a classic script, so it has no imports and never touches the page.
//
// The browser loads all records at once, so lib/db.mjs packs them under short keys. The common ones:
//   item    n name, i icon, t kind, r rarity, s first stage, v sale value, k stack size,
//           ob obtainable, tip tooltip lines, src sources, x items that do not work with it,
//           up upgrade costs, f facts, fc code behind the facts, bf buff and its seconds, o as an
//           object in the world, fl as a floor, pl places with it in a chest, bi biomes with it
//   item.w  weapon: d damage, c crit chance and p armor penetration by tier, dt damage type,
//           a milliseconds for one attack, r range, kb knockback, m mana, sl minion slots
//   item.a  armor: ar armor by tier, m modifiers
//   mob     n name, i icon, b boss, h hostile, hp health, ar armor, sp speed, st attacks,
//           lo loot, lv loot value, wh where it spawns, pl structures with it, f and fc as above,
//           guide its boss page
//   buff    n name, i icon, m modifiers, k most stacks, c a player can cancel it, f and fc as above,
//           items and mobs that give it
(() => {
  const ICONS_PER_ROW = 64;
  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const GROUP_NAMES = {
    anylog: 'any log',
    anystone: 'any stone',
    anysapling: 'any sapling',
    anycompostable: 'any plant waste',
    anygrassseed: 'any grass seed',
    anycommonfish: 'any common fish',
    anyrawmeat: 'any raw meat',
    anyfruit: 'any fruit',
    anywrappingpaper: 'any wrapping paper',
    anycookedfood: 'any cooked food',
    anycoolingfuel: 'any cooling fuel',
    anygem: 'any gem',
    anyflower: 'any flower',
    anytier1essence: 'any tier 1 essence',
    anytier2essence: 'any tier 2 essence',
    anytier3essence: 'any tier 3 essence',
  };
  const TAG_CLASSES = {
    'Game data': 't-g',
    Calculated: 't-c',
    'Player report': 't-p',
    Untested: 't-u',
  };
  const LAYER_NAMES = { surface: 'surface', cave: 'caves', deepcave: 'deep caves' };
  const EVENT_NAMES = {
    completetieroneincursion: 'you complete a tier 1 incursion',
    completetierfiveincursion: 'you complete a tier 5 incursion',
    exploringnecesse: 'the journal chapter Exploring Necesse',
  };
  /** How much work each kind of source is for a player. A low number is easy. */
  const EFFORT = {
    recipe: 0,
    upgrade: 0,
    gather: 0,
    structure: 1,
    crop: 1,
    shop: 1,
    object: 1,
    drop: 2,
    incursion: 2,
    chest: 3,
    fishing: 3,
    biomedrop: 4,
  };
  /** What an object counts as in the room of a settler. The other words of the game are plain. */
  const ROOM_USES = {
    goldfurniture: 'gold furniture',
    happinessobject: 'happiness item',
    lights: 'light',
    metalwork: 'metal station',
    musicplayer: 'music player',
    potionwork: 'potion station',
  };
  const roomUses = (uses = []) => uses.map(use => ROOM_USES[use] ?? use).join(', ');

  /** The text after the number of each modifier. A % at the start means that the value is a share. */
  const MODIFIER_TEXT = {
    alldamage: '% damage',
    damage: '% damage',
    critchance: '% crit chance',
    critdamage: '% crit damage',
    attackspeed: '% attack speed',
    speed: '% movement speed',
    armorflat: ' armor',
    armor: '% armor',
    armorpenflat: ' armor penetration',
    maxhealthflat: ' max health',
    maxhealth: '% max health',
    maxsummons: ' max summons',
    summonsspeed: '% minion movement speed',
    summonstargetrange: '% summon range',
    summontargetrange: '% summon range',
    manausage: '% mana usage',
    maxmana: '% max mana',
    maxmanaflat: ' max mana',
    maxresilienceflat: ' max resilience',
    resiliencegain: '% resilience gain',
    resiliencedecay: '% resilience decay',
    resilienceregenflat: ' resilience a second',
    combathealthregenflat: ' health a second',
    combathealthregen: '% health regen',
    combatmanaregen: '% mana regen',
    combatmanaregenflat: ' mana a second',
    basehealthregenflat: ' health a second out of combat',
    basemanaregenflat: ' mana a second out of combat',
    staminacapacity: '% stamina',
    staminaregen: '% stamina regen',
    projectilevelocity: '% projectile speed',
    velocity: '% projectile speed',
    projectilebounces: ' projectile bounces',
    dashstacks: ' dash charges',
    dashcooldown: '% dash cooldown',
    miningspeed: '% mining speed',
    tooldamage: '% tool damage',
    miningrange: ' mining range',
    buildingspeed: '% building speed',
    buildrange: ' build range',
    arrowusage: '% arrow use',
    bulletusage: '% bullet use',
    lifeessencegain: '% life essence chance',
    lifeessenceduration: '% life essence time',
    glyphduration: '% glyph time',
    attackmovementmod: '% slow while attacking',
    knockbackout: '% knockback',
    knockback: '% knockback',
    knockbackin: '% knockback taken',
    incomingdamagemod: '% damage taken',
    outgoingdamagemod: '% damage dealt',
    range: '% range',
    targetrange: '% enemy sight range',
    swimspeed: '% swim speed',
    slow: '% slow',
    fishinglines: ' fishing lines',
    fishingpower: ' fishing power',
    maxfoodbuffs: ' food buffs',
    itempickuprange: ' pickup range',
    mobspawnrate: '% enemy spawn rate',
    mobspawncap: '% enemy limit',
    extendedmapdiscovery: ' map range',
    speedflat: ' movement speed',
    // The game counts these for each second.
    poisondamageflat: ' poison damage a second',
    firedamageflat: ' fire damage a second',
    frostdamageflat: ' frost damage a second',
    bleeddamageflat: ' bleed damage a second',
    firedamage: '% fire damage taken',
    basehealthregen: '% health regen out of combat',
    basemanaregen: '% mana regen out of combat',
    tooldamageflat: ' tool damage',
    mobspawnlightthreshold: ' light at which enemies still spawn',
    friction: '% grip on the ground',
    blindness: '% darker view',
  };
  for (const type of ['melee', 'ranged', 'magic', 'summon']) {
    // The game spells this one name without the "d".
    MODIFIER_TEXT[type === 'ranged' ? 'rangedamage' : `${type}damage`] = `% ${type} damage`;
    MODIFIER_TEXT[`${type}critchance`] = `% ${type} crit chance`;
    MODIFIER_TEXT[`${type}critdamage`] = `% ${type} crit damage`;
    MODIFIER_TEXT[`${type}attackspeed`] = `% ${type} attack speed`;
  }

  const esc = text => String(text ?? '').replace(/[&<>"]/g, character => ESCAPES[character]);
  const num = (value, digits = 0) =>
    value == null || Number.isNaN(value)
      ? ''
      : Number(value).toLocaleString('en-US', { maximumFractionDigits: digits });
  const pct = (share, digits = 0) => `${num(share * 100, digits)}%`;
  const tag = evidence => `<span class="tag ${TAG_CLASSES[evidence] || 't-u'}">${evidence}</span>`;
  const layer = id => LAYER_NAMES[id] || id;
  /** Values by upgrade tier stop at the last tier that changes something. */
  const atTier = (values, tier) => values[Math.min(tier, values.length - 1)];

  const icon = (sheet, index, size) => {
    if (index == null) return '<i class="ic none" aria-hidden="true"></i>';
    const column = index % ICONS_PER_ROW;
    const line = Math.floor(index / ICONS_PER_ROW);
    const scale = size === 32 ? '' : `;--s:${size / 32}`;
    return `<i class="ic ${sheet}" style="--x:${column};--y:${line}${scale}" aria-hidden="true"></i>`;
  };

  /** A line of an infobox, or nothing when the value is not known. */
  const infoRow = (heading, value) =>
    value === '' || value == null ? '' : `<tr><th>${heading}</th><td>${value}</td></tr>`;
  const infobox = (picture, name, rows) =>
    [
      '<aside class="infobox">',
      `<div class="pic">${picture}</div>`,
      `<h2 class="name">${name}</h2>`,
      `<table>${rows.join('')}</table>`,
      '</aside>',
    ].join('');

  const modifierText = key => MODIFIER_TEXT[key.replace(/[<>]=$/, '')];
  /** These multiply, so the game stores 0.9 for 10% less. The slow while attacking is a share. */
  const isMultiplier = key =>
    key === 'knockbackin' || (key.endsWith('mod') && key !== 'attackmovementmod');
  const describeModifier = ([key, value]) => {
    const text = modifierText(key);
    // The game also stores limits, such as "slow<=", under the name of the modifier.
    const limit = key.match(/[<>]=$/)?.[0];
    if (limit) {
      if (limit === '<=' && value === 0) return `0${text}`;
      const amount = num(text.startsWith('%') ? value * 100 : value, 2);
      return `${limit === '<=' ? 'at most' : 'at least'} ${amount}${text}`;
    }
    // The game treats a product below 0 as 0, so nothing goes lower than 100% less.
    const change = isMultiplier(key) ? Math.max(0, value) - 1 : value;
    const amount = num(text.startsWith('%') ? change * 100 : change, 2);
    return (change > 0 ? '+' : '') + amount + text;
  };
  const mods = modifiers =>
    Object.entries(modifiers || {})
      .filter(([key, value]) => typeof value === 'number' && modifierText(key))
      // A limit or a factor of 0 says a lot, and a bonus of 0 says nothing.
      .filter(([key, value]) => value !== 0 || key.endsWith('=') || isMultiplier(key))
      .map(describeModifier);
  /** Pages show the armor points on their own, so this leaves them out. */
  const armorBonuses = armor =>
    mods(armor.m)
      .filter(text => !/^\+\d+ armor$/.test(text))
      .join('<br>');

  const chance = source => {
    if (source.rotation || source.chance === 0) return 'one of its rotating rewards';
    if (source.chance >= 0.995) return 'always';
    return `${pct(source.chance, source.chance < 0.02 ? 1 : 0)} chance`;
  };
  /** Makes a title from the name of a loot table in the game code. */
  const lootTableName = id =>
    id
      .replace(/LootTable$/, '')
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, first => first.toUpperCase());

  const makeLinks = DB => {
    const itemIcon = (id, size = 32) => icon('items', DB.items[id]?.i, size);
    const mobIcon = (id, size = 32) => icon('mobs', DB.mobs[id]?.i, size);
    const name = id => {
      return DB.items[id]?.n || GROUP_NAMES[id] || id;
    };
    const item = (id, { plain, label } = {}) => {
      const record = DB.items[id];
      if (!record) return `<span>${esc(name(id))}</span>`;
      const text = `<span>${esc(label || record.n)}</span>`;
      return `<a class="it r-${record.r}" href="item.html#${id}">${plain ? '' : itemIcon(id)}${text}</a>`;
    };
    const mob = (id, { plain } = {}) => {
      const record = DB.mobs[id];
      if (!record) return `<span>${esc(id)}</span>`;
      const href = record.guide ? `boss-${record.guide}.html` : `mob.html#${id}`;
      return `<a class="it" href="${href}">${plain ? '' : mobIcon(id)}<span>${esc(record.n)}</span></a>`;
    };
    /** An item in a slot of the game's inventory. */
    const slot = (id, size = 48) => {
      const style = `style="--slot:${size}px"`;
      if (!id) return `<span class="slot empty" ${style}></span>`;
      const title = esc(name(id));
      return [
        `<a class="slot" ${style} href="item.html#${id}" title="${title}">`,
        itemIcon(id, size > 40 ? 32 : 24),
        `<span class="sr">${title}</span>`,
        '</a>',
      ].join('');
    };
    const tech = id => DB.tech[id] || id;
    /** The name of a crafting station, as a link to it. */
    const station = id => {
      const object = DB.stations[id];
      return DB.items[object] ? item(object, { label: tech(id) }) : esc(tech(id)).toLowerCase();
    };
    const biome = id => DB.biomes[id]?.n || id;
    const link = (href, text) => `<a href="${href}">${text}</a>`;
    /** A biome and its layer. The layer is empty for a biome that has only one. */
    const place = (id, layerId) => {
      // Mobs without a spawn table have a description of the place instead.
      if (id === 'placed') return esc(layerId);
      const { n: title, p: page } = DB.biomes[id] ?? { n: id };
      const isLayer = layerId in LAYER_NAMES;
      const text = esc(isLayer ? `${title} ${layer(layerId)}` : title);
      return page ? link(isLayer ? `${page}#${layerId}` : page, text) : text;
    };
    const structure = id => link(`structure-${id}.html`, esc(DB.structures[id]));
    const buff = id => {
      const record = DB.buffs[id];
      if (!record) return `<span>${esc(id)}</span>`;
      const picture = record.i == null ? '' : icon('buffs', record.i, 32);
      return `<a class="it" href="buff.html#${id}">${picture}<span>${esc(record.n)}</span></a>`;
    };
    /** A settler with a shop, as a link to the enemy page that also holds the animals. */
    const shop = id => (DB.mobs[id] ? mob(id) : esc(DB.shops[id] || id));

    const LINK_TO = { buff, object: item, biome: place, structure, item, mob };
    /** Escapes a text and turns each [[id]] or [[kind:id]] in it into a link. */
    const rich = text =>
      esc(text).replace(/\[\[(?:([a-z]+):)?([a-z0-9]+)\]\]/g, (_, kind, id) => {
        if (kind) return LINK_TO[kind](id);
        return DB.items[id] || !DB.mobs[id] ? item(id) : mob(id);
      });
    /** The facts that people read from the game code, with the lines that prove them. */
    const facts = ({ f, fc }) => {
      if (!f) return '';
      const list = f.map(fact => `<li>${rich(fact)}</li>`).join('');
      return `<ul>${list}</ul><p class="src">Source: ${esc(fc.join(', '))}</p>`;
    };
    const amountOf = ([id, amount]) => (amount > 1 ? `${num(amount)} ` : '') + item(id);
    const list = ingredients => ingredients.map(amountOf).join(', ');
    return {
      itemIcon,
      mobIcon,
      buffIcon: (id, size = 32) => icon('buffs', DB.buffs[id]?.i, size),
      name,
      item,
      mob,
      buff,
      slot,
      tech,
      station,
      biome,
      place,
      structure,
      shop,
      rich,
      facts,
      list,
    };
  };

  /** Says what a shop wants before it sells something. */
  const makeRequirementText = (DB, { item, mob }) => {
    const goal = id => {
      const enemy = id.replace(/^defeat/, '');
      if (EVENT_NAMES[id]) return EVENT_NAMES[id];
      if (DB.mobs[enemy]) return mob(enemy, { plain: true });
      if (DB.items[id]) return `you have ${item(id, { plain: true })}`;
      return `you wear the ${esc(id)} costume`;
    };
    /** A number below 1 is a chance, a larger one counts journal steps, and a list means any. */
    const requirement = needed => {
      if (Array.isArray(needed) && needed.length === 1) return requirement(needed[0]);
      if (typeof needed === 'number')
        return needed < 1
          ? `(in stock ${pct(needed)} of the time)`
          : `after ${needed} journal challenge steps`;
      // Two ids can have one name, and the reader needs that name only once.
      const goalsByName = new Map(
        [needed]
          .flat(3)
          .map(goal)
          .map(html => [html.replace(/<[^>]*>/g, ''), html]),
      );
      return `after ${[...goalsByName.values()].join(' or ')}`;
    };
    return requirement;
  };

  const makeSourceText = (DB, links) => {
    const { item, mob, station, place, shop, list } = links;
    const requirement = makeRequirementText(DB, links);
    const describeByKind = {
      recipe(source) {
        const where =
          source.tech === 'none' ? 'Craft by hand' : `Craft at the ${station(source.tech)}`;
        const makes = source.amount > 1 ? ` (makes ${source.amount})` : '';
        return `${where}: ${list(source.ingredients)}${makes}`;
      },
      upgrade(source) {
        const cost = source.ingredients.filter(([id]) => id !== source.from);
        return `Upgrade ${item(source.from)} with ${list(cost)}`;
      },
      drop(source) {
        const average = source.avg > 1.5 ? `, about ${num(source.avg)}` : '';
        return `Drop from ${mob(source.mob)}, ${chance(source)}${average}`;
      },
      object(source) {
        const odds = source.chance < 0.995 ? `, ${chance(source)}` : '';
        return `Mine or break ${item(source.object)}${odds}`;
      },
      chest(source) {
        const table = esc(lootTableName(source.preset));
        const isIncursionReward =
          source.stage >= 6 && !/Chest|Crate|Box|Machine/.test(source.preset);
        const place = isIncursionReward
          ? `Incursion reward: ${table.toLowerCase().replace('incursion ', '')}`
          : `Loot: ${table}`;
        return `${place}, ${chance(source)}`;
      },
      shop(source) {
        const [low, high] = source.visitor || [];
        const price = source.visitor ? ` for about ${num((low + high) / 2)} coins` : '';
        const needs = source.requires?.length ? ` ${requirement(source.requires[0])}` : '';
        return `Buy from the ${shop(source.shop)}${price}${needs}`;
      },
      crop: source => `Grow from ${item(source.seed)}`,
      gather: source => esc(source.how),
      structure: source => esc(source.how),
      incursion(source) {
        const map = anyMap =>
          source.biome === 'any' ? anyMap : esc(DB.incursions[source.biome] || source.biome);
        const place =
          source.how === 'ore'
            ? `Ore in ${map('incursions')}`
            : `Incursion ${esc(source.how)} reward, ${map('any map')}`;
        return `${place}, tier ${source.tier} and up`;
      },
      fishing: source => `Fish in ${place(source.biome, source.layer)}`,
      biomedrop: source =>
        `Any enemy in the ${place(source.biome, source.layer)}, ${chance(source)}`,
    };
    return source => describeByKind[source.kind]?.(source) ?? esc(source.kind);
  };

  const isRare = source => {
    if (source.kind === 'object') return (source.chance ?? 1) < 0.05;
    // A boss that gives its rewards in turn has chance 0 in the data, and is still a sure source.
    return source.chance > 0 && source.chance < 0.05;
  };
  const byUsefulness = (a, b) =>
    isRare(a) - isRare(b) ||
    a.stage - b.stage ||
    EFFORT[a.kind] - EFFORT[b.kind] ||
    (b.chance || 0) - (a.chance || 0);

  globalThis.makeWiki = DB => {
    const links = makeLinks(DB);
    const source = makeSourceText(DB, links);
    /**
     * The sources that a player would use at a stage: likely ones first, then the earliest, then
     * the easiest. Sources with the same text count once.
     */
    const bestSources = (id, stage = 99) => {
      const reachable = (DB.items[id]?.src || []).filter(
        candidate => candidate.stage != null && candidate.stage <= stage,
      );
      const byText = new Map();
      for (const candidate of reachable.sort(byUsefulness)) {
        const text = source(candidate);
        if (!byText.has(text)) byText.set(text, candidate);
      }
      return [...byText.values()];
    };
    return {
      ...links,
      esc,
      num,
      pct,
      tag,
      layer,
      atTier,
      infoRow,
      infobox,
      mods,
      roomUses,
      armorBonuses,
      source,
      bestSources,
    };
  };
})();
