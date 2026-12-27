// The item page: shows the item that the address names, such as item.html#hivescepter.
(() => {
  const FIRST_LINES = 15;
  /** A house has some of these in every room, so a reader wants the places with the best chance. */
  const FIRST_PLACES = 8;
  const DB = window.DB;
  const Wiki = window.makeWiki(DB);
  const { esc, num, pct, atTier, item: itemLink, infoRow, list } = Wiki;
  const container = document.querySelector('#item');

  const NOT_FOUND =
    '<h1>Pick an item</h1>' +
    '<p>Use the search box, or open <a href="table.html#items">all items</a>.</p>';

  const lines = texts => texts.map(esc).join('<br>');
  const listItems = texts => `<ul>${texts.map(text => `<li>${text}</li>`).join('')}</ul>`;
  /** A long list starts with its best lines, and the reader can open the rest. */
  const shortList = (texts, first = FIRST_LINES) => {
    const rest = texts.slice(first);
    if (rest.length < 3) return listItems(texts);
    const more = `<summary><span>${rest.length} more</span></summary><div>${listItems(rest)}</div>`;
    return `${listItems(texts.slice(0, first))}<details class="fold">${more}</details>`;
  };
  const section = (title, body) => (body ? `<h2>${title}</h2>${body}` : '');
  const signed = value => (value > 0 ? '+' : '') + pct(value);
  const smallTable = inner => `<table class="data" style="width:auto">${inner}</table>`;

  const weaponRows = (id, weapon) => [
    infoRow('Damage type', weapon.dt),
    infoRow('Damage', num(atTier(weapon.d, 0), 1)),
    infoRow('Attacks a second', num(1000 / Math.max(1, weapon.a), 2)),
    infoRow('Range', num(weapon.r)),
    infoRow('Knockback', num(weapon.kb)),
    infoRow('Mana', num(weapon.m, 2)),
    infoRow('Crit chance', pct(atTier(weapon.c, 0) || 0)),
    infoRow('Armor penetration', num(atTier(weapon.p, 0))),
    weapon.sl ? infoRow('Minion slots', num(weapon.sl, 2)) : '',
    infoRow('Tested dps, tier 10', num(DB.profiles[id]?.[10])),
  ];
  const armorRows = armor => [
    infoRow('Slot', armor.slot),
    infoRow('Armor', num(atTier(armor.ar, 0))),
    infoRow('Bonus', Wiki.armorBonuses(armor)),
  ];
  const toolRows = tool => [
    infoRow('Tool damage a second', num(tool.d)),
    infoRow('Breaks rock up to tier', num(tool.t)),
  ];
  const objectRows = object => [
    infoRow('Health', num(object.h)),
    infoRow('Breaks with', object.t),
    infoRow('Needs a tool of tier', num(object.tt)),
    infoRow('Size', object.z ? `${object.z.join(' by ')} tiles` : ''),
    infoRow('Light', object.l ? `${num(object.l)} of 150` : ''),
    infoRow('Blocks the way', object.s ? 'yes' : 'no'),
    infoRow('Slots', num(object.n)),
    infoRow('Counts in a room as', Wiki.roomUses(object.r)),
  ];
  const floorRows = floor => [
    infoRow('Health', num(floor.h)),
    infoRow('Movement speed', floor.sp ? signed(floor.sp) : ''),
    infoRow('Slows by', floor.sl ? pct(floor.sl) : ''),
    infoRow('Grip', floor.fr ? pct(1 + floor.fr) : ''),
    infoRow('Light', floor.l ? `${num(floor.l)} of 150` : ''),
  ];
  const factBox = (id, item) => {
    const stageLink = item.s ? `<a href="stage-${item.s}.html">${item.s}</a>` : '';
    const conflicts = (item.x || []).map(other => itemLink(other)).join('<br>');
    const name = `<span class="r-${item.r}">${esc(item.n)}</span>`;
    return Wiki.infobox(Wiki.itemIcon(id, 96), name, [
      infoRow('Kind', item.t),
      infoRow('Rarity', item.r),
      infoRow('First stage', stageLink),
      infoRow('Sells for', `${num(item.v, 2)} coins`),
      infoRow('Stack', num(item.k)),
      ...(item.w ? weaponRows(id, item.w) : []),
      ...(item.a ? armorRows(item.a) : []),
      ...(item.tl ? toolRows(item.tl) : []),
      ...(item.nu ? [infoRow('Nutrition', num(item.nu[0])), infoRow('Quality', item.nu[1])] : []),
      ...(item.o ? objectRows(item.o) : []),
      ...(item.fl ? floorRows(item.fl) : []),
      infoRow('Counts as', groupsOf(id).join('<br>')),
      infoRow('Does not work with', conflicts),
    ]);
  };

  const groupsOf = id =>
    Object.keys(DB.global)
      .filter(group => DB.global[group].includes(id))
      .map(group => esc(Wiki.name(group)));

  /** What the tooltip does not say, or says without a number. */
  const effectSection = (id, item) => {
    const shown = item.tip.join(' ').toLowerCase();
    const modifiers = item.t === 'trinket' ? Wiki.mods(DB.effects[id]) : [];
    const hidden = modifiers.filter(text => !shown.includes(text.toLowerCase()));
    const [buff, seconds] = item.bf || [];
    const potion = buff
      ? [
          `Gives ${Wiki.buff(buff)} for ${num(seconds / 60, 1)} minutes.`,
          ...Wiki.mods(DB.buffs[buff]?.m),
        ]
      : [];
    const numbers = [...hidden, ...potion];
    return section('Exact effects', (numbers.length ? listItems(numbers) : '') + Wiki.facts(item));
  };

  const introduction = item => {
    const tooltip = item.tip.length ? `<p class="lead">${lines(item.tip)}</p>` : '';
    if (item.s) return tooltip;
    const reason = item.ob
      ? 'No source found in the game data.'
      : 'The game does not let you get this item.';
    return `${tooltip}<p>${reason}</p>`;
  };

  const sourceSection = item => {
    const title = '<h2>Where to get it</h2>';
    if (!item.src.length) {
      // The page of a tree or a rock says where it stands instead.
      if (item.bi || item.pl) return '';
      return `${title}<p>No recipe, drop, chest or shop in the game data gives this item.</p>`;
    }
    const earliestFirst = [...item.src].sort(
      (a, b) => (a.stage ?? 99) - (b.stage ?? 99) || (b.chance || 0) - (a.chance || 0),
    );
    const texts = earliestFirst.map(source => {
      const stage = source.stage ? ` <span class="note">stage ${source.stage}</span>` : '';
      return Wiki.source(source) + stage;
    });
    return title + shortList([...new Set(texts)]);
  };

  const placeSection = item => {
    const chests = (item.pl || []).map(
      ([place, chance]) => `${Wiki.structure(place)}, in ${pct(chance)} of them`,
    );
    const nature = (item.bi || []).map(([biome, layer, count]) => {
      const amount = count < 0.1 ? 'less than 0.1' : num(count, count < 10 ? 1 : 0);
      return `${Wiki.place(biome, layer)}: ${amount} in 10,000 tiles`;
    });
    return (
      section('Where it stands', nature.length ? shortList(nature) : '') +
      section('Structures that hold it', chests.length ? shortList(chests, FIRST_PLACES) : '')
    );
  };

  const dropSection = ({ o: object }) => {
    if (!object?.lo) return '';
    const drops = object.lo.map(([id, chance, average]) => {
      const odds = chance < 0.995 ? `, ${pct(chance, 1)} chance` : '';
      return `${itemLink(id)}, ${num(average, 1)} on average${odds}`;
    });
    return section('What it gives when you break it', listItems(drops));
  };

  const buyerSection = id => {
    const buyers = (DB.buyers[id] || []).map(([shop, price]) => {
      const coins = price ? ` for ${num(price[0])} to ${num(price[1])} coins` : '';
      return `${Wiki.shop(shop)}${coins}`;
    });
    return section('Settlers who buy it', buyers.length ? listItems(buyers) : '');
  };

  const buildSection = id => {
    const builds = DB.uses[id];
    if (!builds) return '';
    const links = builds.map(([page, label]) => `<a href="${page}">${label}</a>`);
    return `<h2>Builds that use it</h2><p>${links.join(', ')}</p>`;
  };

  const setSection = id => {
    const sets = DB.sets.filter(set => set.p.includes(id));
    if (!sets.length) return '';
    const paragraphs = sets.map(set => {
      const pieces = set.p.map(piece => itemLink(piece)).join(' ');
      return `<p>${pieces}<br>${lines(set.tip)}</p>`;
    });
    return `<h2>Armor set</h2>${paragraphs.join('')}`;
  };

  const tierSection = item => {
    const values = item.w?.d ?? item.a?.ar ?? [];
    if (values.length < 2) return '';
    const tiers = values.map((_, tier) => `<th class="n">${tier}</th>`).join('');
    const cells = values.map(value => `<td class="n">${num(value, 1)}</td>`).join('');
    const table = smallTable(
      `<thead><tr><th>Tier</th>${tiers}</tr></thead>` +
        `<tbody><tr><th>${item.w ? 'Damage' : 'Armor'}</th>${cells}</tr></tbody>`,
    );
    return `<h2>Upgrade tiers</h2><div class="scroll">${table}</div>`;
  };
  const upgradeCostSection = item => {
    if (!item.up?.length) return '';
    const rows = item.up.map(([tier, cost]) => infoRow(`To tier ${tier}`, list(cost)));
    return `<h3>Upgrade cost</h3>${smallTable(rows.join(''))}`;
  };

  const recipeText = (recipe, where = '') => {
    const amount = recipe.a > 1 ? `${recipe.a} ` : '';
    return `${amount}${itemLink(recipe.r)}${where}: ${list(recipe.i)}`;
  };
  /** A better station also makes everything of the station before it. */
  const stationSection = ({ o: object }) => {
    const recipes = DB.recipes.filter(recipe => object?.te?.includes(recipe.tech));
    if (!recipes.length) return '';
    return section('What you can make here', shortList(recipes.map(recipe => recipeText(recipe))));
  };

  const recipeSection = id => {
    // A recipe can ask for a group, such as any log, that this item belongs to.
    const accepts = ingredient => ingredient === id || DB.global[ingredient]?.includes(id);
    const recipes = DB.recipes.filter(recipe =>
      recipe.i.some(([ingredient]) => accepts(ingredient)),
    );
    if (!recipes.length) return '';
    const where = tech => (tech === 'none' ? ' by hand' : ` at the ${Wiki.station(tech)}`);
    return section(
      'Used to make',
      shortList(recipes.map(recipe => recipeText(recipe, where(recipe.tech)))),
    );
  };

  const itemPage = (id, item) =>
    [
      `<h1 class="r-${item.r}">${esc(item.n)}</h1>`,
      factBox(id, item),
      introduction(item),
      effectSection(id, item),
      sourceSection(item),
      placeSection(item),
      dropSection(item),
      stationSection(item),
      buyerSection(id),
      buildSection(id),
      setSection(id),
      tierSection(item),
      upgradeCostSection(item),
      recipeSection(id),
      `<p class="src">Source: game class ${esc(item.cl)}.</p>`,
    ].join('');

  const open = () => {
    const id = location.hash.slice(1);
    const item = DB.items[id];
    if (!item) {
      container.innerHTML = NOT_FOUND;
      return;
    }
    window.Page.setTitle(item.n);
    container.innerHTML = itemPage(id, item);
    scrollTo(0, 0);
  };
  addEventListener('hashchange', open);
  open();
})();
