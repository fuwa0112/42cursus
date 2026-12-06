// Each bar has four beats. Only the current caller or responder can change it.
export const TEMPOS = [84, 100, 116];
export const beatMs = (game) => 60000 / game.bpm;
export const hitWindow = (game) => Math.min(195, beatMs(game) * 0.28);
export const activeSeats = (game) => game.players.flatMap((p, i) => (p.alive ? [i] : []));

export function nextSeat(game, from = game.actor) {
  for (let gap = 1; gap <= game.players.length; gap++) {
    const seat = (from + gap) % game.players.length;
    if (game.players[seat].alive) return seat;
  }
}

export function newGame(names, bpm, now, first = 0) {
  return {
    players: names.map((name) => ({ name, alive: true, hits: 0, strain: [0, 0, 0, 0] })),
    bpm,
    actor: first,
    phase: 'intro',
    start: now + 800,
    seq: 0,
    target: null,
    count: 0,
    mask: 0,
    last: null,
    winner: null,
    relay: 0
  };
}

// Bit 0 represents beat 1. For a two-name response, beats 3 and 4 are required.
export function required(game, beat) {
  if (game.phase === 'call') return beat === 2 ? 'name' : beat === 3 ? 'number' : null;
  if (game.phase === 'reply' && beat >= 4 - game.count) return 'tap';
  return null;
}

function newBar(game, phase, start) {
  game.phase = phase;
  game.start = start;
  game.seq++;
  game.mask = 0;
}

export function eliminate(game, seat, reason, now) {
  if (game.phase === 'end' || !game.players[seat]?.alive) return false;
  game.players[seat].alive = false;
  game.last = { seat, reason };
  const remaining = activeSeats(game);
  if (remaining.length === 1) {
    game.winner = remaining[0];
    newBar(game, 'end', now);
  } else {
    game.actor = nextSeat(game, seat);
    game.target = null;
    game.count = 0;
    newBar(game, 'intro', now + 850);
  }
  return true;
}

// Scope each input to the visible bar; a delayed packet cannot spill into a new turn.
export function act(game, seat, action, at) {
  if (
    action.seq !== game.seq ||
    seat !== game.actor ||
    (game.phase !== 'call' && game.phase !== 'reply')
  )
    return false;
  const step = beatMs(game);
  const beat = Math.round((at - game.start) / step);
  if (beat < 0 || beat > 3) return false;
  const offset = at - (game.start + beat * step);
  if (Math.abs(offset) > hitWindow(game)) return eliminate(game, seat, 'timing', at);
  if (game.mask & (1 << beat)) return false;
  const expected = required(game, beat);
  if (expected !== action.kind) return eliminate(game, seat, expected ? 'wrong' : 'rest', at);
  if (expected === 'name') {
    if (!Number.isInteger(action.value) || action.value === seat || !game.players[action.value]?.alive)
      return false;
    game.target = action.value;
  }
  if (expected === 'number') {
    if (!Number.isInteger(action.value) || action.value < 1 || action.value > 4 || game.target === null)
      return false;
    game.count = action.value;
  }
  const player = game.players[seat];
  if (expected === 'tap') {
    const i = game.count - 1;
    player.strain[i] = 0.6 * player.strain[i] + (0.4 * Math.abs(offset)) / hitWindow(game);
  }
  player.hits++;
  game.mask |= 1 << beat;
  return true;
}

export function advance(game, now) {
  if (game.phase === 'end') return false;
  const step = beatMs(game);
  for (let beat = 0; beat < 4; beat++) {
    const missed = required(game, beat) && !(game.mask & (1 << beat));
    if (missed && now > game.start + beat * step + hitWindow(game))
      return eliminate(game, game.actor, 'late', now);
  }
  // Publish the next bar after beat 4, with time to prepare its first tap.
  if (now < game.start + 3.34 * step) return false;
  const next = game.start + 4 * step;
  if (game.phase === 'call') {
    game.actor = game.target;
    newBar(game, 'reply', next);
  } else {
    if (game.phase === 'reply') game.relay++;
    game.count = 0;
    game.target = null;
    newBar(game, 'call', next);
  }
  return true;
}

// The CPU makes the same inputs as a human. It favours counts with larger observed
// timing errors, explores alternatives and can play early, late or miss entirely.
export function botPlan(game, seat, random = Math.random) {
  if (game.actor !== seat || !['call', 'reply'].includes(game.phase)) return [];
  const target = nextSeat(game);
  const weights = game.players[target].strain.map(
    (error, i) => 0.15 * (i === 0 || i === 3) + error + random() * 0.9
  );
  const opening = game.phase === 'call' && game.relay === 0 && game.seq === 1;
  const number = opening ? 2 : 1 + weights.indexOf(Math.max(...weights));
  const plan = [];
  for (let beat = 0; beat < 4; beat++) {
    const kind = required(game, beat);
    if (!kind || game.mask & (1 << beat)) continue;
    const slip = !opening && random() < 0.025 + (game.bpm - 84) / 1000;
    const jitter = (random() + random() - 1) * hitWindow(game) * 0.85;
    const at = game.start + beat * beatMs(game) + (slip ? hitWindow(game) + 24 : jitter);
    plan.push({ at, kind, seq: game.seq, value: kind === 'name' ? target : number });
  }
  return plan;
}
