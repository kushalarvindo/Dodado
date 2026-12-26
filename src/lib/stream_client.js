/**
 * Dodado Real-Time Event Stream Client with Optimistic Row Deletion & 5-State Ergonomics.
 * States:
 *   1. empty: zero rows with human copy
 *   2. skeleton: 0-CLS tabular skeletons during initial connection
 *   3. optimistic: instant spring-physics row removal with rollback queue
 *   4. degraded: offline fallback with exponential reconnect backoff and local seed player
 *   5. error: inline error banner with manual retry action
 */

class StreamClientManager {
  constructor(options = {}) {
    this.wsUrl = options.wsUrl || null;
    this.maxRows = options.maxRows || 100;
    this.container = options.container || null;
    this.onStateChange = options.onStateChange || null;
    this.onMetrics = options.onMetrics || null;

    this.socket = null;
    this.state = 'skeleton'; // 'empty' | 'skeleton' | 'streaming' | 'optimistic' | 'degraded' | 'error'
    this.events = [];
    this.tombstones = new Map(); // id -> { originalEvent, timestamp, timeout }
    this.maxSeq = 0;

    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.isLocalDemoActive = false;
    this.localDemoInterval = null;

    this.metrics = {
      connected: false,
      latencyMs: 0,
      eventsPerSec: 0,
      totalEvents: 0,
      bufferCount: 0,
      tombstoneCount: 0
    };

    this.recentEventTimestamps = [];
  }

  init() {
    this.setState('skeleton');
    this.connect();
    this.startRateWatchdog();
  }

