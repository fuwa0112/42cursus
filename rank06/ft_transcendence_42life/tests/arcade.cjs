// Seeded browser-independent checks for the timing, rarity and stage reveals.
const assert = require('node:assert/strict');
const flow = require('../app/static/ace/flow');
const reels = require('../app/static/ace/reels');
const stage = require('../app/static/ace/scenes');

const gains = {code:20, review:2, social:0, debug:0};
for (const compact of [false,true]) {
  const stops = reels.stopOrder(gains,compact);
  assert.deepEqual(stops.map(s => s.gain),[0,0,2,20]);
  assert.equal(new Set(stops.map(s => s.at)).size,4);
  assert.ok(stops[0].at <= 200);
  assert.ok(stops[3].at - stops[2].at > stops[1].at - stops[0].at);
}
assert.equal(new Set([0,1,2,5,8,12,16,20,30,40].map(reels.gainTier)).size,10);
assert.equal(reels.highlight(3,false,'E','E'),'');
assert.equal(reels.highlight(2,false,'A','S'),'Sランク到達');
assert.ok(reels.highlight(42,false,'D','C'));

const admissions = new Set(), observed = new Set(), campusStories = new Set();
let invitations=0, campuses=0, peach=0, archive=0;
const solved=[];
for (let seed=1;seed<=512;seed++) {
  const auto=flow.create(seed), run=flow.create(seed,'42 Tokyo');
  assert.deepEqual(run.s.stats,auto.s.stats);
  assert.equal(run.s.seed,auto.s.seed);
  const counts={campus:0,rush:0,bsq:0};
  const coreEvents=new Set();
  while (run.s.phase!=='end') {
    const d=flow.decision(run);
    if (d && run.s.phase==='piscine') {
      counts[d.type]++;
      if (d.type==='campus') campusStories.add(d.index);
    }
    flow.press(run,d ? d.options[0][0] : null);
    const l=run.last, frames=stage.frames(run.s,l);
    if (l.event && ['HACKATHON','PEER MENTOR','DEBUG MIRACLE','TECH TALK','CAMPUS MEETUP','BUG BASH'].includes(l.event.title)) {
      assert.ok(!coreEvents.has(l.event.title));
      coreEvents.add(l.event.title);
    }
    for (const frame of frames) observed.add(frame.view);
    if (l.exam && !l.exam.final && l.exam.day===8) {
      assert.equal(frames[0].html.includes('桃太郎'),run.s.season.momotaro);
      peach+=Number(run.s.season.momotaro);
      assert.ok(frames.some(f=>f.html.includes('aria-label="'+l.exam.score+'点"')));
    }
    if (l.exam?.final) {
      assert.deepEqual(frames.slice(-2).map(f=>f.view),['envelope','letter']);
      const hasArchive=frames.some(f=>f.view==='archive');
      assert.equal(hasArchive,run.s.season.archive);
      archive+=Number(hasArchive);
      assert.doesNotMatch(frames.at(-2).html,/合格|不合格/);
      assert.match(frames.at(-1).html,run.s.piscineResult.pass ? />合格</ : />不合格</);
      admissions.add(run.s.piscineResult.pass);
      solved.push(Math.floor(run.s.projects.c));
    }
  }
  assert.ok(counts.campus<=1 && counts.rush<=1);
  assert.equal(counts.bsq,1);
  campuses+=counts.campus;
  invitations+=counts.rush;
}
for(const total of [invitations,campuses,peach,archive]) assert.ok(total>0 && total<512);
assert.equal(campusStories.size,5);
assert.equal(admissions.size,2);
assert.ok(['exam','review','horizon','overdrive','awakening'].every(view=>observed.has(view)));
assert.ok(solved.sort((a,b)=>a-b)[256]<=9);
assert.ok(solved.filter(n=>n===14).length<15);
assert.ok(stage.examFrames({day:8,final:false,score:37},'42 Paris').every(f=>!f.html.includes('桃太郎')));
assert.ok(stage.examFrames({day:28,final:true,score:100},'42 Tokyo').at(-1).html.includes('満点'));
const legacy=flow.create(42,'42 Tokyo',1), legacyChoices=[];
while (!legacy.s.piscineResult) {
  const d=flow.decision(legacy);
  if (d) legacyChoices.push(d.type);
  flow.press(legacy,d ? d.options[0][0] : null);
}
assert.deepEqual(legacyChoices.sort(),['bsq','campus','campus','rush','rush','rush']);
