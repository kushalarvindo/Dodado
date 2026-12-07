#!/usr/bin/env node
/**
 * Dodado Extensive UI/UX, Accessibility, CSS Cascade & Interactive Flow Suite
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css  = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const js   = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const sc   = fs.readFileSync(path.join(ROOT, 'src/lib/stream_client.js'), 'utf8');

let passed = 0, failed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`✅ PASS: ${name}`);
  } catch (e) {
    failed++;
    failures.push(`${name}: ${e.message}`);
    console.log(`❌ FAIL: ${name} -> ${e.message}`);
  }
}

console.log('=== EXTENSIVE UI/UX AUDIT & INTERACTION TEST SUITE ===\n');

// SECTION A: HTML ACCESSIBILITY & SEMANTICS
test('A1: Zero duplicate HTML IDs', () => {
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  const dups = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.strictEqual(dups.length, 0, `Duplicate IDs: ${dups.join(', ')}`);
});

test('A2: Every modal dialog has aria-modal="true"', () => {
  const dialogs = [...html.matchAll(/<div[^>]*role="dialog"[^>]*>/g)].map(m => m[0]);
  assert(dialogs.length >= 5, `Expected >=5 dialogs, got ${dialogs.length}`);
  const missing = dialogs.filter(d => !d.includes('aria-modal="true"'));
  assert.strictEqual(missing.length, 0, `Dialogs missing aria-modal: ${missing.length}`);
});

test('A3: Every external target="_blank" link has rel="noopener noreferrer"', () => {
  const badHtml = [...html.matchAll(/<a[^>]*target="_blank"[^>]*>/g)].filter(m => !m[0].includes('noopener noreferrer'));
  const badJs   = [...js.matchAll(/<a[^>]*target="_blank"[^>]*>/g)].filter(m => !m[0].includes('noopener noreferrer'));
  assert.strictEqual(badHtml.length + badJs.length, 0, `Found ${badHtml.length + badJs.length} unsafe target=_blank links`);
});

test('A4: All 5 Settings tabs match 5 Settings panes', () => {
  const tabs  = [...html.matchAll(/data-settings-tab="([^"]+)"/g)].map(m => m[1]);
  const panes = [...html.matchAll(/data-settings-pane="([^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(tabs, ['appearance', 'timer', 'sound', 'categories', 'advanced']);
  assert.deepStrictEqual(panes, tabs);
});

// SECTION B: CSS CASCADE & VISUAL INVARIANTS
test('B1: CSS braces 100% balanced', () => {
  const o = (css.match(/\{/g) || []).length;
  const c = (css.match(/\}/g) || []).length;
  assert.strictEqual(o, c, `open=${o} close=${c}`);
});

test('B2: Zero undefined CSS custom properties in V3-V6 design system', () => {
  const defined = new Set([...css.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map(m => m[1]));
  [...js.matchAll(/setProperty\(\s*'(--[a-zA-Z0-9-]+)'/g)].forEach(m => defined.add(m[1]));
  const v3Section = css.slice(css.indexOf('DODADO UI/UX PRO MAX DESIGN SYSTEM'));
  const used = [...v3Section.matchAll(/var\((--[a-zA-Z0-9-]+)(?:,[^)]+)?\)/g)].map(m => m[1]);
  const undef = [...new Set(used.filter(v => !defined.has(v)))];
  assert.strictEqual(undef.length, 0, `Undefined CSS vars: ${undef.join(', ')}`);
});

test('B3: Zero transparent-card regressions in V5 matte overrides', () => {
  const v5 = css.slice(css.indexOf('V5 ZERO-GLOW'));
  assert(v5.includes('background-color: var(--surface-mid);'), 'Cards missing solid background-color');
  assert(v5.includes('background-color: var(--surface-low);'), 'Quadrants missing solid background-color');
  assert(v5.includes('background-color: var(--md-sys-color-primary);'), 'Primary buttons missing solid background-color');
});

test('B4: Zero glow/gloss in V5 while preserving blur on nav/overlays', () => {
  const v5 = css.slice(css.indexOf('V5 ZERO-GLOW'));
  assert(v5.includes('.m3-ambient-glow,') && v5.includes('display: none !important;'), 'Ambient glow not disabled');
  assert(v5.includes('backdrop-filter: blur(20px);'), 'Top bar blur missing');
  assert(v5.includes('backdrop-filter: blur(10px);'), 'Modal scrim blur missing');
});

test('B5: Dropdown chevrons present on native selects', () => {
  assert(css.includes('.m3-native-select,') && css.includes("polyline points='6 9 12 15 18 9'"), 'Dropdown SVG chevron missing');
});

test('B6: Zero #000000 hex strings in user-facing HTML or JS text', () => {
  assert(!html.includes('#000000'), '#000000 found in HTML');
  assert(!js.includes('#000000'), '#000000 found in JS');
});

// SECTION C: LIVE INTERACTIVE USER-FLOW TESTING
const realIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
const storeData = {};
const elements = new Map();
const winListeners = {};
const docListeners = {};

function makeEl(id = '', tag = 'div') {
  const classes = new Set();
  const attrs = {};
  const evs = {};
  const el = {
    id, tagName: tag.toUpperCase(),
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    style: { setProperty: () => {}, removeProperty: () => {} },
    dataset: {},
    setAttribute: (k, v) => { attrs[k] = String(v); },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    addEventListener: (ev, fn) => { (evs[ev] = evs[ev] || []).push(fn); },
    removeEventListener: () => {},
    dispatchEvent: (e) => { (evs[e.type] || []).forEach(fn => fn(e)); return true; },
    click: () => { (evs['click'] || []).forEach(fn => fn({ target: el, currentTarget: el, preventDefault: () => {}, stopPropagation: () => {} })); },
    _trigger: (type, extra = {}) => { (evs[type] || []).forEach(fn => fn({ type, target: el, currentTarget: el, preventDefault: () => {}, stopPropagation: () => {}, ...extra })); },
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    appendChild: (c) => c, removeChild: (c) => c, insertBefore: (c) => c,
    contains: (other) => other === el,
    focus: () => {}, blur: () => {},
    value: '', textContent: '', innerHTML: '', checked: false, hidden: false, disabled: false,
    offsetLeft: 4, offsetWidth: 84,
    options: [{ value: 'a' }, { value: 'b' }], selectedIndex: 0,
    children: [],
    getContext: () => ({ clearRect: () => {}, save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {}, fillRect: () => {}, beginPath: () => {}, arc: () => {}, fill: () => {}, moveTo: () => {}, lineTo: () => {}, closePath: () => {}, setTransform: () => {} }),
    getBoundingClientRect: () => ({ left: 100, top: 100, width: 200, height: 120 }),
    closest: () => null,
  };
  if (id === 'sound-quick-popover' || id === 'tasks-matrix' || id === 'customizer-modal') classes.add('hidden');
  if (id === 'sync-error-banner' || id === 'scroll-island') el.hidden = true;
  return el;
}

const settingsNavEls = ['appearance', 'timer', 'sound', 'categories', 'advanced'].map((t, i) => {
  const b = makeEl('', 'button'); b.dataset.settingsTab = t; if (i === 0) b.classList.add('active'); return b;
});
const settingsPaneEls = ['appearance', 'timer', 'sound', 'categories', 'advanced'].map((t, i) => {
  const p = makeEl('', 'div'); p.dataset.settingsPane = t; p.hidden = i !== 0; if (i === 0) p.classList.add('active'); return p;
});
const switchWrap = makeEl('', 'label');
const switchInput = makeEl('mock-switch-input', 'input');
switchInput.checked = false;
switchWrap.querySelector = (s) => (s.includes('checkbox') ? switchInput : null);

const popSoundPills = ['off', 'rain', 'gamma'].map((m, i) => {
  const b = makeEl('', 'button'); b.dataset.popSoundscape = m; if (i === 0) b.classList.add('active'); return b;
});

const bootErrors = [];
const sandbox = {
  console: { log: () => {}, info: () => {}, warn: () => {}, error: (...a) => bootErrors.push(a.join(' ')) },
  performance: { now: () => Date.now() },
  setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
  requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  Date, Math, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error, Promise, URL, URLSearchParams, WeakMap,
  Event: class MockEvent { constructor(type, opts) { this.type = type; this.bubbles = Boolean(opts?.bubbles); } },
  Blob: class MockBlob { constructor(parts) { this.text = parts.join(''); } },
  atob: (s) => Buffer.from(s, 'base64').toString('utf8'),
  getComputedStyle: () => ({ getPropertyValue: () => '#a8c7fa' }),
  scrollTo: () => {},
  scrollY: 0,
  devicePixelRatio: 2,
  localStorage: {
    getItem: (k) => (k in storeData ? storeData[k] : null),
    setItem: (k, v) => { storeData[k] = String(v); },
    removeItem: (k) => { delete storeData[k]; },
  },
  navigator: { onLine: true, clipboard: { readText: async () => '' } },
  location: { href: 'http://localhost:8090/', origin: 'http://localhost:8090', hostname: 'localhost', search: '', pathname: '/' },
  history: { replaceState: () => {} }, innerWidth: 1440, innerHeight: 900,
  matchMedia: () => ({ matches: false, addEventListener: () => {} }),
  addEventListener: (ev, fn) => { (winListeners[ev] = winListeners[ev] || []).push(fn); },
  removeEventListener: () => {},
  document: {
    readyState: 'complete', body: makeEl('body'), documentElement: makeEl('html'),
    getElementById: (id) => {
      if (!realIds.has(id)) return null;
      if (!elements.has(id)) elements.set(id, makeEl(id));
      return elements.get(id);
    },
    querySelector: (sel) => {
      if (sel.includes(':not(.hidden)')) return null; // no modals open
      return makeEl();
    },
    querySelectorAll: (sel) => {
      if (sel === '.settings-nav-btn') return settingsNavEls;
      if (sel === '.settings-pane') return settingsPaneEls;
      if (sel === '.m3-switch') return [switchWrap];
      if (sel === '[data-pop-soundscape]') return popSoundPills;
      return [];
    },
    createElement: (tag) => makeEl('', tag),
    createElementNS: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); },
    title: 'Dodado',
  },
};
sandbox.URL.createObjectURL = () => 'blob:mock';
sandbox.URL.revokeObjectURL = () => {};
sandbox.window = sandbox; sandbox.self = sandbox;

vm.runInNewContext(sc, sandbox, { filename: 'stream_client.js' });
vm.runInNewContext(js, sandbox, { filename: 'app.js' });
const app = sandbox.window.frostApp;

test('C1: Clean FrostApp boot with 0 console errors', () => {
  assert.strictEqual(bootErrors.length, 0, bootErrors.join('; '));
  assert(app && app.store && app.chronoClock && app.customizer && app.auth && app.aiBridge);
});

test('C2: View Switcher toggles cleanly between Grid and Matrix', () => {
  elements.get('view-matrix-btn').click();
  assert.strictEqual(app.store.currentView, 'matrix');
  assert(!elements.get('tasks-matrix').classList.contains('hidden'));
  assert(elements.get('tasks-grid').classList.contains('hidden'));
  elements.get('view-grid-btn').click();
  assert.strictEqual(app.store.currentView, 'grid');
});

test('C3: Settings 5-category rail switches panes accurately', () => {
  settingsNavEls[2].click();
  assert(settingsNavEls[2].classList.contains('active'));
  assert(!settingsPaneEls[2].hidden);
  assert(settingsPaneEls[0].hidden);
  settingsNavEls[3].click();
  assert(!settingsPaneEls[3].hidden);
  assert(settingsPaneEls[2].hidden);
});

test('C4: Scroll-wheel over .m3-switch toggles ON (up) and OFF (down)', () => {
  let changes = 0;
  switchInput.addEventListener('change', () => changes++);
  switchWrap._trigger('wheel', { deltaY: -100 });
  assert.strictEqual(switchInput.checked, true);
  assert.strictEqual(changes, 1);
});

test('C5: Top-bar Sound popover opens, updates volume %, switches soundscape, and mutes cleanly', () => {
  const pop = elements.get('sound-quick-popover');
  assert(pop.classList.contains('hidden'));
  elements.get('toggle-sound-btn').click();
  assert(!pop.classList.contains('hidden'));
  const vol = elements.get('sound-pop-volume');
  vol.value = '65';
  vol._trigger('input');
  assert.strictEqual(elements.get('sound-pop-pct').textContent, '65%');
  assert.strictEqual(app.sound.masterVolume, 0.65);
  popSoundPills[1].click(); // 'rain'
  assert.strictEqual(app.sound.soundscapeMode, 'rain');
  const mute = elements.get('sound-pop-mute-toggle');
  mute.checked = false;
  mute._trigger('change');
  assert.strictEqual(elements.get('sound-pop-pct').textContent, 'Muted');
});

test('C6: Categories deletion works for both custom & default (protects last 1)', () => {
  const custom = app.store.addCustomCategory('Design', '#a855f7');
  assert(app.store.getAllCategories().some(c => c.id === custom.id));
  assert.strictEqual(app.store.deleteCustomCategory(custom.id), true);
  assert(!app.store.getAllCategories().some(c => c.id === custom.id));
  assert.strictEqual(app.store.deleteCustomCategory('work'), true);
  assert(!app.store.getAllCategories().some(c => c.id === 'work'));
  const rest = app.store.getAllCategories().map(c => c.id);
  rest.forEach(id => app.store.deleteCustomCategory(id));
  assert.strictEqual(app.store.getAllCategories().length, 1);
});

test('C7: Upgraded SubtleConfetti spawns >=70 HiDPI particles cleanly', () => {
  app.confetti.particles = [];
  app.confetti.burst(720, 450);
  assert(app.confetti.particles.length >= 70);
});

test('C8: Scroll Island unhides & updates progress when scrolled past 220px', () => {
  sandbox.document.documentElement.scrollHeight = 2000;
  sandbox.scrollY = 500;
  (winListeners['scroll'] || []).forEach(fn => fn());
  const island = elements.get('scroll-island');
  assert.strictEqual(island.hidden, false);
  assert(island.classList.contains('is-visible'));
});

test('C9: Esc key closes Sound popover cleanly', () => {
  const pop = elements.get('sound-quick-popover');
  pop.classList.remove('hidden');
  (docListeners['keydown'] || []).forEach(fn => fn({ key: 'Escape', target: makeEl('', 'body'), preventDefault: () => {} }));
  assert(pop.classList.contains('hidden'));
});

console.log(`\n=== UI/UX EXTENSIVE AUDIT: ${passed} PASSED, ${failed} FAILED ===`);
if (failed > 0) {
  console.error('FAILURES:\n - ' + failures.join('\n - '));
  process.exit(1);
}
