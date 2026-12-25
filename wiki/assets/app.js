// What every page needs: menu, search, sources switch, folds and table of contents.
(() => {
  const MAX_HITS = 14;
  const ICONS_PER_ROW = 64;
  const $ = selector => document.querySelector(selector);

  /** Text without case, accents and punctuation, so that "queens" finds "Queen's". */
  const normalize = text =>
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^a-z0-9 ]/g, '');

  /** For pages that choose their content from the address. The title ends with the game version. */
  const setTitle = name => {
    $('#here').textContent = name;
    document.title = name + document.title.slice(document.title.lastIndexOf(' | '));
  };

  const setUpMenu = () => {
    const button = $('#menu');
    button.addEventListener('click', () => {
      const isOpen = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', !isOpen);
    });
  };

  const matchQuality = (key, query) => {
    if (key === query) return 0;
    if (key.startsWith(query)) return 1;
    if (key.split(' ').some(word => word.startsWith(query))) return 2;
    return 3;
  };
  /** The lowest rank is the best: a close match, then a page before an item, then a short name. */
  const rank = (entry, query) =>
    matchQuality(entry.key, query) + (entry.sheet ? 0.5 : 0) + entry.key.length / 1000;

  const search = (entries, query) => {
    const words = query.split(/\s+/);
    return entries
      .filter(entry => words.every(word => entry.key.includes(word)))
      .map(entry => ({ entry, rank: rank(entry, query) }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, MAX_HITS)
      .map(({ entry }) => entry);
  };

  const hitIcon = ({ sheet, icon }) => {
    const element = document.createElement('i');
    const column = icon % ICONS_PER_ROW;
    const line = Math.floor(icon / ICONS_PER_ROW);
    element.className = `ic ${sheet}`;
    element.setAttribute('style', `--s:.75;--x:${column};--y:${line}`);
    return element;
  };
  const hitLink = entry => {
    const link = document.createElement('a');
    link.href = entry.href;
    if (entry.icon != null) link.append(hitIcon(entry));
    const kind = document.createElement('small');
    kind.textContent = entry.kind;
    link.append(entry.name, kind);
    return link;
  };

  const setUpSearch = () => {
    const input = $('#q');
    const list = $('#hits');
    const entries = window.INDEX.map(([name, href, sheet, icon, kind]) => ({
      name,
      href,
      sheet,
      icon,
      kind,
      key: normalize(name),
    }));
    let hits = [];
    let selected = 0;

    const select = index => {
      selected = index;
      [...list.querySelectorAll('a')].forEach((link, position) => {
        link.classList.toggle('on', position === selected);
      });
    };
    const close = () => {
      // Enter must not open a hit that the reader no longer sees.
      hits = [];
      list.hidden = true;
    };
    const show = () => {
      const query = normalize(input.value.trim());
      if (!query) return close();
      hits = search(entries, query);
      if (hits.length) list.replaceChildren(...hits.map(hitLink));
      else list.innerHTML = '<p>Nothing has this name. Try a shorter word.</p>';
      select(0);
      list.hidden = false;
    };
    const move = step => {
      select(Math.max(0, Math.min(hits.length - 1, selected + step)));
      list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    };

    input.addEventListener('input', show);
    input.addEventListener('focus', show);
    input.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        move(event.key === 'ArrowDown' ? 1 : -1);
      }
      if (event.key === 'Enter' && hits[selected]) location.href = hits[selected].href;
      if (event.key === 'Escape') {
        close();
        input.blur();
      }
    });
    document.addEventListener('click', event => {
      if (!event.target.closest('.search')) close();
    });
    document.addEventListener('keydown', event => {
      if (event.key !== '/' || /input|select|textarea/i.test(event.target.tagName)) return;
      event.preventDefault();
      input.focus();
      input.select();
    });
    addEventListener('hashchange', close);
  };

  /** Sources stay hidden until a reader wants to check a number. */
  const setUpSourcesSwitch = () => {
    const checkbox = $('#sources');
    const apply = isOn => {
      document.documentElement.classList.toggle('sources', isOn);
      checkbox.checked = isOn;
    };
    // A browser can forbid storage for local files. The switch then works for this page only.
    try {
      apply(localStorage.getItem('sources') === '1');
    } catch {
      apply(false);
    }
    checkbox.addEventListener('change', () => {
      apply(checkbox.checked);
      try {
        localStorage.setItem('sources', checkbox.checked ? '1' : '0');
      } catch {}
    });
  };

  /** A link can lead into a closed part of the page. */
  const setUpFolds = () => {
    const openAroundTarget = () => {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      for (let element = target; element; element = element.parentElement) {
        if (element.tagName !== 'DETAILS' || element.open) continue;
        element.open = true;
        target.scrollIntoView();
      }
    };
    addEventListener('hashchange', openAroundTarget);
    openAroundTarget();
  };

  /** Marks the part that you read now in the list at the side. */
  const setUpTableOfContents = () => {
    const READING_LINE = 120;
    const links = [...document.querySelectorAll('.toc a')];
    if (!links.length) return;
    const headings = links.map(link =>
      document.getElementById(decodeURIComponent(link.hash.slice(1))),
    );
    const markCurrent = () => {
      const last = headings.findLastIndex(
        heading => heading.getBoundingClientRect().top < READING_LINE,
      );
      const current = Math.max(0, last);
      links.forEach((link, index) => {
        link.classList.toggle('on', index === current);
      });
    };
    addEventListener('scroll', markCurrent, { passive: true });
    markCurrent();
  };

  setUpMenu();
  setUpSearch();
  setUpSourcesSwitch();
  setUpFolds();
  setUpTableOfContents();

  // The scripts of the table, item and enemy pages load after this one and use these.
  window.Page = { normalize, setTitle };
})();
