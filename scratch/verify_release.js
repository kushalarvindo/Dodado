const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

async function main() {
  for (const file of ['app.js', 'pwa.js', 'sw.js']) new vm.Script(read(file), { filename: file });
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(new URL(manifest.start_url, 'https://example.com/Dodado/manifest.webmanifest').pathname, '/Dodado/');
  for (const icon of manifest.icons) {
    const data = fs.readFileSync(path.join(root, icon.src));
    const [width, height] = icon.sizes.split('x').map(Number);
    assert.equal(data.readUInt32BE(16), width);
    assert.equal(data.readUInt32BE(20), height);
  }

  // Exercise actual auth methods with a failed cloud write, without connecting to Firebase.
  const source = read('app.js');
  const appStart = source.indexOf('  class FrostApp {');
  const appEnd = source.lastIndexOf("  if (document.readyState === 'loading')");
  const App = vm.runInNewContext(source.slice(appStart, appEnd) + '\nFrostApp;');
  const emptyState = { classList: { add() {}, remove() {} }, innerHTML: '' };
  const app = Object.create(App.prototype);
  app.dom = { emptyState };
  app.store = { tasks: [{ title: 'Existing task' }], searchQuery: '<missing>', activeFilter: 'all' };
  app.updateEmptyState([]);
  assert(emptyState.innerHTML.includes('No tasks matched your search'));
  assert(emptyState.innerHTML.includes('&lt;missing&gt;'));
  app.store.searchQuery = '';
  app.store.activeFilter = 'completed';
  app.updateEmptyState([]);
  assert(emptyState.innerHTML.includes('No completed tasks'));
  app.store.activeFilter = 'all';
  app.updateEmptyState([]);
  assert(emptyState.innerHTML.includes('No tasks in this view'));
  const start = source.indexOf('  class AuthManager {');
  const end = source.indexOf('  class AIAgentBridge {');
  const Auth = vm.runInNewContext(source.slice(start, end) + '\nAuthManager;', {
    localStorage: { setItem() {} }, console: { warn() {} }, setTimeout,
  });
  const statuses = [];
  const auth = Object.create(Auth.prototype);
  Object.assign(auth, {
    mode: 'account', currentUser: { uid: 'test' },
    app: { store: { tasks: [] }, showToast() {} },
    setSyncStatus: status => statuses.push(status),
    onSyncSuccess: () => { throw Error('Failed writes must never report success'); },
    firestore: { collection: () => ({ doc: () => ({ set: () => Promise.reject(Error('offline')) }) }) },
  });
  auth.syncToCloud();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(statuses.at(-1), 'offline');
  auth.firestore = null;
  auth.syncToCloud();
  assert.equal(statuses.at(-1), 'offline');

  // Simulate an offline service worker under a GitHub Pages subdirectory.
  const handlers = {};
  let cachedURLs;
  const worker = {
    registration: { scope: 'https://example.com/Dodado/' },
    location: { origin: 'https://example.com' }, clients: { claim() {} },
    addEventListener: (name, callback) => { handlers[name] = callback; },
  };
  vm.runInNewContext(read('sw.js'), {
    self: worker, URL,
    caches: { open: async () => ({ addAll: async urls => { cachedURLs = urls; }, match: async key => ({ key }) }) },
    fetch: () => { throw Error('Network unavailable'); },
  });
  await new Promise((resolve, reject) => handlers.install({ waitUntil: p => p.then(resolve, reject) }));
  for (const url of cachedURLs) assert(fs.existsSync(path.join(root, new URL(url).pathname.replace('/Dodado/', ''))));
  for (const match of read('index.html').matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    const script = new URL(match[1], worker.registration.scope);
    if (script.origin === worker.location.origin) assert(cachedURLs.includes(script.href), `Missing offline script: ${match[1]}`);
  }
  let response;
  handlers.fetch({ request: { method: 'GET', mode: 'navigate', url: 'https://example.com/Dodado/?tasks=test' }, respondWith: p => { response = p; } });
  assert.equal((await response).key, 'https://example.com/Dodado/index.html');
  for (const url of ['https://example.com/other/', 'https://example.com/Dodado/.env.local', 'https://firestore.googleapis.com/']) {
    handlers.fetch({ request: { method: 'GET', mode: 'navigate', url }, respondWith() { throw Error('Must not intercept ' + url); } });
  }
  console.log('PASS: browser syntax, manifest paths/icons, failed-sync status, offline shell, cache boundaries');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
