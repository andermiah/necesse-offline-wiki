// The effect page: shows the buff or debuff that the address names, such as buff.html#onfire.
(() => {
  const DB = window.DB;
  const Wiki = window.makeWiki(DB);
  const { esc, num, infoRow } = Wiki;
  const container = document.querySelector('#buff');

  const NOT_FOUND =
    '<h1>Pick an effect</h1>' +
    '<p>Use the search box, or open <a href="table.html#buffs">all buffs and debuffs</a>.</p>';

  const listItems = texts => `<ul>${texts.map(text => `<li>${text}</li>`).join('')}</ul>`;
  const section = (title, texts) => (texts.length ? `<h2>${title}</h2>${listItems(texts)}` : '');

  const factBox = (id, buff) => {
    return Wiki.infobox(Wiki.buffIcon(id, 96), esc(buff.n), [
      infoRow('Most stacks', buff.k ? num(buff.k) : 'no limit'),
      infoRow('You can cancel it', buff.c ? 'yes' : 'no'),
    ]);
  };

  const buffPage = (id, buff) => {
    const effects = Wiki.mods(buff.m);
    return [
      `<h1>${esc(buff.n)}</h1>`,
      factBox(id, buff),
      section(buff.k === 1 ? 'What it does' : 'What each stack does', effects),
      buff.f
        ? `<h2>${effects.length ? 'More about it' : 'What it does'}</h2>${Wiki.facts(buff)}`
        : '',
      section(
        'Items with it',
        buff.items.map(item => Wiki.item(item)),
      ),
      section(
        'Enemies and animals with it',
        buff.mobs.map(mob => Wiki.mob(mob)),
      ),
    ].join('');
  };

  const open = () => {
    const id = location.hash.slice(1);
    const buff = DB.buffs[id];
    if (!buff) {
      container.innerHTML = NOT_FOUND;
      return;
    }
    window.Page.setTitle(buff.n);
    container.innerHTML = buffPage(id, buff);
    scrollTo(0, 0);
  };
  addEventListener('hashchange', open);
  open();
})();
