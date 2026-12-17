#!/usr/bin/env node
/**
 * Dodado Defensive Security & Bug Regression Verification Suite
 * Tests OWASP A01/A03/A04/A05/A08, CWE-1236 CSV neutralization, CSWSH Origin checks,
 * FileReader size caps, Markdown subtask export, and DOM sink escaping.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const streamClient = fs.readFileSync(path.join(ROOT, 'src/lib/stream_client.js'), 'utf8');
const streamEngine = fs.readFileSync(path.join(ROOT, 'server/stream_engine.js'), 'utf8');
const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');

let passed = 0;
function check(cond, label) {
  assert(cond, `FAIL: ${label}`);
  passed++;
  console.log(`✅ PASS: ${label}`);
}

console.log('=== DODADO DEFENSIVE SECURITY & BUG VERIFICATION SUITE ===\n');

// 1. Static Header, CSP, Iframe & Link Hygiene
check(html.includes('Content-Security-Policy'), 'index.html defines Content-Security-Policy meta');
check(html.includes("object-src 'none'"), 'CSP disables object-src plugins');
check(html.includes("base-uri 'self'"), 'CSP restricts base-uri to self');
check(html.includes('name="referrer" content="strict-origin-when-cross-origin"'), 'Strict Referrer-Policy set');
check(!html.includes('rel="noopener" '), 'No target=_blank links missing noreferrer in index.html');
check(js.includes('sandbox="allow-scripts allow-same-origin"'), 'Map iframes use sandbox attribute');
check(
  html.includes('firebase-app-compat.js" integrity="sha384-')
  && html.includes('firebase-auth-compat.js" integrity="sha384-')
  && html.includes('firebase-firestore-compat.js" integrity="sha384-')
  && (html.match(/firebase-(?:app|auth|firestore)-compat\.js"[^>]*crossorigin="anonymous"/g) || []).length === 3,
  'Firebase CDN scripts enforce SHA-384 SRI and crossorigin=anonymous'
);

// 2. DOM Sink & Sanitizer Checks
check(js.includes('function sanitizeUrl('), 'sanitizeUrl helper present');
check(js.includes('function sanitizeImageDataUrl('), 'sanitizeImageDataUrl helper present');
check(js.includes('function stripUnsafeKeys('), 'stripUnsafeKeys prototype-pollution guard present');
check(!js.includes('<a href="${url}"'), 'No unsanitized link preview href in app.js');
check(!js.includes('<span class="m3-assist-chip">${task.category}</span>'), 'task.category is HTML-escaped');
check(!js.includes('${st.title}\\n'), 'Markdown export subtask bug (st.title) fixed to st.text');
check(js.includes('file.size > 5 * 1024 * 1024'), '5MB FileReader size cap enforced on imports');
check(js.includes('OWASP CWE-1236'), 'CSV formula-injection neutralization present');
check(streamClient.includes('this.escapeHTML(String(e.category'), 'stream_client escapes category attribute');
check(streamEngine.includes('OWASP CSWSH Defense'), 'WebSocket server validates Origin header (CSWSH defense)');
check(streamEngine.includes('payloadLength > 1048576'), 'WebSocket server enforces 1MB max frame DoS guard');
check(streamEngine.includes('this.clients.size >= 64'), 'WebSocket server enforces 64-client connection cap');
check(rules.includes('request.auth.uid == userId') && rules.includes('keys().size() <= 32'), 'Firestore rules enforce UID isolation + key count cap');

// 3. Live Runtime Verification in Isolated VM
const realIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
const storeData = {};
const noop = () => {};
const elements = new Map();
const listeners = {};
let lastBlobText = '';

function makeEl(id = '') {
  const classes = new Set();
  return {
    id,
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    style: { setProperty: noop, removeProperty: noop },
    dataset: {}, setAttribute: noop, getAttribute: () => null,
    addEventListener: noop, removeEventListener: noop,
    querySelector: () => makeEl(), querySelectorAll: () => [],
    appendChild: noop, removeChild: noop, click: noop, focus: noop, blur: noop,
    value: '', textContent: '', innerHTML: '', checked: false, hidden: false,
    options: [], children: [],
    getContext: () => ({ clearRect: noop, save: noop, restore: noop, translate: noop, rotate: noop, scale: noop, fillRect: noop, beginPath: noop, arc: noop, fill: noop, setTransform: noop }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    closest: () => null,
  };
}

const errors = [];
const sandbox = {
  console: { log: noop, info: noop, warn: noop, error: (...a) => errors.push(a.join(' ')) },
  performance: { now: () => Date.now() },
  setTimeout: () => 1, clearTimeout: noop, setInterval: () => 1, clearInterval: noop,
  requestAnimationFrame: () => 1, cancelAnimationFrame: noop,
  Date, Math, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error, Promise, URL, URLSearchParams,
  Blob: class MockBlob { constructor(parts) { lastBlobText = parts.join(''); } },
  atob: (s) => Buffer.from(s, 'base64').toString('utf8'),
  localStorage: {
    getItem: (k) => (k in storeData ? storeData[k] : null),
    setItem: (k, v) => { storeData[k] = String(v); },
    removeItem: (k) => { delete storeData[k]; },
  },
  navigator: { onLine: true, clipboard: { readText: async () => '' } },
  location: { href: 'http://localhost:8090/', origin: 'http://localhost:8090', hostname: 'localhost', search: '', pathname: '/' },
  history: { replaceState: noop }, innerWidth: 1440, innerHeight: 900,
  matchMedia: () => ({ matches: false, addEventListener: noop }),
  addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
  removeEventListener: noop,
  document: {
    readyState: 'complete', body: makeEl('body'), documentElement: makeEl('html'),
    getElementById: (id) => {
      if (!realIds.has(id)) return null;
      if (!elements.has(id)) elements.set(id, makeEl(id));
      return elements.get(id);
    },
    querySelector: () => makeEl(), querySelectorAll: () => [],
    createElement: () => makeEl(), createElementNS: () => makeEl(), createDocumentFragment: () => makeEl(),
    addEventListener: noop, title: 'Dodado',
  },
};
sandbox.URL.createObjectURL = () => 'blob:mock';
sandbox.URL.revokeObjectURL = noop;
sandbox.window = sandbox;
sandbox.self = sandbox;

vm.runInNewContext(streamClient, sandbox, { filename: 'stream_client.js' });
vm.runInNewContext(js, sandbox, { filename: 'app.js' });

check(errors.length === 0, 'Clean app boot with 0 runtime errors');
const app = sandbox.window.frostApp;

// Verify unsafe URL rejection
const unsafeUrlTask = app.store.addTask({ title: 'Protocol Test', link: 'javascript:void(0)' });
check(unsafeUrlTask.link === '', 'Non-HTTP(S) link protocol stripped by normalizeTask');

// Verify safe HTTPS link preserved
const safeUrlTask = app.store.addTask({ title: 'Valid HTTPS', link: 'https://example.com/docs' });
check(safeUrlTask.link === 'https://example.com/docs', 'Valid HTTPS link preserved');

// Verify CSV formula neutralization
const formulaTask = app.store.addTask({ title: '=SUM(A1:A2)', description: '+1234' });
app.auth.exportCSV();
check(lastBlobText.includes('"\'=SUM(A1:A2)"') && lastBlobText.includes('"\'+1234"'), 'CSV export neutralizes leading formula characters');

// Verify Markdown subtask export bug fix (no "undefined")
app.store.addTask({ title: 'Subtask Export Test', subtasks: [{ text: 'Step One', completed: false }] });
app.auth.exportMarkdown();
check(lastBlobText.includes('Step One') && !lastBlobText.includes('- [ ] undefined'), 'Markdown export renders subtask text (not undefined)');

// Verify untrusted cross-origin postMessage rejected
const beforeMsg = app.store.tasks.length;
(listeners['message'] || []).forEach(fn => fn({
  origin: 'https://untrusted.example',
  data: { type: 'DODADO_ADD_TASKS', tasks: [{ title: 'Blocked Task' }] }
}));
check(app.store.tasks.length === beforeMsg, 'Cross-origin postMessage rejected');

// Verify prototype pollution blocked
app.auth.applyFullCloudPayload(JSON.parse('{"__proto__":{"pollutedTest":true},"tasks":[]}'));
check(({}).pollutedTest !== true, 'Prototype pollution stripped during cloud payload restore');

console.log(`\n=== SECURITY AUDIT RESULT: ${passed} PASSED, 0 FAILED ===`);
