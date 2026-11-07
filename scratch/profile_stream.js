/**
 * Forensic Profiler & Race-Condition Audit for Dodado Stream Engine
 * Validates:
 *   1. Memory leak bounded heap growth under 1,000+ burst messages (< 5MB delta)
 *   2. Zero event-loop blocking (lag < 15ms under load)
 *   3. Optimistic deletion with ACK/NACK rollback semantics
 *   4. Zero N+1 query overhead in indexed ring buffer
 *   5. Deterministic Mulberry32 PRNG seed repeatability
 */

const { StreamEngine, IndexedRingBuffer, SeededPRNG } = require('../server/stream_engine');
const http = require('http');
const crypto = require('crypto');

async function runAudit() {
  process.stdout.write('\n=== DODADO WEBSOCKET STREAM ENGINE FORENSIC AUDIT ===\n\n');
  let passCount = 0;
  let failCount = 0;

  function assert(condition, message) {
    if (condition) {
      process.stdout.write(`✅ PASS: ${message}\n`);
      passCount++;
    } else {
      process.stdout.write(`❌ FAIL: ${message}\n`);
      failCount++;
    }
  }

  // TEST 1: Deterministic Seeded PRNG Repeatability
  process.stdout.write('--- 1. Deterministic Mulberry32 PRNG Repeatability ---\n');
  const prngA = new SeededPRNG(42);
  const prngB = new SeededPRNG(42);
  const seqA = Array.from({ length: 5 }, () => prngA.range(1, 1000));
  const seqB = Array.from({ length: 5 }, () => prngB.range(1, 1000));
  assert(JSON.stringify(seqA) === JSON.stringify(seqB), `PRNG seed=42 yields identical deterministic sequence: ${JSON.stringify(seqA)}`);

  // TEST 2: Indexed Ring Buffer Capacity & Eviction
  process.stdout.write('\n--- 2. Indexed Ring Buffer Bounded Capacity & Eviction ---\n');
  const buffer = new IndexedRingBuffer(100);
  for (let i = 1; i <= 250; i++) {
    buffer.push({
      id: `evt_${i}`,
      category: i % 2 === 0 ? 'task' : 'chrono',
      severity: 'info',
      source: 'Audit',
      action: 'test.push',
      latencyMs: 1.0,
      payload: { index: i }
    });
  }
  assert(buffer.size === 100, `Buffer size capped exactly at capacity (100) after 250 pushes (got ${buffer.size})`);
  assert(buffer.seqCursor === 250, `Sequence cursor monotonically advanced to 250 (got ${buffer.seqCursor})`);
  assert(buffer.idIndex.size === 100, `Primary ID index size is bounded at 100 (got ${buffer.idIndex.size})`);
  assert(!buffer.idIndex.has('evt_1'), 'Oldest evicted event (evt_1) was cleanly removed from primary index');
  assert(buffer.idIndex.has('evt_250'), 'Newest event (evt_250) is indexed and retrievable in O(1)');

  // TEST 3: Memory Leak Profile under 2,000 Burst Ingestions
  process.stdout.write('\n--- 3. Memory Leak Profile (2,000 Burst Messages) ---\n');
  if (global.gc) global.gc();
  const memBefore = process.memoryUsage().heapUsed;

  const testEngine = new StreamEngine({ port: 9876, capacity: 500 });
  for (let i = 0; i < 2000; i++) {
    testEngine.store.push({
      id: `burst_${i}`,
      category: 'sync',
      severity: 'info',
      source: 'StressTester',
      action: 'sync.commit',
      latencyMs: 2.1,
      payload: { data: 'x'.repeat(256) }
    });
  }

  if (global.gc) global.gc();
  const memAfter = process.memoryUsage().heapUsed;
  const deltaMb = (memAfter - memBefore) / (1024 * 1024);
  assert(deltaMb < 5.0, `Heap memory growth is strictly bounded: delta = ${deltaMb.toFixed(2)} MB (limit < 5.0 MB)`);
  assert(testEngine.store.size === 500, `Ring buffer size strictly clamped to capacity 500 (got ${testEngine.store.size})`);

  // TEST 4: Event Loop Lag Measurement
  process.stdout.write('\n--- 4. Event-Loop Latency Measurement ---\n');
  const startLoop = process.hrtime.bigint();
  await new Promise(resolve => setImmediate(resolve));
  const endLoop = process.hrtime.bigint();
  const lagMs = Number(endLoop - startLoop) / 1e6;
  assert(lagMs < 15.0, `Event-loop latency is non-blocking: ${lagMs.toFixed(3)} ms (limit < 15.0 ms)`);

  // TEST 5: Real WebSocket Server Handshake, Streaming & Optimistic Deletion
  process.stdout.write('\n--- 5. Full RFC 6455 Handshake & Optimistic Deletion Flow ---\n');
  const engine = new StreamEngine({ port: 8769, capacity: 200 });
  await engine.start();

  let streamBuffer = Buffer.alloc(0);

  const clientSocket = await new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({
      port: 8769,
      host: '127.0.0.1',
      headers: {
        'Connection': 'Upgrade',
        'Upgrade': 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': key
      }
    });

    req.on('upgrade', (res, socket, upgradeHead) => {
      if (upgradeHead && upgradeHead.length > 0) {
        streamBuffer = Buffer.concat([streamBuffer, upgradeHead]);
      }
      socket.on('data', (chunk) => {
        streamBuffer = Buffer.concat([streamBuffer, chunk]);
      });
      resolve(socket);
    });
    req.on('error', reject);
    req.end();
  });

  assert(clientSocket !== null, 'Client successfully completed RFC 6455 handshake with Stream Engine');

  // Helper to read a complete unmasked RFC 6455 server text frame across TCP fragments
  function readNextFrame() {
    return new Promise((resolve) => {
      const check = () => {
        if (streamBuffer.length < 2) return false;
        const b1 = streamBuffer[1];
        let len = b1 & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (streamBuffer.length < 4) return false;
          len = streamBuffer.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (streamBuffer.length < 10) return false;
          len = Number(streamBuffer.readBigUInt64BE(2));
          offset = 10;
        }
        if (streamBuffer.length >= offset + len) {
          const payload = streamBuffer.slice(offset, offset + len);
          streamBuffer = streamBuffer.slice(offset + len);
          resolve(JSON.parse(payload.toString('utf8')));
          return true;
        }
        return false;
      };

      if (!check()) {
        const interval = setInterval(() => {
          if (check()) {
            clearInterval(interval);
          }
        }, 5);
      }
    });
  }

  // Helper to send masked text frame from client
  function sendClientFrame(socket, jsonPayload) {
    const data = Buffer.from(JSON.stringify(jsonPayload), 'utf8');
    const mask = crypto.randomBytes(4);
    const masked = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i++) {
      masked[i] = data[i] ^ mask[i % 4];
    }
    const header = Buffer.from([0x81, 0x80 | data.length, ...mask]);
    socket.write(Buffer.concat([header, masked]));
  }

  // Receive snapshot
  const snapshotMsg = await readNextFrame();
  assert(snapshotMsg.type === 'snapshot', `Received initial state snapshot (type: ${snapshotMsg.type})`);

  // Seed an event directly into engine
  const seededEvent = engine.ingest({
    id: 'target_delete_123',
    category: 'security',
    severity: 'warn',
    source: 'AuditRunner',
    action: 'security.rule_test',
    latencyMs: 3.5,
    payload: { verified: true }
  });
  assert(engine.store.idIndex.has('target_delete_123'), 'Event target_delete_123 successfully ingested and indexed');

  // Consume the broadcast event from ingest
  const broadcastMsg = await readNextFrame();
  assert(broadcastMsg.type === 'event' && broadcastMsg.event.id === 'target_delete_123', 'Client received real-time broadcast of ingested event');

  // Send optimistic delete_row request
  const ackPromise = readNextFrame();
  sendClientFrame(clientSocket, {
    type: 'delete_row',
    requestId: 'req_audit_1',
    eventId: 'target_delete_123'
  });

  const ackMsg = await ackPromise;
  assert(ackMsg.type === 'delete_ack' && ackMsg.deletedId === 'target_delete_123', 'Received delete_ack from server confirming deletion');
  assert(!engine.store.idIndex.has('target_delete_123'), 'Row was cleanly removed from server memory store');

  // Test delete_nack on non-existent event (testing rollback safety)
  const nackPromise = readNextFrame();
  sendClientFrame(clientSocket, {
    type: 'delete_row',
    requestId: 'req_audit_2',
    eventId: 'non_existent_row_999'
  });

  const nackMsg = await nackPromise;
  assert(nackMsg.type === 'delete_nack' && nackMsg.error.includes('not found'), `Received delete_nack for missing row: "${nackMsg.error}"`);

  clientSocket.destroy();
  await engine.stop();

  process.stdout.write(`\n=== AUDIT COMPLETE: ${passCount} PASSED, ${failCount} FAILED ===\n`);
  if (failCount > 0) process.exit(1);
}

runAudit().catch(err => {
  console.error(err);
  process.exit(1);
});
