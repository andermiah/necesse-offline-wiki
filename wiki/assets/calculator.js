// The calculator page. The formulas come from lib/calc.mjs, which the generator copies into
// assets/calc.js. The address keeps the choices under the data-k names, so old links need them.
(() => {
  const DB = window.DB;
  const Calc = window.Calc;
  const Wiki = window.makeWiki(DB);
  const { num, atTier } = Wiki;
  const WEAPON_TYPES = ['melee', 'ranged', 'magic', 'summon'];
  const TRINKET_KEYS = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
  const form = document.querySelector('#form');
  const result = document.querySelector('#result');

  // --- the form ---
  const itemsThat = fits =>
    Object.entries(DB.items)
      .filter(([, item]) => item.ob && fits(item))
      .map(([id, item]) => ({ id, name: item.n }))
      .sort((a, b) => a.name.localeCompare(b.name));
  const itemsOfKind = kind => itemsThat(item => item.t === kind);
  const armorFor = slot => itemsThat(item => item.t === 'armor' && item.a.slot === slot);
  /** The pool "melee" stands for "melee-unique" too. */
  const enchantmentsFor = pool =>
    DB.enchantments
      .filter(enchantment => enchantment.pool.startsWith(pool))
      .map(({ id, n }) => ({ id, name: n }));

  const selectField = (key, label, choices) => {
    const options = choices.map(
      ({ id, name }) => `<option value="${id}">${Wiki.esc(name)}</option>`,
    );
    return [
      `<label>${label}<select data-k="${key}">`,
      '<option value="">None</option>',
      ...options,
      '</select></label>',
    ].join('');
  };
  const checkField = (key, label, checked = '') =>
    `<label class="check"><input type="checkbox" data-k="${key}"${checked}> ${label}</label>`;
  const numberField = (key, label, value, limits = '') =>
    `<label>${label}<input type="number" data-k="${key}"${limits} value="${value}"></label>`;
  const fieldRow = fields => `<div class="filters">${fields.join('')}</div>`;

  const gearFields = () => {
    const armorEnchantments = enchantmentsFor('equipment');
    const trinkets = itemsThat(item => item.t === 'trinket' && !item.ability);
    const abilities = itemsThat(item => item.t === 'trinket' && item.ability);
    const foods = itemsThat(
      item => item.t === 'food' && Object.keys(DB.effects[item.n] || {}).length,
    );
    return [
      fieldRow([
        selectField('weapon', 'Weapon', itemsOfKind('weapon')),
        selectField('enchant', 'Weapon enchantment', WEAPON_TYPES.flatMap(enchantmentsFor)),
        selectField('minion', 'Minion', itemsOfKind('minion')),
        selectField('minionEnchant', 'Minion enchantment', enchantmentsFor('summon')),
      ]),
      fieldRow([
        selectField('head', 'Head', armorFor('head')),
        selectField('chest', 'Chest', armorFor('chest')),
        selectField('feet', 'Feet', armorFor('feet')),
        selectField('armorEnchant', 'Armor enchantment', armorEnchantments),
      ]),
      fieldRow([
        ...TRINKET_KEYS.map((key, index) => selectField(key, `Trinket ${index + 1}`, trinkets)),
        selectField('ability', 'Ability slot', abilities),
        selectField('trinketEnchant', 'Trinket enchantment', armorEnchantments),
      ]),
      fieldRow([
        selectField('food', 'Food', foods),
        checkField('potions', 'Greater potions', ' checked'),
        checkField('banners', 'Four banners'),
      ]),
    ].join('');
  };
  const fightFields = () =>
    fieldRow([
      numberField('tier', 'Gear tier', 4, ' min="0" max="10"'),
      numberField('health', 'Base health', 600),
      numberField('armor', 'Enemy armor', 35),
      numberField('hit', 'One enemy hit', 100),
      numberField('inc', 'Incursion tier', 0, ' min="0" max="10"'),
      numberField('uptime', 'Weapon hits, % of the time', 90, ' min="0" max="100"'),
    ]);

  form.innerHTML = `<h2>Gear</h2>${gearFields()}<h2>Fight</h2>${fightFields()}`;
  const inputs = [...form.querySelectorAll('[data-k]')];

  const inputValue = input => {
    if (input.type === 'checkbox') return input.checked;
    return input.type === 'number' ? Number(input.value) : input.value;
  };
  const readChoices = () =>
    Object.fromEntries(inputs.map(input => [input.dataset.k, inputValue(input)]));

  const saveToAddress = choices => {
    const chosen = Object.entries(choices).filter(([, value]) => value !== '' && value !== false);
    history.replaceState(null, '', `#${new URLSearchParams(chosen)}`);
  };
  const restoreFromAddress = () => {
    if (location.hash.length < 2) return;
    const saved = new URLSearchParams(location.hash.slice(1));
    for (const input of inputs) {
      const value = saved.get(input.dataset.k);
      if (input.type === 'checkbox') input.checked = value === 'true';
      else if (value != null) input.value = value;
      else if (input.type !== 'number') input.value = '';
    }
  };

  // --- the numbers ---
  const enchantmentModifiers = id =>
    DB.enchantments.find(enchantment => enchantment.id === id)?.m || {};
  /** Item effects hold the armor of tier 0. */
  const armorFromTier = (id, tier) => {
    const byTier = DB.items[id].a.ar;
    return { armorflat: atTier(byTier, tier) - atTier(byTier, 0) };
  };

  const totalModifiers = choices => {
    const slots = [choices.head, choices.chest, choices.feet];
    const armor = slots.filter(Boolean);
    const trinkets = [choices.ability, ...TRINKET_KEYS.map(key => choices[key])].filter(Boolean);
    const set = DB.sets.find(({ p: pieces }) => pieces.every((id, index) => id === slots[index]));
    const weaponType = DB.items[choices.weapon]?.w.dt;
    const potions = DB.potions.filter(({ type }) => !type || type === weaponType);
    return Calc.sumModifiers([
      ...[...armor, ...trinkets].map(id => DB.effects[id]),
      ...armor.map(id => armorFromTier(id, choices.tier)),
      ...armor.map(() => enchantmentModifiers(choices.armorEnchant)),
      ...trinkets.map(() => enchantmentModifiers(choices.trinketEnchant)),
      set?.m,
      DB.effects[DB.items[choices.food]?.n],
      ...(choices.potions ? potions.map(potion => potion.m) : []),
      ...(choices.banners ? DB.banners : []),
    ]);
  };

  /** An enchantment on a weapon helps only that weapon. */
  const weaponModifiers = (modifiers, enchantment) =>
    Calc.sumModifiers([
      modifiers,
      {
        attackspeed: enchantment.attackspeed || 0,
        critchance: enchantment.critchance || 0,
        critdamage: enchantment.critdamage || 0,
        summonsspeed: enchantment.summonsspeed || 0,
      },
    ]);

  /**
   * Damage a second from the hits that a test fight in the game measured. Each entry of a profile
   * is one kind of hit: its share of the weapon damage, hits a second, and how much speed adds.
   */
  const weaponDps = ({ id, enchantmentId, minions = 1, speedBonus, choices, modifiers }) => {
    const weapon = DB.items[id]?.w;
    const measuredHits = DB.profiles[id]?.src;
    if (!weapon || !measuredHits) return 0;
    const enchantment = enchantmentModifiers(enchantmentId);
    const own = weaponModifiers(modifiers, enchantment);
    const speed = speedBonus(own, weapon.dt);
    return measuredHits.reduce((total, [share, hitsPerSecond, speedGain]) => {
      const damage = Calc.averageHit({
        base: atTier(weapon.d, choices.tier) * share * (1 + (enchantment.damage || 0)),
        type: weapon.dt,
        pen: atTier(weapon.p, choices.tier),
        crit: atTier(weapon.c, choices.tier),
        armor: choices.armor,
        modifiers: own,
      });
      return total + hitsPerSecond * minions * (1 + speed * speedGain) * damage;
    }, 0);
  };

  const handDps = (choices, modifiers) => {
    const dps = weaponDps({
      id: choices.weapon,
      enchantmentId: choices.enchant,
      speedBonus: (own, type) => Calc.attackSpeed(type, own) - 1,
      choices,
      modifiers,
    });
    return (dps * choices.uptime) / 100;
  };
  const minionDps = (choices, modifiers, slots) => {
    const slotsForOne = DB.items[choices.minion]?.w.sl;
    return weaponDps({
      id: choices.minion,
      enchantmentId: choices.minionEnchant,
      // Profiles count hits for each slot, and a minion that does not fit fully is not there.
      minions: Math.floor(slots / slotsForOne) * slotsForOne,
      speedBonus: own => own.summonsspeed || 0,
      choices,
      modifiers,
    });
  };

  // --- the result ---
  const draw = () => {
    const choices = readChoices();
    const modifiers = totalModifiers(choices);
    const slots = 1 + (modifiers.maxsummons || 0);
    const fromWeapon = handDps(choices, modifiers);
    const fromMinions = minionDps(choices, modifiers, slots);
    const survival = Calc.effectiveHealth({
      baseHealth: choices.health,
      modifiers,
      hits: [Math.max(1, choices.hit)],
      scale: 1 + (DB.scaling[choices.inc - 1] || 0),
    });
    const facts = [
      ['damage a second', num(fromWeapon + fromMinions)],
      ['from the weapon', num(fromWeapon)],
      ['from minions', num(fromMinions)],
      ['minion slots', slots],
      ['armor', num(Calc.totalArmor(modifiers))],
      ['max health', num(Calc.maxHealth(choices.health, modifiers))],
      ['damage from one hit', num(survival.taken)],
      ['hits until you die', num(survival.hits)],
      ['effective health', num(survival.ehp)],
    ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`);
    const bonuses = Wiki.mods(modifiers).join(', ') || 'none';
    result.innerHTML = [
      `<dl class="facts" aria-live="polite">${facts.join('')}</dl>`,
      `<p class="note">All bonuses: ${bonuses}</p>`,
    ].join('');
    saveToAddress(choices);
  };

  restoreFromAddress();
  form.addEventListener('input', draw);
  draw();
})();
