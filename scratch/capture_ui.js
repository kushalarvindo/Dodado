const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 5500;
const ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json'
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let reqPath = req.url.split('?')[0];
      if (reqPath === '/') reqPath = '/index.html';
      const filePath = path.join(ROOT, reqPath.replace(/^\//, ''));
      const ext = path.extname(filePath).toLowerCase();
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });

    server.listen(PORT, '127.0.0.1', () => {
      resolve(server);
    });
    server.on('error', reject);
  });
}

async function findBrowserPath() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('No supported browser found for UI verification');
}

function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function main() {
  const server = await startServer();
  console.log(`Local static server active on http://127.0.0.1:${PORT}`);

  const browserPath = await findBrowserPath();
  const cdpPort = 9222;
  const tempProfile = path.join(ROOT, 'scratch', 'temp_browser_profile');
  if (!fs.existsSync(tempProfile)) fs.mkdirSync(tempProfile, { recursive: true });

  const browserProc = spawn(browserPath, [
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${tempProfile}`,
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=1280,800',
    `http://127.0.0.1:${PORT}/index.html`
  ]);

  try {
    // Wait for CDP to be responsive
    let pageWsUrl = null;
    for (let i = 0; i < 20; i++) {
      await wait(300);
      try {
        const list = await getJson(`http://127.0.0.1:${cdpPort}/json/list`);
        if (list && list.length > 0 && list[0].webSocketDebuggerUrl) {
          pageWsUrl = list[0].webSocketDebuggerUrl;
          break;
        }
      } catch (e) {}
    }

    if (!pageWsUrl) {
      throw new Error('Could not connect to browser CDP page target');
    }

    const ws = new WebSocket(pageWsUrl);

    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    let id = 1;
    function sendCommand(method, params = {}) {
      return new Promise((resolve) => {
        const msgId = id++;
        const handler = (evt) => {
          const resp = JSON.parse(evt.data);
          if (resp.id === msgId) {
            ws.removeEventListener('message', handler);
            resolve(resp.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    }

    // Dismiss loader immediately and wait for fonts
    await sendCommand('Runtime.evaluate', {
      expression: `
        (async () => {
          const loader = document.getElementById('m3-expressive-loader');
          if (loader) {
            loader.classList.add('loader-fade-out');
            loader.style.display = 'none';
          }
          try {
            await document.fonts.load('24px "Material Symbols Rounded"');
            await document.fonts.ready;
          } catch (e) {}
        })()
      `,
      awaitPromise: true
    });
    await wait(1200);

    // 1. Capture Dashboard with top bar (verify top-right corner button is removed)
    const dashScreenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const dashPath = path.join(ROOT, 'scratch', 'dashboard_topbar.png');
    fs.writeFileSync(dashPath, Buffer.from(dashScreenshot.data, 'base64'));
    console.log(`Captured dashboard screenshot at: ${dashPath}`);

    // 2. Open AI Bridge Modal and wait for animation
    await sendCommand('Runtime.evaluate', {
      expression: `document.getElementById('open-ai-bridge-btn')?.click(); true;`
    });
    await wait(600);

    // Capture AI Bridge modal (clean default state)
    const aiScreenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const aiPath = path.join(ROOT, 'scratch', 'ai_parser_modal.png');
    fs.writeFileSync(aiPath, Buffer.from(aiScreenshot.data, 'base64'));
    console.log(`Captured AI Parser modal screenshot at: ${aiPath}`);

    // 3. Populate sample text and click Parse to capture preview chips
    await sendCommand('Runtime.evaluate', {
      expression: `
        const input = document.getElementById('ai-raw-input');
        if (input) {
          input.value = "1. Complete ML lecture notes - 45 mins #academic, high\\n2. Prepare quarterly status presentation - 60m #work, critical\\n3. 30 min cardio run #personal";
          document.getElementById('ai-parse-btn')?.click();
          const zone = document.getElementById('ai-parsed-preview-zone');
          if (zone) zone.scrollIntoView({ behavior: 'instant', block: 'end' });
          const toast = document.getElementById('frost-toast');
          if (toast) toast.classList.add('hidden');
        }
        true;
      `
    });
    await wait(600);

    const aiParsedScreenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const aiParsedPath = path.join(ROOT, 'scratch', 'ai_parser_preview.png');
    fs.writeFileSync(aiParsedPath, Buffer.from(aiParsedScreenshot.data, 'base64'));
    console.log(`Captured AI Parser parsed state screenshot at: ${aiParsedPath}`);

    // 4. Test Tab 2: Drive & Files
    await sendCommand('Runtime.evaluate', {
      expression: `document.querySelector('.ai-tab-btn[data-tab="file"]')?.click(); true;`
    });
    await wait(400);

    const tab2Screenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const tab2Path = path.join(ROOT, 'scratch', 'ai_parser_tab2.png');
    fs.writeFileSync(tab2Path, Buffer.from(tab2Screenshot.data, 'base64'));
    console.log(`Captured AI Parser Tab 2 screenshot at: ${tab2Path}`);

    // 5. Test Tab 3: Directives & Specs
    await sendCommand('Runtime.evaluate', {
      expression: `document.querySelector('.ai-tab-btn[data-tab="prompts"]')?.click(); true;`
    });
    await wait(400);

    const tab3Screenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const tab3Path = path.join(ROOT, 'scratch', 'ai_parser_tab3.png');
    fs.writeFileSync(tab3Path, Buffer.from(tab3Screenshot.data, 'base64'));
    console.log(`Captured AI Parser Tab 3 screenshot at: ${tab3Path}`);

    // Close AI Bridge modal
    await sendCommand('Runtime.evaluate', {
      expression: `document.getElementById('close-ai-bridge-btn')?.click(); true;`
    });
    await wait(300);

    // 6. Switch to 4-Box Matrix view to capture quadrant quick-add buttons
    await sendCommand('Runtime.evaluate', {
      expression: `
        document.getElementById('view-matrix-btn')?.click();
        const mat = document.getElementById('tasks-matrix');
        if (mat) mat.scrollIntoView({ behavior: 'instant', block: 'start' });
        true;
      `
    });
    await wait(600);

    const matrixScreenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const matrixPath = path.join(ROOT, 'scratch', 'matrix_view_quickadd.png');
    fs.writeFileSync(matrixPath, Buffer.from(matrixScreenshot.data, 'base64'));
    console.log(`Captured 4-Box Matrix view screenshot at: ${matrixPath}`);

    // 7. Open Account Modal to capture symmetrical Data Vault grid
    await sendCommand('Runtime.evaluate', {
      expression: `document.getElementById('auth-status-btn')?.click(); true;`
    });
    await wait(600);

    const accountScreenshot = await sendCommand('Page.captureScreenshot', { format: 'png' });
    const accountPath = path.join(ROOT, 'scratch', 'account_vault_modal.png');
    fs.writeFileSync(accountPath, Buffer.from(accountScreenshot.data, 'base64'));
    console.log(`Captured Account Data Vault modal screenshot at: ${accountPath}`);

    ws.close();
  } finally {
    browserProc.kill();
    server.close();
  }
}

main().catch(err => {
  console.error('Error during screenshot capture:', err);
  process.exit(1);
});
