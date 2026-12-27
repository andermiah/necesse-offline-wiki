// The table page: draws the table that the address names, with its filters, sorting and paging.
(() => {
  const ROWS_AT_ONCE = 200;
  const DB = window.DB;
  const TABLES = window.TABLES;
  const { esc, num } = window.makeWiki(DB);
  const { normalize, setTitle } = window.Page;
  const $ = selector => document.querySelector(selector);

  const container = $('#table');
  const textFilter = $('#f-text');
  const kindFilter = $('#f-kind');
  const stageFilter = $('#f-stage');
  const showAll = $('#f-all');

  let table;
  let sortIndex;
  let descending;
  let rowLimit;

  // Recipes make an item, and shops and catches list the items that they give.
  const itemIdOf = row => row.r ?? row.i?.[0] ?? row.id;
  const stageOf = row => row.s ?? DB.items[itemIdOf(row)]?.s ?? 99;
  const hasStages = () => table.hasStages !== false;
  const searchText = row =>
    normalize(table.columns.map(column => String(column.value(row))).join(' '));

  const filteredRows = () => {
    const text = normalize(textFilter.value);
    const kind = kindFilter.value;
    const lastStage = hasStages() ? Number(stageFilter.value) : 0;
    return table.rows.filter(
      row =>
        (showAll.checked || row.ob !== false) &&
        (!text || searchText(row).includes(text)) &&
        (!kind || table.kindOf(row) === kind) &&
        (!lastStage || stageOf(row) <= lastStage),
    );
  };

  const sortedRows = rows => {
    const { value } = table.columns[sortIndex];
    // Rows without a value come last in both directions.
    const missing = descending ? -1e9 : 1e9;
    const direction = descending ? -1 : 1;
    const compare = (a, b) => (typeof a === 'string' ? a.localeCompare(b) : a - b);
    return rows
      .map(row => ({ row, key: value(row) ?? missing }))
      .sort((a, b) => compare(a.key, b.key) * direction)
      .map(({ row }) => row);
  };

  const cellClass = column =>
    column.isNumber ? ' class="n"' : column.isWide ? ' class="wide"' : '';
  const headingCell = (column, index) => {
    const isSorted = index === sortIndex;
    const order = descending ? 'descending' : 'ascending';
    const arrow = descending ? ' ▾' : ' ▴';
    const sorted = isSorted ? ` aria-sort="${order}"` : '';
    const hint = column.hint ? ` title="${column.hint}"` : '';
    return [
      `<th${cellClass(column)}${sorted}>`,
      `<button data-c="${index}"${hint}>${column.heading}${isSorted ? arrow : ''}</button>`,
      '</th>',
    ].join('');
  };
  const bodyRow = row => {
    const cells = table.columns.map(column => `<td${cellClass(column)}>${column.html(row)}</td>`);
    return `<tr>${cells.join('')}</tr>`;
  };
  const afterTable = rowCount => {
    if (!rowCount) return '<p>No row fits these filters. Clear the text or pick a later stage.</p>';
    if (rowCount <= rowLimit) return '';
    return `<button class="more">Show ${Math.min(ROWS_AT_ONCE, rowCount - rowLimit)} more</button>`;
  };

  const draw = () => {
    const rows = sortedRows(filteredRows());
    container.innerHTML = [
      `<p class="note" role="status">${num(rows.length)} rows. Click a column title to sort.</p>`,
      '<div class="scroll tall"><table class="data">',
      `<thead><tr>${table.columns.map(headingCell).join('')}</tr></thead>`,
      `<tbody>${rows.slice(0, rowLimit).map(bodyRow).join('')}</tbody>`,
      '</table></div>',
      afterTable(rows.length),
    ].join('');
  };

  const fillKindFilter = () => {
    const kinds = table.kindOf ? [...new Set(table.rows.map(table.kindOf))].filter(Boolean) : [];
    const options = kinds.sort().map(kind => `<option>${esc(kind)}</option>`);
    kindFilter.innerHTML = `<option value="">All</option>${options.join('')}`;
    kindFilter.parentElement.hidden = !kinds.length;
  };

  const markCurrentLink = id => {
    for (const link of document.querySelectorAll('.side a[href^="table.html"], .chips a')) {
      if (link.hash === `#${id}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  };

  const open = () => {
    const wanted = location.hash.slice(1);
    const id = TABLES[wanted] ? wanted : 'items';
    table = TABLES[id];
    sortIndex = table.columns.findIndex(column => column.heading === table.sortBy);
    descending = Boolean(table.descending);
    rowLimit = ROWS_AT_ONCE;
    $('h1').textContent = table.title;
    setTitle(table.title);
    fillKindFilter();
    stageFilter.parentElement.hidden = !hasStages();
    showAll.parentElement.hidden = !table.rows.some(row => row.ob === false);
    textFilter.value = '';
    markCurrentLink(id);
    draw();
  };

  const sortBy = index => {
    const column = table.columns[index];
    // A reader wants the largest numbers first, but the earliest stage.
    const startsDescending = Boolean(column.isNumber) && column.heading !== 'Stage';
    descending = index === sortIndex ? !descending : startsDescending;
    sortIndex = index;
    draw();
    container.querySelector(`[data-c="${index}"]`).focus();
  };

  for (const filter of [textFilter, stageFilter, kindFilter, showAll]) {
    filter.addEventListener('input', () => {
      rowLimit = ROWS_AT_ONCE;
      draw();
    });
  }
  container.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button?.dataset.c) sortBy(Number(button.dataset.c));
    if (button?.className === 'more') {
      rowLimit += ROWS_AT_ONCE;
      draw();
    }
  });
  addEventListener('hashchange', open);
  open();
})();
