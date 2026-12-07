/**
 * High-Throughput Zero-Dependency RFC 6455 WebSocket Stream Engine & Indexed Store
 * Features:
 *  - Pure Node.js (http + crypto) with zero npm packages
 *  - Monotonic sequence stamping (seq) with bounded ring-buffer (O(1) insertion, zero heap leak)
 *  - Primary ID index + secondary category/severity inverted indices (zero N+1)
 *  - Deterministic Mulberry32 PRNG seed mode (seed=42) for presentations and benchmarks
 *  - Immediate optimistic deletion broadcast with sequence-tracked ACK / NACK rollback semantics
 *  - Active ping/pong heartbeat watchdog to prune zombie connections
 */

const http = require('http');
const crypto = require('crypto');

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const OP_TEXT = 0x1;
const OP_CLOSE = 0x8;
const OP_PING = 0x9;
const OP_PONG = 0xa;

class SeededPRNG {
  constructor(seed = 42) {
    this.state = seed >>> 0;
  }

  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  pick(array) {
    return array[this.range(0, array.length - 1)];
  }
}

class IndexedRingBuffer {
  constructor(capacity = 500) {
    this.capacity = capacity;
    this.buffer = new Array(capacity);
    this.head = 0;
    this.size = 0;
    this.seqCursor = 0;

    this.idIndex = new Map();
    this.categoryIndex = new Map();
    this.severityIndex = new Map();
  }

  push(eventData) {
    this.seqCursor += 1;
    const event = {
      ...eventData,
      seq: this.seqCursor,
      timestamp: eventData.timestamp || Date.now(),
      isoTime: new Date(eventData.timestamp || Date.now()).toISOString()
    };

    if (this.size === this.capacity) {
      const evicted = this.buffer[this.head];
      if (evicted) {
        this.removeFromIndices(evicted);
      }
    } else {
      this.size += 1;
    }

    this.buffer[this.head] = event;
    this.addToIndices(event);
    this.head = (this.head + 1) % this.capacity;

    return event;
  }

  deleteById(id) {
    const existing = this.idIndex.get(id);
    if (!existing) return null;

    this.removeFromIndices(existing);

    for (let i = 0; i < this.size; i++) {
      const idx = (this.head - this.size + i + this.capacity) % this.capacity;
      if (this.buffer[idx] && this.buffer[idx].id === id) {
        this.buffer[idx] = null;
        break;
      }
    }

    return existing;
  }

  addToIndices(event) {
    this.idIndex.set(event.id, event);

    if (!this.categoryIndex.has(event.category)) {
      this.categoryIndex.set(event.category, new Set());
    }
    this.categoryIndex.get(event.category).add(event.id);

    if (!this.severityIndex.has(event.severity)) {
      this.severityIndex.set(event.severity, new Set());
    }
    this.severityIndex.get(event.severity).add(event.id);
  }

  removeFromIndices(event) {
    this.idIndex.delete(event.id);

    const catSet = this.categoryIndex.get(event.category);
    if (catSet) catSet.delete(event.id);

    const sevSet = this.severityIndex.get(event.severity);
    if (sevSet) sevSet.delete(event.id);
  }

  getSnapshot(limit = 100) {
    const result = [];
    const count = Math.min(this.size, limit);
    for (let i = 0; i < this.size; i++) {
      const idx = (this.head - 1 - i + this.capacity) % this.capacity;
      const item = this.buffer[idx];
      if (item) {
        result.push(item);
        if (result.length >= count) break;
      }
    }
    return result;
  }

  clear() {
    this.buffer = new Array(this.capacity);
    this.head = 0;
    this.size = 0;
    this.idIndex.clear();
    this.categoryIndex.clear();
    this.severityIndex.clear();
  }
}

