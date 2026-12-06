import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { act, advance, beatMs, botPlan, newGame } from '../shared/game.js';
import { beatSound, tone, unlock } from './sound.js';

export const offline =
  document.documentElement.hasAttribute('data-practice') || location.protocol === 'file:';
const clock = () => performance.timeOrigin + performance.now();
function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('beat-relay-' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function writeLocal(key, value) {
  try {
    localStorage.setItem('beat-relay-' + key, JSON.stringify(value));
  } catch {
    /* Private browsing. */
  }
}
export async function api(path, body) {
  const options =
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetch('/api/' + path, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '通信に失敗しました。');
  return data;
}

export function useRelay() {
  const user = ref(null),
    room = ref(null),
    local = ref(null),
    mode = ref('cpu');
  const status = ref('未接続'),
    error = ref(''),
    now = ref(clock()),
    muted = ref(readLocal('mute', false));
  const localHistory = ref(readLocal('history', [])),
    localPause = ref(null);
  const game = computed(() => room.value?.game || local.value);
  const you = computed(() =>
    room.value ? room.value.you : mode.value === 'couch' ? local.value?.actor : 0
  );
  let ws,
    retry,
    ping,
    ticker,
    offset = 0,
    samples = [],
    attempts = 0,
    stopped = false;
  let planned = -1,
    notes = [],
    lastSound = '',
    marked = false;
  const currentTime = () => clock() + (room.value ? offset : 0);
  const send = (data) => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
    else error.value = '再接続を待ってください。';
  };

  function connect() {
    if (location.pathname==='/account' || stopped || offline || !user.value) return;
    status.value = '接続中';
    const socket = new WebSocket('wss://' + location.host + '/ws');
    ws = socket;
    socket.onopen = () => {
      if (ws !== socket) return;
      attempts = 0;
      status.value = '接続済み';
      samples = [];
      const sync = () => send({ type: 'ping', sent: clock() });
      sync();
      ping = setInterval(sync, 2500);
    };
    socket.onmessage = ({ data }) => {
      if (ws !== socket) return;
      const msg = JSON.parse(data);
      if (msg.type === 'pong') {
        const end = clock(),
          rtt = end - msg.sent;
        samples = [...samples.slice(-4), { rtt, offset: msg.server - msg.sent - rtt / 2 }];
        offset = samples.reduce((a, b) => (a.rtt < b.rtt ? a : b)).offset;
      }
      if (msg.type === 'home') room.value = null;
      if (msg.type === 'room') {
        room.value = msg;
        mode.value = 'online';
        local.value = null;
      }
      if (msg.type === 'error') error.value = msg.message;
    };
    socket.onclose = ({ code }) => {
      if (ws !== socket) return;
      clearInterval(ping);
      if (code === 4001 || code === 4003) {
        status.value = '未接続';
        room.value = null;
        if (code === 4003) user.value = null;
        error.value = code === 4001 ? '同じアカウントを別のタブで開いています。' : '';
      } else if (!stopped && user.value) {
        status.value = '再接続中';
        retry = setTimeout(connect, Math.min(4000, 300 * 2 ** attempts++));
      }
    };
  }
  function disconnect() {
    clearTimeout(retry);
    clearInterval(ping);
    const previous = ws;
    ws = null;
    previous?.close();
    room.value = null;
    status.value = '未接続';
  }
  async function signedIn(person) {
    disconnect();
    user.value = person;
    error.value = '';
    connect();
  }
  async function logout() {
    await api('logout', {});
    disconnect();
    user.value = null;
  }
  function startLocal(names, bpm, kind) {
    unlock();
    mode.value = kind;
    error.value = '';
    marked = false;
    planned = -1;
    notes = [];
    lastSound = '';
    localPause.value = null;
    local.value = newGame(
      names,
      bpm,
      clock(),
      kind === 'cpu' ? 1 : Math.floor(Math.random() * names.length)
    );
    now.value = clock();
  }
  function finishLocal() {
    if (marked) return;
    marked = true;
    const g = local.value;
    const entry = {
      date: Date.now(),
      mode: mode.value,
      winner: g.players[g.winner].name,
      won: g.winner === 0,
      bpm: g.bpm,
      hits: g.players[0].hits,
      relay: g.relay
    };
    localHistory.value = [entry, ...localHistory.value].slice(0, 12);
    writeLocal('history', localHistory.value);
  }
  function action(kind, value) {
    const g = game.value;
    if (!g || g.phase === 'end' || g.actor !== you.value || localPause.value !== null) return;
    const at = currentTime(),
      msg = { type: 'act', kind, value, seq: g.seq, at };
    if (room.value) {
      if (room.value.paused !== null || at < room.value.resumeUntil || status.value !== '接続済み')
        return;
      send(msg);
    } else {
      advance(g, at);
      act(g, you.value, msg, at);
      if (g.phase === 'end') finishLocal();
    }
  }
  watch(
    () => [game.value?.seq, game.value?.mask],
    ([seq, mask], [prevSeq, prevMask]) => {
      if (muted.value || !mask || !game.value) return;
      const added = mask & ~(seq === prevSeq ? prevMask : 0);
      if (!added) return;
      const g = game.value;
      const pitch = g.phase === 'call' && added & 8 ? 370 + 85 * g.count : [400, 490, 550, 620][g.actor];
      tone(pitch, 0.075);
      tone(pitch * 1.24, 0.085, 0.07);
    }
  );
  function tick() {
    const g = game.value;
    if (!g || g.phase === 'end' || localPause.value !== null) return;
    const time = currentTime();
    now.value = time;
    if (room.value && (room.value.paused !== null || time < room.value.resumeUntil)) return;
    if (local.value) {
      if (mode.value === 'cpu' && planned !== g.seq) {
        planned = g.seq;
        notes = botPlan(g, 1);
      }
      while (notes.length && notes[0].at <= time) {
        const note = notes.shift();
        act(g, 1, note, note.at);
      }
      advance(g, time);
      if (g.phase === 'end') {
        finishLocal();
        return;
      }
    }
    const step = beatMs(g),
      next = Math.ceil((time - g.start - 45) / step);
    if (next < 0 || next > 3) return;
    const delay = g.start + next * step - time,
      id = g.seq + '/' + g.start + '/' + next;
    if (id !== lastSound && delay <= 100) {
      if (!muted.value) beatSound(next, delay / 1000);
      lastSound = id;
    }
  }
  const held = new Set();
  function hold(reason, enabled) {
    if (enabled) held.add(reason);
    else held.delete(reason);
    if (!local.value || local.value.phase === 'end') return;
    if (held.size && localPause.value === null) localPause.value = clock();
    else if (!held.size && localPause.value !== null) {
      const shift = clock() - localPause.value + 1000;
      local.value.start += shift;
      notes.forEach((n) => {
        n.at += shift;
      });
      localPause.value = null;
    }
  }
  function visibility() {
    hold('hidden', document.hidden);
  }
  function toggleSound() {
    unlock();
    muted.value = !muted.value;
    writeLocal('mute', muted.value);
    if (!muted.value) tone(660);
  }
  function leave() {
    if (room.value) send({ type: 'leave' });
    else {
      local.value = null;
      localPause.value = null;
    }
    error.value = '';
  }
  onMounted(async () => {
    ticker = setInterval(tick, 22);
    document.addEventListener('visibilitychange', visibility);
    if (offline) return;
    try {
      const data = await api('me');
      if (data.user) signedIn(data.user);
    } catch {
      error.value = 'サーバーに接続できません。CPU練習を利用できます。';
    }
  });
  onUnmounted(() => {
    stopped = true;
    disconnect();
    clearInterval(ticker);
    document.removeEventListener('visibilitychange', visibility);
  });
  return {
    user,
    room,
    local,
    game,
    mode,
    you,
    now,
    status,
    error,
    muted,
    localHistory,
    send,
    connect,
    signedIn,
    logout,
    startLocal,
    action,
    leave,
    toggleSound,
    hold
  };
}
