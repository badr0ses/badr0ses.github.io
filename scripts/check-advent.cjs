// Behaviour checks with simulated clocks and a stub clipboard; no game redemption.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'advent.js'), 'utf8');
const config = fs.readFileSync(path.join(root, 'advent-config.js'), 'utf8');
const expectedCodes = [
  'VQQ41DAGRX', 'XQ1CP4J4BZ', 'I4IBXFPN3O', '6N4BC2U4PY', '80VV9PQHGD',
  'CBPJ49C3U1', '6OPRCI73PZ', 'TRBAR8DSK7', 'KBVP5A77IO', 'ZL4RLUMXR1',
  'MBSULI7TRP', '5MFC9BMUJY', '93D0NZKL3D', 'H6GR7H9H3R', 'JGFZI2536J',
  'KVPXG8GZD9', 'UK86ENYB8Y', 'MIUAVM9SXV', 'QM10MACA5E', 'PEF33N80F3',
  '6H1N77FTCX', 'TIG6G3H6HS', 'VT1QQ76UKB', 'LEKBAWS27T', 'JJ56GTHNC3'
];
const expectedItemIds = [11040, 9489, 11039, 9491, 11036, 9490, 9487, 9485, 9486, 11042, 9492, 11037, 9488, 9482, 11032, 9493, 9484, 11034, 11035, 9483, 9481, 11038, 11033, 11043, 11041];

class Element {
  constructor() {
    this.children = []; this.listeners = {}; this.dataset = {}; this.style = {};
    this.attributes = {}; this.textContent = ''; this.hidden = false; this.open = false;
    this.classes = new Set();
    this.classList = { toggle: (name, on) => on ? this.classes.add(name) : this.classes.delete(name) };
  }
  get firstElementChild() { return this.children[0]; }
  append(child) { this.children.push(child); }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  async emit(type, event = {}) { for (const callback of this.listeners[type] || []) await callback(event); }
  showModal() { this.open = true; }
  close() { this.open = false; this.emit('close'); }
}

function fixture(initial, { store = new Map(), blocked = false } = {}) {
  let time = new Date(initial).valueOf();
  const elements = new Map();
  const get = id => { if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id); };
  const document = new Element();
  document.getElementById = get;
  document.createElement = () => new Element();
  const window = new Element();
  const intervals = [];
  const copies = [];
  const context = vm.createContext({
    window, document,
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [time])); } },
    localStorage: {
      getItem(key) { if (blocked) throw Error('blocked'); return store.get(key) || null; },
      setItem(key, value) { if (blocked) throw Error('blocked'); store.set(key, value); }
    },
    navigator: { clipboard: { writeText: async value => copies.push(value) } },
    setInterval: callback => intervals.push(callback)
  });
  vm.runInContext(config, context);
  assert.equal(window.BAD_ROSES_ADVENT.year, 2026);
  assert.equal(Object.keys(window.BAD_ROSES_ADVENT.codes).length, 25);
  for (let day = 1; day <= 25; day++) {
    assert.equal(window.BAD_ROSES_ADVENT.codes[day], expectedCodes[day - 1], `Supplied code for day ${day}`);
    assert.equal(window.BAD_ROSES_ADVENT.rewards[day].itemId, expectedItemIds[day - 1], `Supplied reward ID for day ${day}`);
  }
  vm.runInContext(source, context);
  return { get, window, store, copies,
    doors: get('advent-doors').children,
    tick(value) { time = new Date(value).valueOf(); intervals.forEach(callback => callback()); }
  };
}