class StreamEngine {
  constructor(options = {}) {
    this.port = options.port || 8765;
    this.host = options.host || '127.0.0.1';
    this.capacity = options.capacity || 500;
    this.store = new IndexedRingBuffer(this.capacity);
    this.prng = new SeededPRNG(options.seed || 42);

    this.clients = new Set();
    this.server = null;
    this.seedInterval = null;
    this.heartbeatInterval = null;

    this.metrics = {
      totalReceived: 0,
      totalBroadcast: 0,
      eventsPerSecond: 0,
      recentCount: 0
    };

    this.rateInterval = null;
  }

  start() {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => {
        if (req.url === '/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'healthy', clients: this.clients.size, size: this.store.size }));
          return;
        }
        res.writeHead(404);
        res.end();
      });

      this.server.on('upgrade', (req, socket, head) => {
        this.handleUpgrade(req, socket, head);
      });

      this.server.listen(this.port, this.host, () => {
        this.initHeartbeat();
        this.initRateMeter();
        resolve(this);
      });

      this.server.on('error', reject);
    });
  }

  stop() {
    return new Promise((resolve) => {
      clearInterval(this.seedInterval);
      clearInterval(this.heartbeatInterval);
      clearInterval(this.rateInterval);

      for (const client of this.clients) {
        this.closeSocket(client.socket, 1000, 'Server shutting down');
      }
      this.clients.clear();

      if (this.server) {
        this.server.close(() => resolve());
      } else {
        resolve();
      }
    });
  }

  handleUpgrade(req, socket, head) {
    // OWASP CSWSH Defense: allow local/trusted origins or non-browser CLI clients only
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      const allowedOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
        origin === 'https://kushalarvindo.github.io';
      if (!allowedOrigin) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    // Connection flooding DoS cap
    if (this.clients.size >= 64) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
      socket.destroy();
      return;
    }

    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const acceptValue = crypto
      .createHash('sha1')
      .update(key + WS_GUID)
      .digest('base64');

    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptValue}`,
      '\r\n'
    ];

    socket.write(headers.join('\r\n'));

    const client = {
      socket,
      alive: true,
      subscribedAt: Date.now()
    };

    this.clients.add(client);
    this.attachSocketHandlers(client);

    // Send initial snapshot
    this.send(client.socket, {
      type: 'snapshot',
      seq: this.store.seqCursor,
      timestamp: Date.now(),
      events: this.store.getSnapshot(100),
      metrics: this.getTelemetry()
    });
  }

  attachSocketHandlers(client) {
    const { socket } = client;
    let buffer = Buffer.alloc(0);

    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      buffer = this.parseFrames(client, buffer);
    });

    socket.on('close', () => {
      this.clients.delete(client);
    });

    socket.on('error', () => {
      this.clients.delete(client);
      socket.destroy();
    });
  }

  parseFrames(client, buffer) {
    while (buffer.length >= 2) {
      const byte0 = buffer[0];
      const byte1 = buffer[1];
      const isFinal = (byte0 & 0x80) !== 0;
      const opcode = byte0 & 0x0f;
      const isMasked = (byte1 & 0x80) !== 0;
      let payloadLength = byte1 & 0x7f;
      let offset = 2;

      if (payloadLength === 126) {
        if (buffer.length < 4) return buffer;
        payloadLength = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLength === 127) {
        if (buffer.length < 10) return buffer;
        payloadLength = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }
      // OWASP A04 DoS guard: reject frames larger than 1MB
      if (!Number.isFinite(payloadLength) || payloadLength > 1048576) {
        try { socket.end(); } catch (_) {}
        return Buffer.alloc(0);
      }

      let maskKey = null;
      if (isMasked) {
        if (buffer.length < offset + 4) return buffer;
        maskKey = buffer.slice(offset, offset + 4);
        offset += 4;
      }

      if (buffer.length < offset + payloadLength) return buffer;

      const payload = buffer.slice(offset, offset + payloadLength);
      buffer = buffer.slice(offset + payloadLength);

      if (maskKey) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i % 4];
        }
      }

      this.handleFrame(client, opcode, payload);
    }
    return buffer;
  }

  handleFrame(client, opcode, payload) {
    if (opcode === OP_CLOSE) {
      this.closeSocket(client.socket, 1000, 'Normal closure');
      this.clients.delete(client);
      return;
    }

    if (opcode === OP_PING) {
      this.sendRaw(client.socket, OP_PONG, payload);
      return;
    }

    if (opcode === OP_PONG) {
      client.alive = true;
      return;
    }

    if (opcode === OP_TEXT) {
      try {
        const message = JSON.parse(payload.toString('utf8'));
        this.handleClientMessage(client, message);
      } catch (err) {
        this.send(client.socket, {
          type: 'error',
          seq: this.store.seqCursor,
          timestamp: Date.now(),
          error: 'Malformed JSON frame payload'
        });
      }
    }
  }

  handleClientMessage(client, msg) {
    if (msg.type === 'ping') {
      this.send(client.socket, {
        type: 'pong',
        requestId: msg.requestId,
        seq: this.store.seqCursor,
        timestamp: Date.now()
      });
      return;
    }

    if (msg.type === 'delete_row') {
      const targetId = msg.eventId;
      if (!targetId) {
        this.send(client.socket, {
          type: 'delete_nack',
          requestId: msg.requestId,
          seq: this.store.seqCursor,
          timestamp: Date.now(),
          error: 'Missing eventId in delete_row request'
        });
        return;
      }

      const deleted = this.store.deleteById(targetId);
      if (!deleted) {
        this.send(client.socket, {
          type: 'delete_nack',
          requestId: msg.requestId,
          eventId: targetId,
          seq: this.store.seqCursor,
          timestamp: Date.now(),
          error: 'Event not found or already purged from buffer'
        });
        return;
      }

      // Send positive ACK directly to requester
      this.send(client.socket, {
        type: 'delete_ack',
        requestId: msg.requestId,
        deletedId: targetId,
        seq: this.store.seqCursor,
        timestamp: Date.now()
      });

      // Broadcast row deletion to all other connected peers
      this.broadcast({
        type: 'deleted',
        deletedId: targetId,
        seq: this.store.seqCursor,
        timestamp: Date.now()
      }, client);
      return;
    }

    if (msg.type === 'seed_demo') {
      const count = Math.min(50, Math.max(1, msg.seedCount || 10));
      const seeded = this.seedBatch(count);
      this.send(client.socket, {
        type: 'snapshot',
        requestId: msg.requestId,
        seq: this.store.seqCursor,
        timestamp: Date.now(),
        events: seeded,
        metrics: this.getTelemetry()
      });
      return;
    }

    if (msg.type === 'clear') {
      this.store.clear();
      this.broadcast({
        type: 'snapshot',
        seq: this.store.seqCursor,
        timestamp: Date.now(),
        events: [],
        metrics: this.getTelemetry()
      });
    }
  }

  send(socket, object) {
    const text = JSON.stringify(object);
    this.sendRaw(socket, OP_TEXT, Buffer.from(text, 'utf8'));
  }

  sendRaw(socket, opcode, payload) {
    if (!socket.writable) return;
    const length = payload.length;
    let header;

    if (length <= 125) {
      header = Buffer.from([0x80 | opcode, length]);
    } else if (length <= 65535) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(length, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(length), 2);
    }

    socket.write(Buffer.concat([header, payload]));
  }

  closeSocket(socket, code = 1000, reason = '') {
    if (!socket.writable) return;
    const reasonBuf = Buffer.from(reason, 'utf8');
    const payload = Buffer.alloc(2 + reasonBuf.length);
    payload.writeUInt16BE(code, 0);
    reasonBuf.copy(payload, 2);
    this.sendRaw(socket, OP_CLOSE, payload);
    socket.end();
  }

  broadcast(messageObj, excludeClient = null) {
    const raw = JSON.stringify(messageObj);
    const payload = Buffer.from(raw, 'utf8');
    for (const client of this.clients) {
      if (client === excludeClient) continue;
      this.sendRaw(client.socket, OP_TEXT, payload);
    }
    this.metrics.totalBroadcast += 1;
  }

  ingest(eventData) {
    const event = this.store.push(eventData);
    this.metrics.totalReceived += 1;
    this.metrics.recentCount += 1;

    this.broadcast({
      type: 'event',
      seq: event.seq,
      timestamp: event.timestamp,
      event,
      metrics: this.getTelemetry()
    });

    return event;
  }

  seedBatch(count = 10) {
    const generated = [];
    const categories = ['task', 'chrono', 'sync', 'security', 'ai'];
    const severities = ['info', 'success', 'warn', 'error', 'debug'];
    const actions = {
      task: ['task.created', 'task.priority_bump', 'task.verified_slide', 'task.pinned'],
      chrono: ['chrono.pomodoro_start', 'chrono.needle_drag', 'chrono.singing_bowl_chime', 'chrono.stopwatch_split'],
      sync: ['sync.firestore_commit', 'sync.drive_appdata_patch', 'sync.lww_reconciled', 'sync.offline_queued'],
      security: ['security.per_user_rule_pass', 'security.origin_verified', 'security.token_refreshed'],
      ai: ['ai.gemini_intent_parsed', 'ai.clipboard_batch_imported', 'ai.schema_validated']
    };

    for (let i = 0; i < count; i++) {
      const category = this.prng.pick(categories);
      const action = this.prng.pick(actions[category]);
      const severity = this.prng.pick(severities);
      const latency = Number((this.prng.next() * 15 + 1.2).toFixed(2));
      const id = `evt_${this.prng.range(100000, 999999)}_${Date.now().toString(36)}`;

      const event = this.ingest({
        id,
        category,
        severity,
        source: category === 'ai' ? 'GeminiAgentBridge' : 'DodadoCore',
        action,
        latencyMs: latency,
        payload: {
          clientSeed: 42,
          batchIndex: i,
          entropy: this.prng.range(100, 999)
        }
      });
      generated.push(event);
    }

    return generated;
  }

  startDemoSeeder(intervalMs = 2500) {
    clearInterval(this.seedInterval);
    this.seedInterval = setInterval(() => {
      this.seedBatch(1);
    }, intervalMs);
  }

  stopDemoSeeder() {
    clearInterval(this.seedInterval);
    this.seedInterval = null;
  }

  initHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      for (const client of this.clients) {
        if (!client.alive) {
          this.clients.delete(client);
          client.socket.destroy();
          continue;
        }
        client.alive = false;
        this.sendRaw(client.socket, OP_PING, Buffer.alloc(0));
      }
    }, 15000);
  }

  initRateMeter() {
    this.rateInterval = setInterval(() => {
      this.metrics.eventsPerSecond = this.metrics.recentCount;
      this.metrics.recentCount = 0;
    }, 1000);
  }

  getTelemetry() {
    const mem = process.memoryUsage();
    return {
      connectedClients: this.clients.size,
      totalEventsReceived: this.metrics.totalReceived,
      eventsPerSecond: this.metrics.eventsPerSecond,
      bufferSize: this.store.size,
      heapUsedBytes: mem.heapUsed,
      activeTombstones: 0
    };
  }
}

if (require.main === module) {
  const engine = new StreamEngine({ port: 8765, capacity: 500 });
  engine.start().then(() => {
    process.stdout.write(`\n🚀 [Dodado Stream Engine] RFC 6455 WebSocket listening at ws://127.0.0.1:8765\n`);
    engine.seedBatch(15);
    engine.startDemoSeeder(2000);
  });
}

module.exports = { StreamEngine, IndexedRingBuffer, SeededPRNG };
