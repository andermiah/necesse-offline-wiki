// The enemy page: shows the enemy or animal that the address names, such as mob.html#zombie.
(() => {
  const DIFFICULTIES = ['casual', 'adventure', 'classic', 'hard', 'brutal'];
  const DB = window.DB;
  const Wiki = window.makeWiki(DB);
  const { esc, num, pct, infoRow } = Wiki;
  const container = document.querySelector('#mob');

  const NOT_FOUND =
    '<h1>Pick an enemy</h1>' +
    '<p>Use the search box, or open <a href="table.html#mobs">all enemies</a>.</p>';

  const listItems = texts => `<ul>${texts.map(text => `<li>${text}</li>`).join('')}</ul>`;

  const healthRows = health => {
    const byDifficulty = [health].flat();
    if (new Set(byDifficulty).size <= 1) return [infoRow('Health', num(byDifficulty[0]))];
    return DIFFICULTIES.map((difficulty, index) =>
      infoRow(`Health, ${difficulty}`, num(byDifficulty[index])),
    );
  };
  const factBox = (id, mob) =>
    Wiki.infobox(Wiki.mobIcon(id, 96), esc(mob.n), [
      ...healthRows(mob.hp),
      infoRow('Armor', num(mob.ar)),
      infoRow('Speed', num(mob.sp)),
      ...mob.st.map(([attack, damage]) =>
        infoRow(attack === 'damage' ? 'Damage' : `Damage: ${esc(attack)}`, num(damage)),
      ),
      infoRow('Strongest hit', mob.st.length ? '' : num(mob.dmg)),
      infoRow('Average loot value', `${num(mob.lv, 1)} coins`),
    ]);

  const placeSection = mob => {
    if (!mob.wh.length) return '';
    const kind = mob.h ? 'spawns' : 'animals';
    const places = mob.wh.map(([biome, layer, share]) => {
      const spawns = share ? `, ${pct(share, share < 0.02 ? 1 : 0)} of the ${kind}` : '';
      return Wiki.place(biome, layer) + spawns;
    });
    return `<h2>Where it appears</h2>${listItems(places)}`;
  };
  const structureSection = mob => {
    if (!mob.pl) return '';
    const places = mob.pl.map(([place, average]) => {
      const amount = average < 0.95 ? `${pct(average)} chance` : `${num(average, 1)} on average`;
      return `${Wiki.structure(place)}, ${amount}`;
    });
    return `<h2>Structures where it lives</h2>${listItems(places)}`;
  };
  const factSection = mob => (mob.f ? `<h2>What it does</h2>${Wiki.facts(mob)}` : '');

  const dropChance = chance => {
    if (chance >= 0.995) return 'always';
    if (chance === 0) return 'one of its rotating rewards';
    return `${pct(chance, 1)} chance`;
  };
  const lootSection = mob => {
    if (!mob.lo.length) return '<h2>Loot</h2><p>It drops nothing of its own.</p>';
    const drops = mob.lo.map(([id, chance, average]) => {
      const amount = average > 1.05 * chance ? `, ${num(average, 1)} on average` : '';
      return `${Wiki.item(id)}, ${dropChance(chance)}${amount}`;
    });
    return `<h2>Loot</h2>${listItems(drops)}`;
  };

  const mobPage = (id, mob) =>
    [
      `<h1>${esc(mob.n)}</h1>`,
      factBox(id, mob),
      factSection(mob),
      placeSection(mob),
      structureSection(mob),
      lootSection(mob),
      `<p class="src">Source: game class ${esc(mob.cl)}.</p>`,
    ].join('');

  const open = () => {
    const id = location.hash.slice(1);
    const mob = DB.mobs[id];
    if (!mob) {
      container.innerHTML = NOT_FOUND;
      return;
    }
    window.Page.setTitle(mob.n);
    container.innerHTML = mobPage(id, mob);
    scrollTo(0, 0);
  };
  addEventListener('hashchange', open);
  open();
})();
