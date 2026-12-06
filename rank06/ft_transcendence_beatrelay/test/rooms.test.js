import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:https';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocket } from 'ws';
import { openStore } from '../server/store.js';
import { attachRooms } from '../server/rooms.js';

test('four seats, one spectator, reconnect and one committed winner over WSS', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'beat-relay-rooms-'));
  execFileSync('sh', ['scripts/certs.sh'], {
    env: { ...process.env, DATA_DIR: directory },
    stdio: 'ignore'
  });
  const pem = (file) => readFileSync(join(directory, 'tls', file));
  const db = openStore(directory);
  const server = createServer({ cert: pem('server.crt'), key: pem('server.key') });
  attachRooms(server, db);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const host = '127.0.0.1:' + server.address().port;
  const clients = [];
  async function waitUntil(condition) {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (condition()) return;
      await sleep(10);
    }
    assert.fail('Room update did not arrive');
  }
  async function connect(cookie) {
    const ws = new WebSocket('wss://' + host + '/ws', {
      ca: pem('ca.crt'),
      headers: { Origin: 'https://' + host, Cookie: cookie }
    });
    const client = { ws, send: (msg) => ws.send(JSON.stringify(msg)) };
    ws.on('message', (bytes) => {
      client.latest = JSON.parse(bytes);
    });
    clients.push(client);
    await once(ws, 'open');
    return client;
  }
  try {
    const users = ['ミミ', 'ソラ', 'モモ', 'リン', 'ラン'].map((name, i) =>
      db.register(i + '@example.test', name, 'test fixture')
    );
    const cookies = users.map((u) => 'relay=' + db.session(u.id));
    const peers = await Promise.all(cookies.map(connect));
    peers[0].send({ type: 'create', bpm: 100 });
    await waitUntil(() => peers[0].latest?.code);
    const code = peers[0].latest.code;
    for (let i = 1; i < peers.length; i++) {
      peers[i].send({ type: i === 4 ? 'watch' : 'join', code });
      await waitUntil(() => peers[i].latest?.code === code);
    }
    await waitUntil(() =>
      peers.every((p) => p.latest.people?.length === 4 && p.latest.spectators === 1)
    );
    assert.equal(peers[4].latest.you, -1);
    peers[0].send({ type: 'start' });
    await waitUntil(() => peers[4].latest.game?.phase === 'intro');
    peers[1].ws.close();
    await waitUntil(() => peers[4].latest.paused !== null);
    peers[1] = await connect(cookies[1]);
    await waitUntil(() => peers[1].latest?.you === 1 && peers[4].latest.paused === null);
    for (let i = 1; i <= 3; i++) {
      peers[i].send({ type: 'leave' });
      await waitUntil(() => peers[4].latest.game.players[i].alive === false);
    }
    assert.equal(peers[4].latest.game.winner, 0);
    assert.equal(db.stats(users[0].id).me.wins, 1);
    assert.equal(db.stats(users[4].id).me.played, 0);
  } finally {
    for (const { ws } of clients) ws.terminate();
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
