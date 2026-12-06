import { randomInt, randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { act, advance, beatMs, eliminate, newGame, TEMPOS } from '../shared/game.js';
import { roomOK } from '../shared/validation.js';

import {createScore,inputScore,resumeScore,scoreOptions,scoreView,tickScore} from './score.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const grace = 25000;
const networkAllowance = 120;
const send = (ws, data) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
};

export function attachRooms(server, store) {
  const rooms = new Map(),
    clients = new Map(),
    seats = new Map(),
    absent = new Map();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048 });

  function broadcast(room) {
    const people = room.members.map((u) => ({
      name: u.name,
      online: clients.has(u.id) && seats.get(u.id)?.room === room
    }));
    const spectators = [...room.subscribers].filter(
      (id) => seats.get(id)?.watching && clients.has(id)
    ).length;
    for (const uid of room.subscribers) {
      const info = seats.get(uid);
      const you = info.watching ? -1 : room.members.findIndex((u) => u.id === uid);
      send(clients.get(uid), {
        type: 'room',
        you,
        code: room.code,
        bpm: room.bpm,
        people,
        spectators,
        game: room.scoreMode && room.game ? scoreView(room.game) : room.game,
        scoreMode: room.scoreMode, setId: room.id,
        paused: room.paused,
        resumeUntil: room.resumeUntil
      });
    }
  }

  function updateRoom(room, now) {
    if (!room.subscribers.size) {
      rooms.delete(room.code);
      return;
    }
    const g = room.game;
    if (room.scoreMode) {
      if (g && g.phase !== 'end') {
        const missing = room.members.some(u => absent.has(u.id));
        if (missing && room.paused === null) room.paused = now;
        if (!missing && room.paused !== null) {
          const shift = now - room.paused + 900;
          g.start += shift;
          if (g.fail) g.fail.reveal += shift;
          if (g.closing) g.closing += shift;
          for (const item of g.plan) item.time += shift;
          room.paused = null;
          room.resumeUntil = now + 900;
        }
      } else if (g && !room.finished) {
        store.recordScore(room);
        room.finished = now;
      }
      broadcast(room);
      return;
    }
    if (g?.phase === 'end') {
      room.paused = null;
      room.resumeUntil = 0;
      if (!room.finished) {
        store.record(room);
        room.finished = now;
      }
    } else if (g) {
      const missing = room.members.some((u, i) => g.players[i].alive && absent.has(u.id));
      if (missing && room.paused === null) room.paused = now;
      if (!missing && room.paused !== null) {
        const lead = 3 * beatMs(g);
        g.start += now - room.paused + lead;
        room.resumeUntil = now + lead;
        room.paused = null;
      }
    }
    broadcast(room);
  }

  function takeSeat(uid, room, watching) {
    seats.set(uid, { room, watching });
    room.subscribers.add(uid);
    updateRoom(room, Date.now());
  }

  function leave(uid, reason = 'leave') {
    const info = seats.get(uid);
    if (!info) return;
    const { room, watching } = info;
    seats.delete(uid);
    absent.delete(uid);
    room.subscribers.delete(uid);
    if (!watching) {
      const i = room.members.findIndex((u) => u.id === uid);
      if (room.scoreMode && room.game) {
        room.game = null; room.finished = 0; room.paused = null; room.resumeUntil = 0;
      }
      if (!room.game) room.members.splice(i, 1);
      else if (eliminate(room.game, i, reason, Date.now())) {
        room.paused = null;
        room.resumeUntil = 0;
      }
    }
    send(clients.get(uid), { type: 'home' });
    // A waiting room without any players has no host.
    if (!room.game && !room.members.length) {
      for (const spectator of room.subscribers) {
        seats.delete(spectator);
        absent.delete(spectator);
        send(clients.get(spectator), { type: 'home' });
      }
      room.subscribers.clear();
    }
    updateRoom(room, Date.now());
  }

  function command(user, ws, msg, now) {
    const info = seats.get(user.id),
      room = info?.room;
    const fail = (message) => send(ws, { type: 'error', message });
    if (msg.type === 'ping' && Number.isFinite(msg.sent))
      return send(ws, { type: 'pong', sent: msg.sent, server: now });
    if (msg.type === 'leave') return leave(user.id);
    if (msg.type === 'create' && !room) {
      if (!(msg.scoreMode ? [80,96,112] : TEMPOS).includes(msg.bpm)) return fail('テンポを選び直してください。');
      let code;
      do {
        code = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('');
      } while (rooms.has(code));
      const created = {
        id: randomUUID(),
        code,
        bpm: msg.bpm, scoreMode: msg.scoreMode === true,
        members: [user],
        subscribers: new Set(),
        game: null,
        paused: null,
        resumeUntil: 0,
        finished: 0
      };
      rooms.set(code, created);
      return takeSeat(user.id, created, false);
    }
    if ((msg.type === 'join' || msg.type === 'watch') && !room) {
      const found = roomOK(msg.code) && rooms.get(msg.code);
      if (!found || Boolean(found.scoreMode) !== Boolean(msg.scoreMode)) return fail('そのルームが見つかりません。コードを確認してください。');
      if (msg.type === 'join') {
        if (found.game || found.members.length >= 4)
          return fail('対戦中または満室です。観戦で参加できます。');
        let name = user.name;
        for (let suffix = 2; found.members.some((u) => u.name === name); suffix++)
          name = Array.from(user.name).slice(0, 7).join('') + suffix;
        found.members.push({ ...user, name });
      }
      return takeSeat(user.id, found, msg.type === 'watch');
    }
    if (!room || info.watching) return;
    const seat = room.members.findIndex((u) => u.id === user.id);
    if (room.scoreMode) {
      const g = room.game;
      if (msg.type === 'start' && seat === 0 && (!g || g.phase === 'end')) {
        if (room.members.some(u => absent.has(u.id))) return fail('参加者の再接続を待っています。');
        const opts = g ? g.options : scoreOptions(msg.options,room.members);
        if (!opts) return fail('人数、CPU席、名前のかな読みと終了条件を確認してください。');
        room.id = randomUUID(); room.bpm = opts.bpm; room.finished = 0;
        room.game = createScore(opts,now,g);
        const oldVenue = g?.venue;
        const choices = Array.from({length:4},(_,i)=>i).filter(i=>i!==oldVenue);
        room.game.venue = choices[randomInt(choices.length)]; room.game.seed = randomInt(0x100000000);
        return updateRoom(room,now);
      }
      if (!g || msg.setId !== room.id || room.paused !== null || now < room.resumeUntil) return;
      if (msg.type === 'settings' && seat===0 && g.phase==='end') {
        room.game=null;room.finished=0;return updateRoom(room,now);
      }
      if (g.phase==='end' || msg.seq!==g.seq) return;
      if (msg.type==='resume' && resumeScore(g,now)) return updateRoom(room,now);
      if (msg.type==='finish' && seat===0 && (!g.fail || g.revealed)) {
        g.phase='end';return updateRoom(room,now);
      }
      if (msg.type==='key' && Number.isFinite(msg.at)) {
        const at=Math.min(now,Math.max(now-networkAllowance,msg.at));
        if (inputScore(g,seat,msg.key,at,now)) updateRoom(room,now);
      }
      return;
    }
    if (msg.type === 'start' && !room.game && seat === 0) {
      if (room.members.length < 2 || room.members.some((u) => absent.has(u.id)))
        return fail('接続中のプレイヤーが2人以上必要です。');
      room.game = newGame(
        room.members.map((u) => u.name),
        room.bpm,
        now,
        randomInt(room.members.length)
      );
      return updateRoom(room, now);
    }
    if (msg.type !== 'act' || !room.game || room.paused !== null || now < room.resumeUntil) return;
    if (
      !['name', 'number', 'tap'].includes(msg.kind) ||
      !Number.isSafeInteger(msg.seq) ||
      !Number.isFinite(msg.at)
    )
      return;
    const at = Math.min(now, Math.max(now - networkAllowance, msg.at));
    const advanced = advance(room.game, now - networkAllowance);
    const changed = act(room.game, seat, msg, at);
    if (advanced || changed) updateRoom(room, now);
  }

  server.on('upgrade', (req, socket, head) => {
    const user = store.current(req.headers.cookie);
    if (req.url !== '/ws' || req.headers.origin !== 'https://' + req.headers.host || !user) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(req, socket, head, (ws) => {
      const old = clients.get(user.id);
      clients.set(user.id, ws);
      old?.close(4001, 'another tab');
      absent.delete(user.id);
      const info = seats.get(user.id);
      if (info) updateRoom(info.room, Date.now());
      else send(ws, { type: 'home' });
      ws.alive = true;
      ws.on('pong', () => {
        ws.alive = true;
      });
      let interval = 0,
        messages = 0;
      ws.on('error', () => ws.terminate());
      ws.on('message', (raw) => {
        if (clients.get(user.id) !== ws) return;
        const now = Date.now();
        if (now - interval >= 1000) {
          interval = now;
          messages = 0;
        }
        if (++messages > 50) return;
        let msg;
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }
        if (msg && typeof msg === 'object') command(user, ws, msg, now);
      });
      ws.on('close', () => {
        if (clients.get(user.id) !== ws) return;
        clients.delete(user.id);
        const current = seats.get(user.id);
        if (current) {
          absent.set(user.id, Date.now());
          updateRoom(current.room, Date.now());
        }
      });
      ws.cookie = req.headers.cookie;
    });
  });

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [uid, since] of absent) {
      if (now - since < grace) continue;
      const room = seats.get(uid)?.room;
      if (!room?.scoreMode && room?.game && room.paused !== null) {
        const living = room.members.filter((_, i) => room.game.players[i].alive);
        if (living.every((u) => absent.has(u.id))) {
          if (living.every((u) => now - absent.get(u.id) >= grace)) {
            for (const id of room.subscribers) {
              seats.delete(id);
              absent.delete(id);
              send(clients.get(id), { type: 'home' });
              send(clients.get(id), {
                type: 'error',
                message: '参加者全員が切断したため、対戦は終了しました。'
              });
            }
            rooms.delete(room.code);
          }
          continue;
        }
      }
      leave(uid, 'disconnect');
    }
    for (const room of rooms.values()) {
      if (room.finished && now - room.finished > 600000) {
        for (const uid of [...room.subscribers]) leave(uid);
      } else if (
        room.game &&
        room.paused === null &&
        now >= room.resumeUntil &&
        (room.scoreMode ? tickScore(room.game,now) : advance(room.game, now - networkAllowance))
      )
        updateRoom(room, now);
    }
  }, 25);
  const heartbeat = setInterval(() => {
    for (const ws of clients.values()) {
      if (!store.current(ws.cookie)) {
        ws.close(4003, 'session expired');
        continue;
      }
      if (!ws.alive) {
        ws.terminate();
        continue;
      }
      ws.alive = false;
      ws.ping();
    }
  }, 10000);
  server.on('close', () => {
    clearInterval(timer);
    clearInterval(heartbeat);
    sockets.close();
  });
  return {
    revoke(uid) {
      leave(uid);
      clients.get(uid)?.close(4003, 'signed out');
    }
  };
}
