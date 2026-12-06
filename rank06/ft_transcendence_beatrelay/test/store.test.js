import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openStore, checkPassword, passwordHash } from '../server/store.js';
test('auth, idempotent results, restart and logout', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'beat-relay-test-'));
  let db = openStore(directory);
  try {
    const hash = await passwordHash('beat-relay-password');
    assert.ok(await checkPassword('beat-relay-password', hash));
    assert.equal(await checkPassword('incorrect-password', hash), false);
    const a = db.register('a@example.test', 'ソラ', hash),
      b = db.register('b@example.test', 'ミミ', hash);
    assert.equal(db.register('a@example.test', 'ソラ', hash), null);
    const cookie = 'relay=' + db.session(a.id);
    assert.equal(db.current(cookie).name, 'ソラ');
    const room = {
      id: 'one',
      code: 'ABCDE',
      bpm: 84,
      members: [a, b],
      game: { winner: 1, players: [{ hits: 3 }, { hits: 5 }] }
    };
    db.record(room);
    db.record(room);
    db.close();
    db = openStore(directory);
    assert.equal(db.stats(a.id).me.played, 1);
    assert.equal(db.stats(b.id).me.wins, 1);
    assert.equal(db.stats(a.id).history[0].opponents, 'ミミ');
    assert.equal(db.stats(b.id).me.rank, 1);
    db.logout(cookie);
    assert.equal(db.current(cookie), undefined);
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