  connect() {
    if (this.socket) {
      try { this.socket.close(); } catch (e) {}
    }

    if (!this.wsUrl) {
      this.metrics.connected = false;
      this.setState('degraded');
      this.notifyMetrics();
      return;
    }

    try {
      this.socket = new WebSocket(this.wsUrl);
    } catch (err) {
      this.handleConnectionFailure('WebSocket instantiation failed');
      return;
    }

    this.socket.onopen = () => {
      this.reconnectAttempts = 0;
      this.metrics.connected = true;
      this.stopLocalDemo();
      this.setState(this.events.length > 0 ? 'streaming' : 'empty');
      this.notifyMetrics();
    };

    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        this.handleServerMessage(message);
      } catch (e) {
        console.warn('[StreamClient] Malformed packet received:', e);
      }
    };

    this.socket.onclose = () => {
      this.metrics.connected = false;
      this.handleConnectionFailure('Connection dropped');
    };

    this.socket.onerror = () => {
      this.metrics.connected = false;
      this.handleConnectionFailure('Socket error');
    };
  }

  handleConnectionFailure(reason) {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);

    this.metrics.connected = false;
    this.setState('degraded');
    this.notifyMetrics();

    // Cap backoff reconnects to 3 attempts when server is offline to keep console clean
    if (this.reconnectAttempts >= 3) {
      return;
    }

    // Exponential backoff capped at 12s
    const delay = Math.min(1000 * Math.pow(1.6, this.reconnectAttempts), 12000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  retryConnection() {
    this.reconnectAttempts = 0;
    this.connect();
  }

  handleServerMessage(msg) {
    if (msg.seq) {
      this.maxSeq = Math.max(this.maxSeq, msg.seq);
    }

    if (msg.type === 'snapshot') {
      const incoming = msg.events || [];
      // Filter out client-side tombstones
      this.events = incoming.filter(e => !this.tombstones.has(e.id)).slice(0, this.maxRows);
      this.metrics.totalEvents = this.events.length;
      this.metrics.bufferCount = this.events.length;
      this.setState(this.events.length === 0 ? 'empty' : 'streaming');
      this.render();
      return;
    }

    if (msg.type === 'event') {
      const event = msg.event;
      if (!event || this.tombstones.has(event.id)) return;

      this.events.unshift(event);
      if (this.events.length > this.maxRows) {
        this.events.pop();
      }

      this.metrics.totalEvents++;
      this.metrics.bufferCount = this.events.length;
      this.metrics.latencyMs = event.latencyMs || 0;
      this.recentEventTimestamps.push(Date.now());

      if (this.state === 'empty') this.setState('streaming');
      this.render();
      return;
    }

    if (msg.type === 'deleted') {
      const id = msg.deletedId;
      this.events = this.events.filter(e => e.id !== id);
      this.tombstones.delete(id);
      this.metrics.bufferCount = this.events.length;
      if (this.events.length === 0) this.setState('empty');
      this.render();
      return;
    }

    if (msg.type === 'delete_ack') {
      // Server certified row removal
      this.tombstones.delete(msg.deletedId);
      this.metrics.tombstoneCount = this.tombstones.size;
      return;
    }

    if (msg.type === 'delete_nack') {
      // Rollback optimistic deletion
      this.rollbackDeletion(msg.eventId, msg.error || 'Server rejected deletion');
    }
  }

  deleteRowOptimistic(eventId) {
    const idx = this.events.findIndex(e => e.id === eventId);
    if (idx === -1) return;

    const originalEvent = this.events[idx];

    // 1. Optimistic removal from array
    this.events.splice(idx, 1);
    this.metrics.bufferCount = this.events.length;

    // 2. Register tombstone with 8s rollback safety window
    const timeout = setTimeout(() => {
      if (this.tombstones.has(eventId)) {
        this.tombstones.delete(eventId);
        this.metrics.tombstoneCount = this.tombstones.size;
      }
    }, 8000);

    this.tombstones.set(eventId, {
      originalEvent,
      timestamp: Date.now(),
      timeout
    });
    this.metrics.tombstoneCount = this.tombstones.size;

    // 3. Update view immediately with optimistic transition
    if (this.events.length === 0) {
      this.setState('empty');
    }
    this.render();

    // 4. Dispatch WebSocket command if connected
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        type: 'delete_row',
        requestId: `req_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        eventId
      }));
    } else {
      // In offline/degraded mode, local deletion is accepted deterministically
      setTimeout(() => {
        this.tombstones.delete(eventId);
        this.metrics.tombstoneCount = this.tombstones.size;
      }, 500);
    }
  }

  rollbackDeletion(eventId, reason) {
    const tombstone = this.tombstones.get(eventId);
    if (!tombstone) return;

    clearTimeout(tombstone.timeout);
    this.tombstones.delete(eventId);
    this.metrics.tombstoneCount = this.tombstones.size;

    // Reinsert event at top
    this.events.unshift(tombstone.originalEvent);
    this.metrics.bufferCount = this.events.length;
    this.setState('streaming');
    this.render();

    if (window.frostApp?.showToast) {
      window.frostApp.showToast(`Rollback: ${reason}`, 'warning');
    }
  }

  startLocalDemo() {
    this.isLocalDemoActive = true;
    let seq = this.maxSeq;

    const actions = [
      { cat: 'task', act: 'task.created', sev: 'info' },
      { cat: 'chrono', act: 'chrono.pomodoro_tick', sev: 'success' },
      { cat: 'sync', act: 'sync.firestore_commit', sev: 'info' },
      { cat: 'security', act: 'security.rule_eval_pass', sev: 'info' },
      { cat: 'ai', act: 'ai.gemini_intent_parsed', sev: 'warn' }
    ];

    clearInterval(this.localDemoInterval);
    this.localDemoInterval = setInterval(() => {
      seq++;
      const pick = actions[Math.floor(Math.random() * actions.length)];
      const id = `local_evt_${seq}_${Date.now().toString(36)}`;
      const event = {
        id,
        seq,
        timestamp: Date.now(),
        isoTime: new Date().toISOString(),
        category: pick.cat,
        severity: pick.sev,
        source: 'LocalSeedEngine',
        action: pick.act,
        latencyMs: Number((Math.random() * 8 + 1.2).toFixed(2)),
        payload: { seed: 42, demo: true }
      };

      this.handleServerMessage({
        type: 'event',
        seq,
        event
      });
    }, 1200);
  }

  stopLocalDemo() {
    this.isLocalDemoActive = false;
    clearInterval(this.localDemoInterval);
  }

  seedDemoBurst(count = 10) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        type: 'seed_demo',
        requestId: `seed_${Date.now()}`,
        seedCount: count
      }));
    } else {
      for (let i = 0; i < count; i++) {
        const seq = ++this.maxSeq;
        this.events.unshift({
          id: `seed_${seq}_${Math.random().toString(36).substr(2, 6)}`,
          seq,
          timestamp: Date.now() - (count - i) * 100,
          isoTime: new Date().toISOString(),
          category: 'task',
          severity: 'info',
          source: 'LocalSeeder',
          action: 'task.batch_seed',
          latencyMs: 2.4,
          payload: { batchIndex: i }
        });
      }
      if (this.events.length > this.maxRows) {
        this.events.length = this.maxRows;
      }
      this.metrics.totalEvents += count;
      this.metrics.bufferCount = this.events.length;
      this.metrics.latencyMs = 2.4;
      this.setState(this.socket?.readyState === WebSocket.OPEN ? 'streaming' : 'degraded');
      this.notifyMetrics();
      this.render();
    }
  }

  clearAll() {
    this.events = [];
    this.tombstones.clear();
    this.metrics.bufferCount = 0;
    this.setState('empty');
    this.render();

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type: 'clear' }));
    }
  }

  startRateWatchdog() {
    setInterval(() => {
      const now = Date.now();
      this.recentEventTimestamps = this.recentEventTimestamps.filter(t => now - t <= 1000);
      this.metrics.eventsPerSec = this.recentEventTimestamps.length;
      this.notifyMetrics();
    }, 1000);
  }

  setState(newState) {
    this.state = newState;
    if (this.onStateChange) this.onStateChange(newState);
  }

  notifyMetrics() {
    if (this.onMetrics) this.onMetrics(this.metrics);
  }

  render() {
    if (!this.container) return;

    if (this.state === 'skeleton') {
      this.container.innerHTML = this.renderSkeletonHtml();
      return;
    }

    if (this.state === 'empty' || (this.state === 'degraded' && this.events.length === 0)) {
      this.container.innerHTML = `
        <div class="stream-empty-state">
          <div class="empty-icon-wrap">
            <span class="material-symbols-rounded">sync_alt</span>
          </div>
          <h4>No events yet</h4>
          <p>Add a few sample events to see how the log looks.</p>
          <div class="empty-actions">
            <button type="button" class="m3-filled-button stream-seed-btn" data-action="seed-burst">
              <span class="material-symbols-rounded">bolt</span>
              <span>Add 10 sample events</span>
            </button>
          </div>
        </div>
      `;
      this.bindActions();
      return;
    }

    const allowedSeverities = ['info', 'success', 'warn', 'error'];
    const rowsHtml = this.events.map(e => {
      const safeSev = allowedSeverities.includes(e.severity) ? e.severity : 'info';
      const safeId = this.escapeHTML(String(e.id ?? ''));
      const safeSeq = this.escapeHTML(String(e.seq ?? ''));
      return `
      <tr class="stream-row sev-${this.escapeHTML(safeSev)}" data-id="${safeId}">
        <td class="col-seq font-tabular">#${safeSeq}</td>
        <td class="col-time font-tabular">${this.formatTimestamp(e.timestamp)}</td>
        <td class="col-cat">
          <span class="stream-chip cat-${this.escapeHTML(String(e.category || ""))}">${this.escapeHTML(String(e.category || ""))}</span>
        </td>
        <td class="col-action">
          <span class="action-code">${this.escapeHTML(e.action)}</span>
        </td>
        <td class="col-source">${this.escapeHTML(e.source)}</td>
        <td class="col-latency font-tabular">${Number(e.latencyMs ?? 0).toFixed(1)}ms</td>
        <td class="col-ops">
          <button type="button" class="stream-row-del-btn" data-delete-id="${safeId}" title="Delete row (Optimistic)" aria-label="Delete telemetry event #${safeSeq}">
            <span class="material-symbols-rounded">delete</span>
          </button>
        </td>
      </tr>
    `;
    }).join('');

    this.container.innerHTML = `
      <div class="stream-table-wrapper">
        <table class="stream-table">
          <thead>
            <tr>
              <th class="col-seq">Seq</th>
              <th class="col-time">Time</th>
              <th class="col-cat">Category</th>
              <th class="col-action">Action</th>
              <th class="col-source">Source</th>
              <th class="col-latency">Latency</th>
              <th class="col-ops">Action</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;

    this.bindActions();
  }

  renderSkeletonHtml() {
    const skeletonRows = Array.from({ length: 6 }).map((_, i) => `
      <tr class="stream-row-skeleton">
        <td class="col-seq"><div class="skeleton-shimmer sk-seq"></div></td>
        <td class="col-time"><div class="skeleton-shimmer sk-time"></div></td>
        <td class="col-cat"><div class="skeleton-shimmer sk-cat"></div></td>
        <td class="col-action"><div class="skeleton-shimmer sk-act"></div></td>
        <td class="col-source"><div class="skeleton-shimmer sk-src"></div></td>
        <td class="col-latency"><div class="skeleton-shimmer sk-lat"></div></td>
        <td class="col-ops"><div class="skeleton-shimmer sk-op"></div></td>
      </tr>
    `).join('');

    return `
      <div class="stream-table-wrapper">
        <table class="stream-table skeleton-table">
          <thead>
            <tr>
              <th class="col-seq">Seq</th>
              <th class="col-time">Time</th>
              <th class="col-cat">Category</th>
              <th class="col-action">Action</th>
              <th class="col-source">Source</th>
              <th class="col-latency">Latency</th>
              <th class="col-ops">Action</th>
            </tr>
          </thead>
          <tbody>
            ${skeletonRows}
          </tbody>
        </table>
      </div>
    `;
  }

  bindActions() {
    if (!this.container) return;

    this.container.querySelectorAll('[data-delete-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-delete-id');
        const row = btn.closest('tr');
        if (row) {
          row.classList.add('row-optimistic-exit');
          setTimeout(() => this.deleteRowOptimistic(id), 220);
        } else {
          this.deleteRowOptimistic(id);
        }
      });
    });

    this.container.querySelector('[data-action="seed-burst"]')?.addEventListener('click', () => {
      this.seedDemoBurst(10);
    });
  }

  formatTimestamp(epochMs) {
    const d = new Date(epochMs);
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    const s = String(d.getSeconds()).padStart(2, '0');
    const ms = String(d.getMilliseconds()).padStart(3, '0');
    return `${h}:${m}:${s}.${ms}`;
  }

  escapeHTML(str) {
    if (!str) return '';
    return String(str).replace(/[&<>'"]/g, t => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[t]));
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { StreamClientManager };
}
if (typeof window !== 'undefined') {
  window.StreamClientManager = StreamClientManager;
}
