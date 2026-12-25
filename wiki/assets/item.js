// The item page: shows the item that the address names, such as item.html#hivescepter.
(() => {
  const MAX_SOURCES = 25;
  const MAX_RECIPES = 60;
  const DB = window.DB;
  const Wiki = window.makeWiki(DB);
  const { esc, num, pct, atTier, item: itemLink, infoRow, list } = Wiki;
  const container = document.querySelector('#item');

  const NOT_FOUND =
    '<h1>Pick an item</h1>' +
    '<p>Use the search box, or open <a href="table.html#items">all items</a>.</p>';

  const lines = texts => texts.map(esc).join('<br>');
  const listItems = texts => `<ul>${texts.map(text => `<li>${text}</li>`).join('')}</ul>`;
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
      infoRow('Does not work with', conflicts),
    ]);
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
    if (!item.src.length)
      return `${title}<p>No recipe, drop, chest or shop in the game data gives this item.</p>`;
    const earliestFirst = [...item.src].sort(
      (a, b) => (a.stage ?? 99) - (b.stage ?? 99) || (b.chance || 0) - (a.chance || 0),
    );
    const texts = earliestFirst.slice(0, MAX_SOURCES).map(source => {
      const stage = source.stage ? ` <span class="note">stage ${source.stage}</span>` : '';
      return Wiki.source(source) + stage;
    });
    return title + listItems(texts);
  };

  const buildSection = id => {
    const builds = DB.uses[id];
    if (!builds) return '';
    const links = builds.map(([build, label]) => `<a href="build-${build}.html">${label}</a>`);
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

  const recipeSection = id => {
    // A recipe can ask for a group, such as any log, that this item belongs to.
    const accepts = ingredient => ingredient === id || DB.global[ingredient]?.includes(id);
    const recipes = DB.recipes.filter(recipe =>
      recipe.i.some(([ingredient]) => accepts(ingredient)),
    );
    if (!recipes.length) return '';
    const texts = recipes.slice(0, MAX_RECIPES).map(recipe => {
      const amount = recipe.a > 1 ? `${recipe.a} ` : '';
      return `${amount}${itemLink(recipe.r)} at the ${Wiki.tech(recipe.tech)}: ${list(recipe.i)}`;
    });
    return `<h2>Used to make</h2>${listItems(texts)}`;
  };

  const itemPage = (id, item) =>
    [
      `<h1 class="r-${item.r}">${esc(item.n)}</h1>`,
      factBox(id, item),
      introduction(item),
      sourceSection(item),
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
