import test from 'node:test';
import assert from 'node:assert/strict';
import {createScore,inputScore,resumeScore,scoreOptions,scoreView,tickScore} from '../server/score.js';

const opts={bpm:96,kind:'rounds',limit:4,ramp:true,chant:true,woo:false,eight:true,
  seats:['ソラ','スイ','ポン','モモ'].map(name=>({name,reading:'',voice:0,look:0,accent:0,cpu:0}))};
const beat=g=>60000/g.bpm;
const tap=(g,seat,key,b,lead=0)=>{
  const t=g.start+b*beat(g)-lead;
  return inputScore(g,seat,key,t,t);
};
const advanceBar=g=>assert.equal(tickScore(g,g.start+beat(g)*4),true);
function opening(options=opts){
  const g=createScore(options,0);
  advanceBar(g);assert.equal(g.phase,'call');
  return g;
}

test('online: third-player call, early 7, two-bar answer, wrong-seat penalty and base BPM restart',()=>{
  const g=opening();
  tap(g,0,2,2);tap(g,0,7,3,300);advanceBar(g);
  assert.deepEqual(g.notes,[2,4,6]);assert.equal(g.actor,2);
  for(const b of [1,2,3])tap(g,2,2,b);
  advanceBar(g);
  assert.deepEqual(g.notes,[0,2,4,6]);
  for(const b of [0,1,2,3])tap(g,2,2,b);
  advanceBar(g);
  assert.equal(g.bpm,100);assert.equal(g.phase,'call');assert.equal(g.points[2],142);
  tap(g,1,0,2);assert.equal(g.fail.voice,'@0');assert.equal(g.actor,1);
  tickScore(g,g.fail.reveal);assert.equal(g.points[1],50);
  resumeScore(g,g.start+5000);assert.equal(g.bpm,96);assert.equal(g.actor,1);assert.equal(g.phase,'intro');
});

test('online: every successful woo-one participant scores and self-calls earn no points',()=>{
  const g=opening({...opts,woo:true});
  tap(g,0,0,2);tap(g,0,0,3);advanceBar(g);
  for(const seat of [0,1,2,3])tap(g,seat,4,2);
  for(const seat of [0,1,2,3])tap(g,seat,0,3);
  assert.deepEqual(g.points,[100,105,105,105]);advanceBar(g);
  assert.equal(g.completed,1);
});

test('online: room config permits extra CPU seats only, clients never receive CPU plans',()=>{
  const mixed={...opts,seats:opts.seats.map((p,i)=>({...p,cpu:i>=2?3:0}))};
  assert.deepEqual(scoreOptions(mixed,[{},{}]),mixed);
  assert.equal(scoreOptions(opts,[{},{}]),undefined);
  assert.equal(scoreOptions(mixed,[{},{},{}]),undefined);
  assert.equal('plan' in scoreView(createScore(mixed,0)),false);
});
