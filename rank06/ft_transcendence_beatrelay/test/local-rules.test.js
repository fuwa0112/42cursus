import test from 'node:test';
import assert from 'node:assert/strict';
import {replyCounts, goalReached, chordInput} from '../local/rules.mjs';

test('a response uses full beats, remainder first, including 4 + 4', () => {
  assert.deepEqual([1,2,3,4,5,6,7,8].map(replyCounts),
    [[1],[2],[3],[4],[1,4],[2,4],[3,4],[4,4]]);
});
test('match limits and a tied lead in four-player play', () => {
  const scores = [20,160,160,110];
  assert.equal(goalReached('gap',50,11,5,scores),false);
  assert.equal(goalReached('gap',50,11,5,[20,160,110,110]),true);
  assert.equal(goalReached('rounds',12,11,5,scores),false);
  assert.equal(goalReached('rounds',11,11,5,scores),true);
  assert.equal(goalReached('misses',5,11,5,scores),true);
  assert.equal(goalReached('misses',6,11,5,scores),false);
  assert.equal(goalReached('endless',1,999,999,scores),false);
});
test('either order forms a chord within the same keyboard zone', () => {
  const hits=[], keyboard=chordInput((...args)=>hits.push(args));
  for(let seat=0;seat<4;seat++)for(let k=0;k<4;k++)for(const order of [[4,k],[k,4]]){
    keyboard.press(seat,order[0],2);
    keyboard.press(seat,order[1],2.035);
    keyboard.release(seat,order[0]);
    keyboard.release(seat,order[1]);
    assert.deepEqual(hits.pop(),[seat,5+k,2]);
  }
  assert.equal(keyboard.waiting(),false);
});
test('solo taps, held keys, separated seats and cancellation', async () => {
  const hits=[], keyboard=chordInput((...args)=>hits.push(args),15);
  keyboard.press(0,4,1);keyboard.release(0,4);
  keyboard.press(1,4,2);keyboard.press(2,0,2.001);keyboard.release(2,0);
  keyboard.press(3,4,3);keyboard.cancel();
  keyboard.press(0,1,4);
  await new Promise(resolve=>setTimeout(resolve,35));
  assert.deepEqual(hits,[[0,4,1],[1,4,2],[2,0,2.001],[0,1,4]]);
});

import { hitPoints, cpuLevels, floorLevel } from '../local/rules.mjs';

test('self nomination has no points in the call, normal reply or advanced reply', () => {
  for(const chorus of [false,true]) for(const challenge of [false,true]){
    assert.deepEqual(hitPoints({seat:1,actor:1,caller:1,target:1,precise:true,finished:true,chorus,challenge}),{perfect:0,base:0,bonus:0});
  }
});
test('all successful chorus participants receive five, with the separate bonus for the target', () => {
  for(const seat of [0,1,2,3]){
    const args={seat,actor:2,caller:0,target:2,precise:false,finished:true,chorus:true,challenge:true};
    assert.deepEqual(hitPoints(args),{perfect:0,base:5,bonus:seat===2?15:0});
    assert.equal(hitPoints({...args,finished:false}).base,0);
    assert.equal(hitPoints({...args,caller:2}).base,seat===2?0:5);
  }
});
test('the floor progresses in four stages, and CPU errors and timing dispersion decrease with difficulty', () => {
  assert.deepEqual([0,4,10,20,32,40].map(floorLevel),[0,1,2,3,4,4]);
  for(const k of ['skip','wrong','jitter'])assert.ok(cpuLevels[1][k]>cpuLevels[2][k]&&cpuLevels[2][k]>cpuLevels[3][k]);
});

import {numberLead} from '../local/rules.mjs';
test('only the number-call allowance scales to 70% of a beat and caps at 440 ms', () => {
  assert.equal(numberLead(60/80),.44);
  assert.equal(numberLead(60/96),.4375);
  assert.ok(Math.abs(numberLead(60/144)-.2916666667)<.000001);
});
