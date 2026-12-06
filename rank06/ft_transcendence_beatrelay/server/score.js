// Room time is in milliseconds. One sequence identifies one four-beat bar.
import {randomInt} from 'node:crypto';
import {cpuLevels, goalReached, hitPoints, numberLead, replyCounts} from '../local/rules.mjs';

const margin = 135;
const beat = g => 60000/g.bpm;
const windowMs = g => Math.min(170, .27*beat(g));
const chorus = g => g.phase==='reply' && g.count===1 && g.options.woo;
const extraBar = g => g.phase==='reply' && g.count>=5 && g.part===0;
const due = (g,tick) => g.start + tick*beat(g)/2;
const keyFor = (g,tick) => g.count==='cheke' || (chorus(g) && tick===4) ? 4 : g.target;
const ended = g => goalReached(g.kind,g.limit,g.completed,g.misses,g.points);
function bar(g,phase,start,actor,part=0) {
  Object.assign(g,{seq:g.seq+1,phase,start,actor,part,hits:g.points.map(()=>0),faults:[],plan:[]});
  if(phase!=='reply') Object.assign(g,{caller:actor,target:-1,count:0});
  g.notes = phase==='intro' ? [] : phase==='call'||chorus(g) ? [4,6] :
    g.count==='cheke' ? [0,2,4,6] : [0,2,4,6].slice(-replyCounts(g.count)[part]);
  const targets=g.options.seats.map((_,i)=>i).filter(i=>i!==actor);
  const least=Math.min(...targets.map(i=>g.called[i]));
  const choices=targets.filter(i=>g.called[i]===least);
  const target=choices[randomInt(choices.length)];
  const commands=[0,1,2,3,...(g.options.chant?[4]:[]),...(g.options.eight?[5,6,7,8]:[])];
  const command=commands[randomInt(commands.length)];
  g.options.seats.forEach((p,seat)=>{
    if(!p.cpu || (!chorus(g)&&seat!==actor))return;
    const skill=cpuLevels[p.cpu];
    for(const tick of g.notes){
      if(Math.random()<skill.skip)continue;
      let key=phase==='call'?(tick===4?target:command):keyFor(g,tick);
      if(phase==='reply' && Math.random()<skill.wrong)key=(key+1)%4;
      g.plan.push({seat,key,time:due(g,tick)+(Math.random()*2-1)*skill.jitter*1000});
    }
  });
  g.plan.sort((a,b)=>a.time-b.time);
}
export function createScore(options,now,previous) {
  const n=options.seats.length, zeros=()=>Array(n).fill(0);
  const g={options,bpm:options.bpm,kind:options.kind,limit:options.limit,points:previous&&options.kind!=='gap'?[...previous.points]:zeros().fill(100),
    streak:previous?[...previous.streak]:zeros(),best:previous?[...previous.best]:zeros(),called:zeros(),totals:zeros(),
    completed:0,misses:0,combo:0,attempt:1,seq:previous?.seq??0,eventId:0};
  bar(g,'intro',now+1250,previous?.actor??0);
  return g;
}
function event(g,detail){g.event={id:++g.eventId,...detail}}
function fail(g,seat,why,voice,key,now) {
  g.lastReaction=g.lastReaction===undefined?randomInt(6):(g.lastReaction+1+randomInt(5))%6;
  g.actor=seat;g.combo=0;g.plan=[];
  g.fail={why,voice,key,reaction:g.lastReaction,reveal:now+(voice?2300:1450)};
  event(g,{type:'miss',seat,...g.fail});
}
export function inputScore(g,seat,key,t,now) {
  if(g.phase==='end'||g.fail||g.closing||!Number.isInteger(key)||key<0||key>8)return false;
  const rel=(t-g.start)/beat(g),number=g.phase==='call'&&g.target>=0;
  const early=number&&key!==4&&rel<3&&rel>=3-numberLead(beat(g)/1000)*1000/beat(g);
  const tick=early?6:2*Math.round(rel),offset=t-due(g,tick);
  const voice=g.phase==='call'&&(tick===6||number)?(key===4?'チェケ':String(key<4?key+1:key)):
    key===4?(chorus(g)?'うー':g.count==='cheke'?['よー','チェケ','ラッ','チョ'][Math.max(0,Math.min(3,tick/2))]:'チェケ'):
    key<g.points.length?'@'+key:String(key<4?key+1:key);
  const miss=why=>{
    if(chorus(g)&&tick===6){if(!g.faults.some(f=>f.seat===seat))g.faults.push({seat,why,voice,key});}
    else fail(g,seat,why,voice,key,now);
    return true;
  };
  if(!chorus(g)&&seat!==g.actor)return miss('手番外の入力');
  if(g.phase==='intro'||g.faults.some(f=>f.seat===seat))return false;
  if(key>=5&&(!g.options.eight||!number))return false;
  if(tick<0||tick>7)return false;
  if(number&&!g.count&&key!==4&&rel<3-numberLead(beat(g)/1000)*1000/beat(g))return miss('回数が少し早かった');
  if(g.phase==='call'&&tick===6&&key===4&&!g.options.chant)return miss('チェケはオフ');
  if(g.hits[seat]&(1<<tick))return g.phase==='reply'&&g.count==='cheke'?miss('★は1拍に1回'):false;
  if(!early&&Math.abs(offset)>windowMs(g))return miss(offset<0?'少し早かった':'少し遅かった');
  if(!g.notes.includes(tick))return miss('休みの拍で入力');
  if(g.phase==='call'){
    if(tick===4){if(key>=g.points.length)return miss('指名先を確認');g.target=key;g.called[key]++;}
    else {if(g.target<0)return miss('先に相手の名前');g.count=key===4?'cheke':key<4?key+1:key;}
  }else if(key!==keyFor(g,tick))return miss('返すキーが違う');
  g.hits[seat]|=1<<tick;
  const finished=g.notes.every(n=>g.hits[seat]&(1<<n)),precise=Math.abs(offset)<=Math.min(66,.8*windowMs(g));
  const award=hitPoints({seat,actor:g.actor,caller:g.caller,target:g.target,precise,finished,chorus:chorus(g),challenge:chorus(g)||(g.count>=5&&g.part===1&&g.phase==='reply')});
  g.points[seat]+=award.base+award.perfect+award.bonus;g.totals[seat]++;g.combo++;
  g.best[seat]=Math.max(g.best[seat],++g.streak[seat]);
  event(g,{type:'hit',seat,tick,voice,precise,done:finished&&g.phase==='reply'&&!extraBar(g),award});
  if(!chorus(g)&&g.kind==='gap'&&ended(g))g.closing=now+.86*beat(g);
  return true;
}
export function resumeScore(g,now) {
  if(!g.revealed)return false;
  if(ended(g))g.phase='end';
  else {g.bpm=g.options.bpm;g.attempt++;g.revealed=false;g.fail=null;bar(g,'intro',now+850,g.actor);}
  return true;
}
export function tickScore(g,now) {
  if(g.phase==='end'||g.revealed)return false;
  if(g.closing){if(now<g.closing)return false;g.phase='end';return true;}
  if(g.fail){
    if(now<g.fail.reveal)return false;
    g.completed++;g.misses++;g.points[g.actor]-=50;g.streak[g.actor]=0;g.revealed=true;return true;
  }
  if(g.plan.length&&g.plan[0].time<=now){
    const p=g.plan.shift();
    if(inputScore(g,p.seat,p.key,p.time,now))return true;
  }
  for(const tick of g.notes){
    if(now<=due(g,tick)+windowMs(g)+margin)break;
    const fault=g.faults[0];
    if(tick===6&&fault){fail(g,fault.seat,fault.why,fault.voice,fault.key,now);return true;}
    const missing=g.hits.findIndex((mask,i)=>(chorus(g)||i===g.actor)&&!(mask&(1<<tick)));
    if(missing>=0){fail(g,missing,'拍に入力がなかった','',null,now);return true;}
  }
  const lastMeasure=g.phase==='reply'&&!extraBar(g)&&goalReached(g.kind,g.limit,g.completed+1,g.misses,g.points);
  const tail=lastMeasure?Math.max(850,beat(g)):windowMs(g)+margin+5;
  if(now<due(g,6)+tail)return false;
  const next=due(g,8);
  if(g.phase==='call')bar(g,'reply',next,g.target);
  else if(extraBar(g))bar(g,'reply',next,g.actor,1);
  else {
    if(g.phase==='reply'){
      g.completed++;if(ended(g)){g.phase='end';return true;}
      g.attempt++;if(g.options.ramp)g.bpm=Math.min(144,g.bpm+4);
    }
    bar(g,'call',next,g.actor);
  }
  return true;
}
export function scoreOptions(raw,members) {
  if(!raw||![80,96,112].includes(raw.bpm)||!['rounds','misses','gap','endless'].includes(raw.kind)
    ||!Number.isInteger(raw.limit)||raw.limit<1||raw.limit>9999||!Array.isArray(raw.seats)
    ||raw.seats.length<Math.max(2,members.length)||raw.seats.length>4)return;
  const seats=[];
  for(const [i,p] of raw.seats.entries()){
    if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>16||typeof p.reading!=='string'||p.reading.length>16
      || !/^[\u3041-\u3096\u30a1-\u30faー・ 　]+$/.test((p.reading||p.name).normalize('NFKC'))
      ||![p.voice,p.look,p.accent,p.cpu].every(Number.isInteger)||p.voice<0||p.voice>3||p.look<0||p.look>10
      ||p.accent<0||p.accent>9||(i<members.length?p.cpu!==0:p.cpu<1||p.cpu>3))return;
    seats.push({name:p.name,reading:p.reading,voice:p.voice,look:p.look,accent:p.accent,cpu:p.cpu});
  }
  return {bpm:raw.bpm,kind:raw.kind,limit:raw.limit,seats,...Object.fromEntries(['chant','woo','eight','ramp'].map(k=>[k,raw[k]===true]))};
}
export function scoreView(g) {
  const {plan,faults,lastReaction,...state}=g;
  return state;
}