(async () => {
  process.env.TZ = 'Europe/Vienna';
  for (let day = 1; day <= 25; day++) {
    const app = fixture(`2026-12-${String(day).padStart(2, '0')}T12:00:00`);
    assert.equal(app.doors.length, 25);
    assert.deepEqual(app.doors.filter(door => !door.disabled).map(door => Number(door.dataset.day)), [day]);
    assert.equal(app.doors.filter(door => door.classes.has('is-missed')).length, day - 1);
    for (const door of app.doors) {
      if (door.disabled) await door.emit('click'); // Date guard also rejects synthetic/stale clicks.
    }
    assert.equal(app.get('advent-dialog').open, false);
    await app.doors[day - 1].emit('click');
    assert.equal(app.get('advent-dialog').open, true);
    assert.match(app.get('advent-dialog-message').textContent, /Redeem this code/);
    assert.equal(app.get('advent-code-gift').hidden, false);
    assert.equal(app.get('advent-code').textContent, expectedCodes[day - 1]);
    assert.equal(app.get('advent-reward').textContent, app.window.BAD_ROSES_ADVENT.rewards[day].name);
    await app.get('advent-copy').emit('click');
    assert.deepEqual(app.copies, [expectedCodes[day - 1]]);
    assert(app.doors[day - 1].classes.has('is-opened'));
    assert(!app.doors[day - 1].classes.has('is-missed'));
  }
  for (const time of ['2026-11-30T23:59:59', '2026-12-26T00:00:00', '2027-12-01T12:00:00']) {
    const app = fixture(time);
    assert(app.doors.every(door => door.disabled));
  }

  // The same instant is December 1 in Vienna and November 30 in Los Angeles.
  const instant = '2026-11-30T23:30:00Z';
  process.env.TZ = 'Europe/Vienna';
  assert.equal(fixture(instant).doors[0].disabled, false);
  process.env.TZ = 'America/Los_Angeles';
  assert(fixture(instant).doors.every(door => door.disabled));
  const american = fixture('2026-12-01T07:59:59Z');
  assert(american.doors.every(door => door.disabled));
  american.tick('2026-12-01T08:00:00Z');
  assert.equal(american.doors[0].disabled, false);
  process.env.TZ = 'Pacific/Auckland';
  assert.equal(fixture(instant).doors[0].disabled, false);

  process.env.TZ = 'Europe/Vienna';
  const midnight = fixture('2026-12-01T23:59:59');
  await midnight.doors[0].emit('click');
  midnight.tick('2026-12-02T00:00:00');
  assert.equal(midnight.get('advent-dialog').open, false);
  assert.equal(midnight.get('advent-code').textContent, '');
  assert(midnight.doors[0].disabled);
  assert.equal(midnight.doors[1].disabled, false);
  assert(midnight.doors[0].classes.has('is-opened'));
  const reload = fixture('2026-12-02T12:00:00', { store: midnight.store });
  assert(reload.doors[0].classes.has('is-opened'), 'Opened marks survive reload');
  reload.tick('2026-12-03T00:00:00');
  assert(reload.doors[1].classes.has('is-missed'), 'Unopened past day is missed');

  const privateMode = fixture('2026-12-01T12:00:00', { blocked: true });
  await privateMode.doors[0].emit('click');
  assert(privateMode.doors[0].classes.has('is-opened'));
  assert.match(privateMode.get('advent-progress-note').textContent, /page visit only/);
  privateMode.tick('2026-12-02T12:00:00');
  await privateMode.doors[1].emit('click');
  assert(privateMode.doors[0].classes.has('is-opened'));

  const empty = fixture('2026-12-01T12:00:00');
  empty.window.BAD_ROSES_ADVENT.codes[1] = '';
  await empty.doors[0].emit('click');
  assert.match(empty.get('advent-dialog-message').textContent, /hasn’t been added/);
  assert.equal(empty.get('advent-code-gift').hidden, true);
  assert.equal(empty.get('advent-code').textContent, '');
  assert.equal(empty.get('advent-reward').textContent, '');
  await empty.get('advent-copy').emit('click');
  assert.deepEqual(empty.copies, []);
  console.log('Advent checks passed: all 25 days, local timezone boundaries, date guards, popups, copying, midnight rollover, opened/missed marks and storage fallback.');
})().catch(error => { console.error(error); process.exitCode = 1; });
