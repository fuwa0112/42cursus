import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newGame,
  beatMs,
  hitWindow,
  act,
  advance,
  required,
  eliminate,
  botPlan
} from '../shared/game.js';

function next(game) {
  advance(game, game.start + beatMs(game) * 3.35);
}
function press(game, seat, beat, kind, value) {
  return act(game, seat, { seq: game.seq, kind, value }, game.start + beat * beatMs(game));
}
for (const count of [1, 2, 3, 4])
  test('return only the last ' + count + ' beats, then become caller', () => {
    const g = newGame(['ソラ', 'ミミ'], 100, 0);
    next(g);
    assert.equal(g.phase, 'call');
    assert.ok(press(g, 0, 2, 'name', 1));
    assert.ok(press(g, 0, 3, 'number', count));
    next(g);
    assert.equal(g.actor, 1);
    assert.equal(g.phase, 'reply');
    for (let b = 0; b < 4; b++) {
      assert.equal(required(g, b), b >= 4 - count ? 'tap' : null);
      if (b >= 4 - count) assert.ok(press(g, 1, b, 'tap'));
    }
    next(g);
    assert.equal(g.phase, 'call');
    assert.equal(g.actor, 1);
    assert.equal(g.relay, 1);
    assert.equal(g.players[1].hits, count);
  });
test('unsupported self target, stale messages, non-actor and duplicate cannot add hits', () => {
  const g = newGame(['ソラ', 'ミミ'], 84, 0);
  next(g);
  assert.equal(press(g, 0, 2, 'name', 0), false);
  assert.equal(press(g, 1, 2, 'name', 0), false);
  press(g, 0, 2, 'name', 1);
  assert.equal(press(g, 0, 2, 'name', 1), false);
  assert.equal(act(g, 0, { seq: 0, kind: 'number', value: 2 }, g.start + 3 * beatMs(g)), false);
  assert.equal(g.players[0].hits, 1);
});
test('wrong beat, wrong action, timing and deadline declare the opponent winner', () => {
  for (const reason of ['rest', 'wrong', 'timing', 'late']) {
    const g = newGame(['ソラ', 'ミミ'], 116, 0);
    next(g);
    const t = g.start + 2 * beatMs(g);
    if (reason === 'rest') press(g, 0, 0, 'name', 1);
    if (reason === 'wrong') press(g, 0, 2, 'number', 3);
    if (reason === 'timing') act(g, 0, { kind: 'name', seq: g.seq, value: 1 }, t - hitWindow(g) - 3);
    if (reason === 'late') advance(g, t + hitWindow(g) + 2);
    assert.equal(g.phase, 'end');
    assert.equal(g.winner, 1);
    assert.equal(g.last.reason, reason);
  }
});
test('four players can target nonadjacent seats, then continue after elimination', () => {
  const g = newGame(['ア', 'イ', 'ウ', 'エ'], 84, 0);
  next(g);
  press(g, 0, 2, 'name', 3);
  press(g, 0, 3, 'number', 4);
  next(g);
  assert.equal(g.actor, 3);
  advance(g, g.start + hitWindow(g) + 1);
  assert.equal(g.phase, 'intro');
  assert.equal(g.actor, 0);
  assert.equal(g.players[3].alive, false);
  next(g);
  assert.equal(press(g, 0, 2, 'name', 3), false);
  eliminate(g, 1, 'leave', g.start);
  eliminate(g, 0, 'disconnect', g.start);
  assert.equal(g.winner, 2);
  assert.equal(eliminate(g, 2, 'leave', g.start), false);
});
test('CPU can complete a response and can lose on the same timing rules', () => {
  for (const slip of [false, true]) {
    const g = newGame(['ソラ', 'ミミ'], 100, 0, 1);
    next(g);
    const calls = botPlan(g, 1, () => 0.5);
    for (const n of calls) act(g, 1, n, n.at);
    next(g);
    press(g, 0, 2, 'tap');
    press(g, 0, 3, 'tap');
    next(g);
    press(g, 0, 2, 'name', 1);
    press(g, 0, 3, 'number', 3);
    next(g);
    for (const n of botPlan(g, 1, () => (slip ? 0 : 0.5))) act(g, 1, n, n.at);
    if (slip) assert.equal(g.winner, 0);
    else {
      next(g);
      assert.equal(g.actor, 1);
      assert.equal(g.phase, 'call');
    }
  }
});
