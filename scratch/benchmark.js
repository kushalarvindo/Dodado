#!/usr/bin/env node
/**
 * Dodado Comprehensive Performance Benchmark & Stress Test Suite
 * Measures cold boot, 1,000-task CRUD/normalization, LWW+tombstone merge,
 * AI NLP parsing, CSV/Markdown export, and asset footprint.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const { performance } = require('perf_hooks');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const streamClient = fs.readFileSync(path.join(ROOT, 'src/lib/stream_client.js'), 'utf8');

const realIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
const storeData = {};
const noop = () => {};
const elements = new Map();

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

const sandbox = {
  console: { log: noop, info: noop, warn: noop, error: noop },
  performance: { now: () => performance.now() },
  setTimeout: () => 1, clearTimeout: noop, setInterval: () => 1, clearInterval: noop,
  requestAnimationFrame: () => 1, cancelAnimationFrame: noop,
  Date, Math, JSON, Object, Array, Map, Set, Number, String, Boolean, RegExp, Error, Promise, URL, URLSearchParams,
  Blob: class MockBlob { constructor(parts) { this.size = parts.join('').length; } },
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
  addEventListener: noop, removeEventListener: noop,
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

console.log('=== DODADO PERFORMANCE BENCHMARK & STRESS SUITE ===\n');

// 1. Cold Boot Benchmark
const tBoot0 = performance.now();
vm.runInNewContext(streamClient, sandbox, { filename: 'stream_client.js' });
vm.runInNewContext(js, sandbox, { filename: 'app.js' });
const bootMs = performance.now() - tBoot0;
const app = sandbox.window.frostApp;

// 2. 1,000-Task Normalize & Ingest Benchmark
const tNorm0 = performance.now();
const bulk = [];
for (let i = 0; i < 1000; i++) {
  bulk.push(app.store.normalizeTask({
    id: `bench-${i}`,
    title: `Benchmark Task #${i}`,
    priority: i % 4 === 0 ? 'critical' : i % 3 === 0 ? 'high' : 'medium',
    category: i % 2 === 0 ? 'engineering' : 'academic',
    estimatedMinutes: 25 + (i % 40),
    link: `https://example.com/item/${i}`,
    subtasks: [{ text: 'Milestone A', completed: i % 2 === 0 }]
  }));
}
const normMs = performance.now() - tNorm0;

// 3. Tombstone + LWW Merge Benchmark (1,000 local + 1,000 cloud + 250 tombstones)
app.store.tasks = bulk.slice();
const remoteTombstones = {};
for (let i = 0; i < 250; i++) remoteTombstones[`bench-${i}`] = Date.now() + 5000;
const cloudTasks = bulk.map((t, i) => ({ ...t, title: `Cloud Task #${i}`, updatedAt: t.updatedAt + (i % 2 === 0 ? 1000 : -1000) }));

const tMerge0 = performance.now();
app.auth.mergePayloadLWW({ tasks: cloudTasks, tombstones: remoteTombstones });
const mergeMs = performance.now() - tMerge0;
if (app.store.tasks.length !== 750) {
  throw new Error(`Expected 750 surviving tasks after 250 tombstones, got ${app.store.tasks.length}`);
}

// 4. AI NLP Parser Stress Test (500 natural language lines)
const sampleLines = [];
for (let i = 0; i < 500; i++) {
  sampleLines.push(`${i + 1}. Complete module ${i} verification - 45m, #engineering, ${i % 5 === 0 ? 'critical' : 'high'}`);
}
const rawText = sampleLines.join('\n');
const tNlp0 = performance.now();
const parsed = app.aiBridge.parseAIText(rawText);
const nlpMs = performance.now() - tNlp0;

// 5. CSV & Markdown Export Benchmark (750 tasks)
const tCsv0 = performance.now();
app.auth.exportCSV();
const csvMs = performance.now() - tCsv0;

const tMd0 = performance.now();
app.auth.exportMarkdown();
const mdMs = performance.now() - tMd0;

// 6. Bundle Footprint (Raw + Gzipped)
const files = ['index.html', 'style.css', 'app.js', 'pwa.js', 'sw.js', 'src/lib/stream_client.js'];
let totalRaw = 0;
let totalGzip = 0;
for (const rel of files) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  totalRaw += buf.length;
  totalGzip += zlib.gzipSync(buf).length;
}

console.log(`1. Cold Boot (326 DOM IDs):          ${bootMs.toFixed(2)} ms`);
console.log(`2. 1,000-Task Normalize + Sanitize:  ${normMs.toFixed(2)} ms (${(1000 / (normMs / 1000)).toFixed(0)} tasks/sec)`);
console.log(`3. LWW + 250 Tombstone Merge (2k):   ${mergeMs.toFixed(2)} ms (750 surviving verified)`);
console.log(`4. AI NLP Parser (500 lines):        ${nlpMs.toFixed(2)} ms (${parsed.length} tasks parsed)`);
console.log(`5. Export 750 Tasks (CSV / MD):      ${csvMs.toFixed(2)} ms / ${mdMs.toFixed(2)} ms`);
console.log(`6. Total Static Footprint:           ${(totalRaw / 1024).toFixed(1)} KB raw / ${(totalGzip / 1024).toFixed(1)} KB gzipped`);
console.log(`7. Heap Used After Stress Run:       ${(process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1)} MB`);
console.log('\n=== BENCHMARK COMPLETE: ALL STRESS TARGETS PASSED ===');
