import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

const derive = promisify(scrypt);
const digest = (value) => createHash('sha256').update(value).digest('hex');
export const sessionSeconds = 7 * 86400;

export async function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  const key = await derive(password, salt, 64);
  return salt + ':' + key.toString('hex');
}

export async function checkPassword(password, stored) {
  const candidate = await passwordHash(password, stored.split(':')[0]);
  return timingSafeEqual(Buffer.from(candidate), Buffer.from(stored));
}

export function openStore(directory) {
  const db = new DatabaseSync(join(directory, 'relay.sqlite'));
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL, password TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY, code TEXT NOT NULL, bpm INTEGER NOT NULL,
      finished INTEGER NOT NULL, winner INTEGER NOT NULL REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS scores (
      match_id TEXT NOT NULL REFERENCES matches(id), user_id INTEGER NOT NULL REFERENCES users(id),
      hits INTEGER NOT NULL, PRIMARY KEY(match_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS scores_user ON scores(user_id);
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS set_results (
      match_id TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id), code TEXT NOT NULL,
      bpm INTEGER NOT NULL, finished INTEGER NOT NULL, won INTEGER NOT NULL,
      hits INTEGER NOT NULL, opponents TEXT NOT NULL, PRIMARY KEY(match_id,user_id)
    );
    CREATE VIEW IF NOT EXISTS all_results AS
      SELECT s.match_id,s.user_id,m.code,m.bpm,m.finished,m.winner=s.user_id AS won,s.hits,
      (SELECT group_concat(u.name,'・') FROM scores other JOIN users u ON u.id=other.user_id
       WHERE other.match_id=s.match_id AND other.user_id<>s.user_id) opponents
      FROM scores s JOIN matches m ON m.id=s.match_id UNION ALL SELECT * FROM set_results;
  `);
  const byEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const addUser = db.prepare(
    'INSERT INTO users(email,name,password) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING'
  );
  const lookup = db.prepare(`SELECT u.id,u.name FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token=? AND s.expires>?`);
  const totals = db.prepare(`SELECT u.id,u.name,count(*) played,sum(s.won) wins,sum(s.hits) hits
    FROM all_results s JOIN users u ON u.id=s.user_id
    GROUP BY u.id ORDER BY wins DESC, hits DESC, u.id`);
  const history = db.prepare(`SELECT code,bpm,finished,won,hits,opponents FROM all_results
    WHERE user_id=? ORDER BY finished DESC,match_id DESC LIMIT 30`);
  function tokenFrom(cookie = '') {
    return /(?:^|;\s*)relay=([a-f0-9]{64})(?:;|$)/.exec(cookie)?.[1] ?? '';
  }
  return {
    byEmail: (email) => byEmail.get(email),
    register(email, name, hash) {
      const result = addUser.run(email, name, hash);
      return result.changes ? { id: Number(result.lastInsertRowid), name } : null;
    },
    session(userId) {
      const token = randomBytes(32).toString('hex');
      db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
      db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
        digest(token),
        userId,
        Date.now() + sessionSeconds * 1000
      );
      return token;
    },
    current: (cookie) => lookup.get(digest(tokenFrom(cookie)), Date.now()),
    logout: (cookie) => db.prepare('DELETE FROM sessions WHERE token=?').run(digest(tokenFrom(cookie))),
    recordScore(room) {
      const g=room.game, winner=Math.max(...g.points), now=Date.now();
      const insert=db.prepare('INSERT OR IGNORE INTO set_results VALUES(?,?,?,?,?,?,?,?)');
      db.exec('BEGIN');
      try {
        room.members.forEach((u,i)=>{
          const opponents=g.options.seats.filter((_,s)=>s!==i).map(p=>p.name).join('・');
          insert.run(room.id,u.id,room.code,room.bpm,now,Number(g.points[i]===winner),g.totals[i],opponents);
        });
        db.exec('COMMIT');
      } catch (error) {db.exec('ROLLBACK');throw error;}
    },
    record(room) {
      db.exec('BEGIN');
      try {
        const winner = room.members[room.game.winner].id;
        const saved = db
          .prepare('INSERT OR IGNORE INTO matches VALUES(?,?,?,?,?)')
          .run(room.id, room.code, room.bpm, Date.now(), winner);
        if (saved.changes) {
          const add = db.prepare('INSERT INTO scores VALUES(?,?,?)');
          room.members.forEach((u, i) => add.run(room.id, u.id, room.game.players[i].hits));
        }
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    stats(id) {
      const board = totals.all();
      const rank = board.findIndex((u) => u.id === id);
      const me = board[rank] ?? { played: 0, wins: 0, hits: 0 };
      return { me: { ...me, rank: rank + 1 }, board: board.slice(0, 10), history: history.all(id) };
    },
    close: () => db.close()
  };
}
