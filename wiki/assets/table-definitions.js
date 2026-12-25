// What each table on table.html shows. site/table.js draws them.
//
// A table has rows, columns, the heading of the column that sorts it at first (sortBy), and often a
// kindOf(row) for the filter. With hasStages: false it has no filter for the stage. A column has a
// heading, a value(row) to sort and search by, and an html(row) for the cell. Its hint is the tooltip
// of the heading.
(() => {
  const DB = window.DB;
  const Wiki = window.makeWiki(DB);
  const { num, pct, atTier, item, mob, mods, tech, biome, layer } = Wiki;
  const MAX_TIER = 10;
  /** Rows without a stage come after all others. */
  const NO_STAGE = 99;
  const FULL_STACKS_ON_A_TRIP = 20;

  const items = Object.entries(DB.items).map(([id, record]) => ({ id, ...record }));
  const itemsOfKind = (...kinds) => items.filter(row => kinds.includes(row.t));
  const lines = texts => texts.map(Wiki.esc).join('<br>');

  const textColumn = (heading, value) => ({ heading, value, html: value });
  const numberColumn = (heading, value, { digits = 0, hint } = {}) => ({
    heading,
    hint,
    value,
    isNumber: true,
    html: row => num(value(row), digits),
  });
  const itemColumn = (heading, idOf) => ({
    heading,
    value: row => Wiki.name(idOf(row)),
    html: row => item(idOf(row)),
  });
  const stageColumn = (stageOf = row => row.s) => ({
    heading: 'Stage',
    isNumber: true,
    value: row => stageOf(row) ?? NO_STAGE,
    html: row => stageOf(row) ?? 'no source',
  });

  const name = itemColumn('Name', row => row.id);
  const kind = textColumn('Kind', row => row.t);
  const stage = stageColumn();
  const effect = {
    heading: 'Effect',
    value: row => row.tip.join(', '),
    html: row => lines(row.tip),
  };
  const whereFrom = textColumn('Where from', row => {
    const [best] = Wiki.bestSources(row.id);
    return best ? Wiki.source(best) : '';
  });
  const profile = (row, key) => DB.profiles[row.id]?.[key];

  const allItems = {
    title: 'All items',
    rows: items,
    sortBy: 'Name',
    kindOf: row => row.t,
    columns: [
      name,
      kind,
      stage,
      numberColumn('Sells for', row => row.v, {
        digits: 1,
        hint: 'Coins that the Trader brings back for one',
      }),
      numberColumn('Stack', row => row.k),
      numberColumn('Trader trip', row => row.v * row.k * FULL_STACKS_ON_A_TRIP, {
        hint: 'Coins for 20 full stacks',
      }),
      whereFrom,
    ],
  };

  const weapons = {
    title: 'Weapons',
    rows: itemsOfKind('weapon'),
    sortBy: 'Tested dps, tier 10',
    descending: true,
    kindOf: row => row.w.dt,
    columns: [
      name,
      textColumn('Type', row => row.w.dt),
      stage,
      numberColumn('Damage', row => atTier(row.w.d, 0), { digits: 1 }),
      numberColumn('Damage, tier 10', row => atTier(row.w.d, MAX_TIER)),
      numberColumn('Tested dps, tier 10', row => profile(row, 10), {
        hint: 'Real game code, no gear, 35 armor, best distance',
      }),
      numberColumn('Tested dps, no upgrade', row => profile(row, 0), {
        hint: 'Real game code, no gear, 10 armor, best distance',
      }),
      numberColumn('Attacks a second', row => 1000 / Math.max(1, row.w.a), { digits: 2 }),
      numberColumn('Range', row => row.w.r),
      whereFrom,
    ],
  };

  const minions = {
    title: 'Minion weapons',
    rows: itemsOfKind('minion'),
    sortBy: 'Tested dps, tier 10',
    descending: true,
    columns: [
      name,
      stage,
      numberColumn('Slots', row => row.w.sl, { digits: 2 }),
      numberColumn('Damage', row => atTier(row.w.d, 0), { digits: 1 }),
      numberColumn('Damage, tier 10', row => atTier(row.w.d, MAX_TIER), { digits: 1 }),
      numberColumn('Hits a second, each slot', row => profile(row, 'hits'), {
        digits: 2,
        hint: 'Measured in the real game code',
      }),
      numberColumn('Tested dps, no upgrade', row => profile(row, 0), {
        hint: '4 slots, 10 armor',
      }),
      numberColumn('Tested dps, tier 10', row => profile(row, 10), { hint: '4 slots, 35 armor' }),
      whereFrom,
    ],
  };

  const armor = {
    title: 'Armor',
    rows: itemsOfKind('armor'),
    sortBy: 'Armor',
    kindOf: row => row.a.slot,
    columns: [
      name,
      textColumn('Slot', row => row.a.slot),
      stage,
      numberColumn('Armor', row => atTier(row.a.ar, 0)),
      numberColumn('Armor, tier 10', row => atTier(row.a.ar, MAX_TIER)),
      {
        heading: 'Bonus',
        value: row => mods(row.a.m).join(', '),
        html: row => Wiki.armorBonuses(row.a),
      },
      whereFrom,
    ],
  };

  const sets = {
    title: 'Armor sets',
    rows: DB.sets,
    sortBy: 'Stage',
    columns: [
      itemColumn('Head', row => row.p[0]),
      itemColumn('Chest', row => row.p[1]),
      itemColumn('Feet', row => row.p[2]),
      stage,
      { heading: 'Set bonus', value: row => row.tip.join(' '), html: row => lines(row.tip) },
    ],
  };

  const trinkets = {
    title: 'Trinkets',
    rows: itemsOfKind('trinket'),
    sortBy: 'Stage',
    columns: [
      name,
      stage,
      effect,
      {
        heading: 'Does not work with',
        value: row => (row.x || []).length,
        html: row => (row.x || []).map(id => item(id, { plain: true })).join(', '),
      },
      whereFrom,
    ],
  };

  const food = {
    title: 'Food and potions',
    rows: itemsOfKind('food', 'potion'),
    sortBy: 'Stage',
    kindOf: row => row.t,
    columns: [name, kind, stage, effect, numberColumn('Sells for', row => row.v), whereFrom],
  };

  const enchantments = {
    title: 'Enchantments',
    hasStages: false,
    rows: DB.enchantments,
    sortBy: 'For',
    kindOf: row => row.pool,
    columns: [
      textColumn('Name', row => row.n),
      textColumn('For', row => row.pool),
      {
        heading: 'Effect',
        value: row => mods(row.m).join(),
        html: row => mods(row.m).join('<br>'),
      },
    ],
  };

  const mobKind = row => {
    if (row.b) return 'boss';
    return row.h ? 'enemy' : 'peaceful';
  };
  const mobs = {
    title: 'Enemies and animals',
    hasStages: false,
    rows: Object.entries(DB.mobs).map(([id, record]) => ({ id, ...record })),
    sortBy: 'Health',
    descending: true,
    kindOf: mobKind,
    columns: [
      { heading: 'Name', value: row => row.n, html: row => mob(row.id) },
      textColumn('Kind', mobKind),
      // Health is one number, or one for each difficulty. The third is Classic.
      numberColumn('Health', row => row.hp?.[2] ?? row.hp, {
        hint: 'Classic difficulty, one player',
      }),
      numberColumn('Armor', row => row.ar),
      numberColumn('Strongest hit', row => row.dmg),
      numberColumn('Speed', row => row.sp),
      numberColumn('Loot value', row => row.lv, {
        digits: 1,
        hint: 'Average coins for one kill if you sell all',
      }),
      {
        heading: 'Lives in',
        value: row => (row.wh || []).join(),
        html: row =>
          (row.wh || [])
            .slice(0, 3)
            .map(([biomeId, layerId]) => `${biome(biomeId)} ${layer(layerId)}`)
            .join(', '),
      },
    ],
  };

  const recipes = {
    title: 'Recipes',
    rows: DB.recipes,
    sortBy: 'Makes',
    kindOf: row => tech(row.tech),
    columns: [
      {
        heading: 'Makes',
        value: row => Wiki.name(row.r),
        html: row => (row.a > 1 ? `${row.a} ` : '') + item(row.r),
      },
      textColumn('Station', row => tech(row.tech)),
      {
        heading: 'Ingredients',
        value: row => row.i.map(([id]) => Wiki.name(id)).join(' '),
        html: row => Wiki.list(row.i),
      },
      stageColumn(row => DB.items[row.r]?.s),
    ],
  };

  const requirement = needed => {
    if (typeof needed === 'number') return `${needed} journal challenge steps`;
    const enemy = String(needed).replace(/^defeat/, '');
    return DB.mobs[enemy] ? mob(enemy, { plain: true }) : needed;
  };
  const shops = {
    title: 'What settlers sell',
    rows: DB.sells,
    sortBy: 'Settler',
    kindOf: row => DB.shops[row.shop],
    columns: [
      {
        heading: 'Item',
        value: row => row.i.map(Wiki.name).join(),
        html: row => row.i.map(id => item(id)).join(' '),
      },
      textColumn('Settler', row => DB.shops[row.shop]),
      {
        heading: 'Price',
        isNumber: true,
        value: row => (row.p ? row.p[0] : 0),
        html: row => (row.p ? `${num(row.p[0])} to ${num(row.p[1])}` : ''),
      },
      {
        heading: 'Needs',
        value: row => String(row.q || ''),
        html: row => (row.q || []).map(requirement).join(', '),
      },
      {
        heading: 'Stock',
        isNumber: true,
        value: row => row.st?.[0] ?? 0,
        html: row => (row.st?.[0] > 0 ? row.st[0] : ''),
      },
    ],
  };

  const crops = {
    title: 'Crops',
    rows: DB.crops,
    sortBy: 'Coins an hour, each plot',
    descending: true,
    columns: [
      itemColumn('Crop', row => row.id),
      itemColumn('Seed', row => row.seed),
      numberColumn('Minutes to grow', row => row.min),
      numberColumn('Coins a harvest', row => row.v, {
        digits: 1,
        hint: 'Crop and seeds, sold as they are',
      }),
      numberColumn('Coins an hour, each plot', row => row.ph, { digits: 1 }),
    ],
  };

  const fishing = {
    title: 'Fishing',
    rows: DB.fishing,
    sortBy: 'Chance',
    descending: true,
    kindOf: row => biome(row.b),
    columns: [
      {
        heading: 'Catch',
        value: row => Wiki.name(row.i[0]),
        html: row => row.i.map(id => item(id)).join(' or '),
      },
      {
        heading: 'Place',
        value: row => biome(row.b) + row.l,
        html: row => `${biome(row.b)} ${layer(row.l)}`,
      },
      { heading: 'Chance', isNumber: true, value: row => row.c, html: row => pct(row.c, 1) },
      numberColumn('Sells for', row => DB.items[row.i[0]]?.v, { digits: 1 }),
    ],
  };

  /** The keys are the part of the address after table.html#. */
  window.TABLES = {
    items: allItems,
    weapons,
    minions,
    armor,
    sets,
    trinkets,
    food,
    enchantments,
    mobs,
    recipes,
    shops,
    crops,
    fishing,
  };
})();
