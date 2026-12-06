const $=id=>document.getElementById(id);
let online=null;
const namesPool=['ソラ','ミミ','ポン','スイ','モモ','ルナ'];
const names=namesPool.slice(0,4),profiles=[0,1,2,3],readings=['','','',''],looks=[0,1,2,3],accents=[0,0,0,0];
const keys=[['Q','W','E','R','T'],['U','I','O','P','Y'],['Z','X','C','V','B'],['M',',','.','/','N']];
const codes=keys.map(row=>row.map(k=>({',':'Comma','.':'Period','/':'Slash'}[k]||'Key'+k)));
const cha=['よー','チェケ','ラッ','チョ'];
const controllers=[0,2,2,2];
const cpu=s=>controllers[s]>0;
let seats=2,bpm=96,baseBpm=96,level='idle',g=null,paused=false,modalPaused=false,loading=false,beatSeen=-2,viewDirty=true;
let points=[100,100,100,100],streak=[0,0,0,0],best=[0,0,0,0],carry=0;
let lastFloorFrame=-Infinity;
let phrase='',phraseSeat=-1,phraseUntil=0,judUntil=0,burst=[],lastFrame=0,judMemo='';
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const total=()=>seats,step=()=>60/bpm;
const at=n=>g.anchor&&n<g.anchor.beat?g.anchor.time+(n-g.anchor.beat)*g.anchor.step:g.origin+n*step(),win=()=>Math.min(.170,.27*step());
const playerLabel=s=>(s+1)+(cpu(s)?'P CPU':'P');
const card=(tag,cls,txt)=>{const el=document.createElement(tag);el.className=cls;el.textContent=txt;return el};
function button(text,fn){const el=card('button','',text);el.onclick=fn;return el}
function select(options,value,cb,label){
 const el=document.createElement('select');el.setAttribute('aria-label',label);
 options.forEach((v,i)=>el.add(new Option(v,i)));el.value=value;el.onchange=()=>cb(+el.value);return el
}
function avatar(type,seat){
 const canvas=document.createElement('canvas');canvas.width=44;canvas.height=46;
 if(type>=costumes.length)drawPlayer(canvas,type-costumes.length);else drawCostume(canvas,type,seat);canvas.setAttribute('aria-hidden','true');return canvas;
}
function chooseAvatar(seat){
 const heading=card('h2','',playerLabel(seat)+' のアバター');
 const grid=card('div','costumes','');
 [...costumes.map(c=>c[0]),'初代ミント','初代ウサギ','初代クマ','初代ラベンダー'].forEach((name,i)=>{
  const b=button('',()=>{looks[seat]=i;$('modal').close();updateSetup()});
  b.setAttribute('aria-pressed',looks[seat]===i);b.append(avatar(i,seat),card('span','',name));grid.append(b);
 });
 $('info').replaceChildren(heading,grid);$('modal').showModal();
}
function validSeat(i){
 const yomi=kana(readings[i]||names[i]),units=morae(yomi);
 if(names[i].trim()&&units.some(x=>x!=='ッ')&&units.length<=8)return true;
 $('edit').open=true;$('audioError').textContent=playerLabel(i)+' の名前と、1〜8拍のかな読みを確認してください。';
 $('profiles').children[i].querySelectorAll('input')[names[i].trim()?1:0].focus();return false;
}
function profileRow(i){
 const r=card('div','profile',''),pick=button('',()=>chooseAvatar(i));
 pick.className='pick';pick.title='アバターを変更';pick.setAttribute('aria-label',playerLabel(i)+'のアバターを変更');
 pick.append(avatar(looks[i],i),card('small','',playerLabel(i)+' ▾'));
 function field(label,list,placeholder){
  const wrap=card('label','field',label),el=document.createElement('input');
  el.value=list[i];el.placeholder=placeholder;el.maxLength=16;
  el.setAttribute('aria-label',playerLabel(i)+'の'+label);
  el.oninput=()=>{list[i]=el.value;$('audioError').textContent='';rebuildPlayers();buildMap();render()};
  wrap.append(el);return wrap;
 }
 const fields=card('div','fields','');
 fields.append(field('名前',names,'表示名'),field('読み',readings,'かな名は省略可'));
 const v=select(voiceNames,profiles[i],value=>profiles[i]=value,playerLabel(i)+'の声');
 const demo=button('♪ 試聴',async()=>{
  if(!validSeat(i))return;
  try{await audioReady();if(level==='idle'){newMix();word(i,'@'+i,ac.currentTime+.015,1.3)}}
  catch{$('audioError').textContent='ボイスの準備に失敗しました。'}
 });
 const accent=card('label','accent','アクセント');accent.append(select(['自動','平板（下げない）','頭高（1拍目の後で下げる）',...Array.from({length:7},(_,n)=>(n+2)+'拍目の後で下げる')],accents[i],choice=>accents[i]=choice,playerLabel(i)+'のアクセント'));
 fields.append(v,demo,accent);r.append(pick,fields);return r;
}
function updateSetup(){
 $('modes').replaceChildren(...[2,3,4].map(n=>{
  const b=button(n+'人',()=>{seats=n;updateSetup()});b.setAttribute('aria-pressed',seats===n);return b}));
 $('seatTypes').replaceChildren(...Array.from({length:seats},(_,i)=>{
  const lab=card('label','',(i+1)+'P');lab.append(select(['人間','CPU 入門','CPU 標準','CPU 上級'],controllers[i],v=>{controllers[i]=v;updateSetup()},(i+1)+'Pの操作担当'));return lab}));
 $('tempos').replaceChildren(...[80,96,112].map(n=>{
  const b=button(n,()=>{bpm=baseBpm=n;updateSetup()});b.setAttribute('aria-pressed',baseBpm===n);return b}));
 $('profiles').replaceChildren(...Array.from({length:total()},(_,i)=>profileRow(i)));
 rebuildPlayers();buildMap();render();
}
function rebuildPlayers(){
 $('cast').classList.toggle('crowd',total()>2);$('cast').replaceChildren();
 for(let i=0;i<total();i++){
  const el=card('div','player','');el.style.setProperty('--seat',colors[i]);
  const b=card('span','bubble',''),c=avatar(looks[i],i);
  const id=card('span','idplate','');id.append(card('i','',''),document.createTextNode(names[i]+' · '+playerLabel(i)));
  el.append(b,card('span','platform',''),c,id);$('cast').append(el)
 }
}
function buildMap(){
 $('maptip').textContent='4つの名前キーは左から1〜4P。4拍目は回数指定。'+($('chant').checked?'★でチェケ。':'')+($('eight').checked?' 自分の★＋1〜4番目で5〜8回。':'');
 $('keymap').replaceChildren();
 for(let s=0;s<total();s++){
  if(cpu(s)||(online&&s!==online.seat))continue;
  const row=card('div','zone','');row.dataset.seat=s;row.style.setProperty('--seat',colors[s]);
  const label=card('div','zone-label','');label.append(card('b','',playerLabel(s)),card('span','',names[s]),card('small','', ['左上','右上','左下','右下'][s]));
  const bank=card('div','zone-keys','');
  keys[s].forEach((k,i)=>{
   const key=card('kbd','',k),b=button('',e=>{if(e.detail===0)playerPress(s,i)});
   key.append(card('small','',i===4?'★':String(i+1)));b.append(key);
   b.setAttribute('aria-label',playerLabel(s)+' キー '+k);
   b.onpointerdown=e=>{if(e.button===0){e.preventDefault();b.setPointerCapture(e.pointerId);playerPress(s,i,e.timeStamp)}};
   b.onpointerup=()=>chord.release(s,i);b.onpointercancel=()=>chord.cancel();bank.append(b);
  });
  row.append(label,bank);$('keymap').append(row)
 }
}
function labelFor(word){return word.replace(/^@([0-3])/,(_,i)=>names[i])}
function shout(seat,txt,t,dur){phraseSeat=seat;phrase=labelFor(txt);phraseUntil=t+dur;viewDirty=true}
function feedback(label,sub,seat,complete=false,miss=false){
 const t=audibleNow(),j=$('jud');
 j.replaceChildren(document.createTextNode(label),card('span','',sub));
 j.style.color=miss?'#ffab9e':complete?'#a9f7d1':label==='PERFECT'?'#ffdf9b':'#c1c6ff';
 j.classList.remove('pop');void j.offsetWidth;j.classList.add('pop');
 j.hidden=false;judUntil=t+(miss?1.2:complete?.85:.56);judMemo=label;
 if(!miss&&!reduce)burst.push({t,seat,full:complete,perfect:label==='PERFECT',col:complete?'#b6ffd1':label==='PERFECT'?'#ffe3a1':colors[seat]});
}
function resetJud(){
 const c=$('spark');c.getContext('2d').clearRect(0,0,c.width,c.height);
 $('cursor').style.left='0%';[...$('cast').children].forEach(el=>el.style.removeProperty('--hop'));
 judUntil=0;judMemo='';$('jud').hidden=true;burst=[];phraseUntil=0;phrase=''}
function paint(t){
 const stage=$('stage'),canvas=$('spark'),box=stage.getBoundingClientRect(),w=box.width,h=box.height;
 const dpr=Math.min(window.devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 burst=burst.filter(x=>t-x.t<.60);
 for(const x of burst){
  const char=$('cast').children[x.seat].querySelector('canvas').getBoundingClientRect();
  const cx=char.x+char.width/2-box.x,cy=char.y+char.height*.52-box.y,p=Math.max(0,(t-x.t)/.6),fade=1-p;
  c.globalAlpha=fade*.85;c.strokeStyle=x.col;c.lineWidth=2.3*fade+.6;
  for(let i=0;i<(x.full||x.perfect?2:1);i++){c.beginPath();c.arc(cx,cy,12+Math.sqrt(p)*(x.full?80:53)+i*12,0,Math.PI*2);c.stroke()}
  const n=x.full?14:x.perfect?9:5;c.fillStyle=x.col;
  for(let i=0;i<n;i++){const a=2*Math.PI*i/n+.38,rad=(x.full?90:64)*Math.sqrt(p)+12,xx=cx+Math.cos(a)*rad,yy=cy+Math.sin(a)*rad;
   c.save();c.translate(xx,yy);c.rotate(a+p*2);const s=4*fade+1;c.fillRect(-s*.38,-s,s*.75,s*2);c.restore()}
 }c.globalAlpha=1;
}
const CHANT='cheke';
const isChorus=()=>g.phase==='reply'&&g.count===1&&$('woo').checked;
const extended=()=>g.phase==='reply'&&g.count>=5;
const moreBars=()=>extended()&&g.part===0;
const numberPhase=()=>g.phase==='call'&&g.target>=0;
const commandFor=key=>key===4?CHANT:key<4?key+1:key;
const band=win;
const chord=chordInput(action);
const goals={
 rounds:{limit:8,unit:'ラリー'},misses:{limit:3,unit:'ミス'},gap:{limit:100,unit:'点差'},endless:{unit:''}
};
function updateGoal(){
 const kind=$('endMode').value;
 $('limitWrap').hidden=kind==='endless';$('limit').value=goals[kind].limit??1;
 $('limitUnit').textContent=goals[kind].unit;render();
}
function ended(rounds=g.completed){
 return goalReached(g.kind,g.limit,rounds,g.misses,points.slice(0,total()));
}
function goalLabel(){
 const active=level!=='idle',kind=active?g.kind:$('endMode').value,limit=active?g.limit:$('limit').value;
 if(kind==='endless')return active?'RALLY '+g.attempt+' ・ ENDLESS':'ENDLESS';
 if(kind==='rounds')return active?'RALLY '+g.attempt+' / '+limit:limit+' ラリー';
 if(kind==='misses')return (active?g.misses:0)+' / '+limit+' ミス';
 const sorted=points.slice(0,total()).sort((a,b)=>b-a);
 return (active?sorted[0]-sorted[1]:0)+' / '+limit+' 点差';
}
function noteGrid(phase,count){
 if(phase==='intro')return [];
 if(phase==='call'||isChorus())return [4,6];
 if(count===CHANT)return [0,2,4,6];
 return [0,2,4,6].slice(-replyCounts(count)[g.part]);
}
function replyKey(tick){return g.count===CHANT||(isChorus()&&tick===4)?4:g.target}
function commandLabel(count){return count===CHANT?'チェケ':count+'回'}
function clockBar(phase,base,actor,part=0){
 chord.cancel();g.part=part;
 g.phase=phase;g.base=base;g.actor=actor;g.hits=[0,0,0,0];g.plan=[];g.fail=null;g.revealed=false;
 if(phase!=='reply'){g.target=-1;g.count=0;g.caller=actor}
 g.chorusFault=null;g.faultSeats=new Set();g.notes=noteGrid(phase,g.count);
 if(phase==='intro'){
  ['@'+actor+'+','はじまる','リズムに','あわせて'].forEach((k,i)=>word(actor,k,at(base+i),step()*.89));
 }
 const pool=Array.from({length:seats},(_,i)=>i);
 const opening=g.attempt===1&&phase==='call';
 for(const seat of pool.filter(i=>cpu(i)&&(isChorus()||i===actor))){
  const skill=cpuLevels[controllers[seat]];
  const others=pool.filter(i=>i!==seat);
  const humans=others.filter(i=>!cpu(i));
  const choices=opening&&humans.length?humans:others;
  const least=Math.min(...choices.map(i=>g.called[i]));
  const targets=choices.filter(i=>g.called[i]===least);
  const target=targets[Math.floor(Math.random()*targets.length)];
  const commands=[0,1,2,3];
  if($('chant').checked)commands.push(4);
  if($('eight').checked)commands.push(5,6,7,8);
  const command=opening?1:commands[Math.floor(Math.random()*commands.length)];
  for(const tick of g.notes){
   if(!opening&&Math.random()<skill.skip)continue;
   let key=phase==='call'?(tick===4?target:command):replyKey(tick);
   if(phase==='reply'&&Math.random()<skill.wrong)key=(key+1)%4;
   const jitter=opening?0:(Math.random()*2-1)*skill.jitter;
   g.plan.push({seat,key,tick,time:at(base+tick/2)+jitter,voiced:false});
  }
 }
 g.plan.sort((a,b)=>a.time-b.time);
 beatSeen=-2;viewDirty=true;
}
function textFor(b){
 if(g.phase==='intro')return [names[g.actor]+'から','はじまる','リズムに','あわせて'][b];
 if(g.phase==='call')return b===2?(g.target<0?'指名':names[g.target]):b===3?(g.count?commandLabel(g.count):$('chant').checked?'回数 / ★':'回数'):'休み';
 if(!g.notes.includes(b*2))return '休み';
 if(g.count===CHANT)return cha[b];
 if(isChorus()&&b===2)return '全員 ★うー';
 return (isChorus()?'全員 ':'')+names[g.actor]+(g.notes.includes(b*2+1)?' ×2':'');
}
function inputWord(tick,key){
 if(g.phase==='call'&&(tick===6||g.target>=0))return key===4?'チェケ':String(commandFor(key));
 if(key===4)return isChorus()?'うー':g.count===CHANT?cha[Math.min(3,Math.max(0,Math.floor(tick/2)))]: 'チェケ';
 return key<4?'@'+key:String(key);
}
async function start(keep=false){
 if(online||loading)return;
 if($('endMode').value!=='endless'&&!$('limit').reportValidity())return;
 if(!keep&&Array.from({length:total()},(_,i)=>i).some(i=>!validSeat(i)))return;
 loading=true;$('start').disabled=true;$('audioError').textContent='';
 try{
  await audioReady();newMix();resetJud();
  bpm=baseBpm;
  // Prepare first-use name buffers before the count-in, including the CPU voices.
  for(let s=0;s<seats;s++){
   for(let dest=0;dest<seats;dest++)nameBuffer(profiles[s],dest,false,step()*.86);
   nameBuffer(profiles[s],s,true,step()*.89);
  }
  changeVenue();
  if(keep&&$('endMode').value==='gap')points.fill(100);
  if(!keep){points.fill(100);streak.fill(0);best.fill(0);carry=controllers.slice(0,seats).filter(x=>x===0).length===1?controllers.findIndex(x=>x>0):0}
  level='live';paused=false;g={kind:$('endMode').value,limit:Number($('limit').value),completed:0,misses:0,combo:0,called:[0,0,0,0],origin:ac.currentTime+.45,eighth:0,attempt:1,actor:carry,target:-1,count:0};
  clockBar('intro',0,carry);render();
  if(innerWidth<671)$('arena').scrollIntoView({block:'start'});
 }catch(e){$('audioError').textContent='音声の準備に失敗しました。ChromeでHTMLを開き直してください。';console.error(e)}
 finally{loading=false;$('start').disabled=false}
}
const reactionLabels=['','おっとっと！','やっちゃった！','もう一回！','あちゃー！','リズムどこ？'];
let reactionBag=[],lastReaction=-1;
function takeReaction(){
 if(!reactionBag.length){
  reactionBag=reactionLabels.map((_,i)=>i);
  for(let i=reactionBag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[reactionBag[i],reactionBag[j]]=[reactionBag[j],reactionBag[i]]}
  const end=reactionBag.length-1;
  if(reactionBag[end]===lastReaction)[reactionBag[0],reactionBag[end]]=[reactionBag[end],reactionBag[0]];
 }
 return lastReaction=reactionBag.pop();
}
function fail(why,t,previous='',offender=g.actor,pressed='入力なし'){
 if(g.fail)return;
 chord.cancel();stopRap();newMix();g.actor=offender;
 const s=offender,u=Math.max(ac.currentTime,t),index=takeReaction();
 const reaction=reactionLabels[index]||['あっ、ずれた！','あっ、しまった！','あれっ、ミスった！','おっと、はずした！'][profiles[s]];
 const wait=previous?word(s,previous,u,Math.max(.6,step()*.9))+.12:0;
 if(previous)shout(s,previous,t,wait);
 g.combo=0;
 drums.gain.setTargetAtTime(.0001,u,.035);
 const spoke=u+wait,spoken=word(s,'miss'+(index||''),spoke,1.2);
 g.fail={why,pressed,spoke,reveal:spoke+spoken+.06,reaction,shown:false};g.plan=[];
 resetCueOnly();viewDirty=true;
}
function resumeRound(){
 if(online){online.command("resume");return}
 if(level!=='live'||!g.revealed||paused)return;
 if(ended()){finish();return}
 newMix();resetJud();bpm=baseBpm;g.attempt++;g.origin=ac.currentTime+.32;g.anchor=null;g.eighth=0;
 clockBar('intro',0,g.actor);render();
}
function resetCueOnly(){$('jud').hidden=true;judUntil=0}
function action(seat,key,t=audibleNow(),prevoiced=false){
 if(online){online.input(seat,key,t);return}
 if(level!=='live'||paused||g.fail||g.closing)return;

 const rel=(t-at(g.base))/step(),earlyLimit=numberLead(step());
 const early=numberPhase()&&key!==4&&rel<3&&rel>=3-earlyLimit/step();
 const tick=early?6:2*Math.round(rel);
 const offset=(rel-tick/2)*step();
 let voice=inputWord(tick,key);
 if(voice.startsWith('@')&&key>=seats)voice=String(key+1);
 const physical=key>=5?keys[seat][4]+'＋'+keys[seat][key-5]:keys[seat][key];
 const pressed=physical+'「'+labelFor(voice)+'」';
 const miss=why=>{
  if(isChorus()&&tick===6){
   g.faultSeats.add(seat);g.chorusFault??={why,voice,seat,pressed};return;
  }
  fail(why,t,voice,seat,pressed);
 };
 if(!isChorus()&&g.actor!==seat)return miss('手番外の入力');
 if(g.phase==='intro'||g.faultSeats.has(seat))return;
 if(key>=5&&(!$('eight').checked||!numberPhase()))return;
 const zone=document.querySelector('.zone[data-seat="'+seat+'"]');
 if(zone&&!reduce)zone.querySelectorAll('kbd')[key>=5?key-5:key]?.animate([{background:'#ffcc96'},{background:'#fffdf6'}],{duration:180});
 if(tick<0||tick>7)return;
 if(numberPhase()&&!g.count&&key!==4&&rel<3-earlyLimit/step())return miss('回数が少し早かった');
 if(g.phase==='call'&&tick===6&&key===4&&!$('chant').checked)return miss('チェケはオフ');
 if(g.hits[seat]&(1<<tick)){
  if(g.count===CHANT&&g.phase==='reply')miss('★は1拍に1回');
  return;
 }
 if(!early&&Math.abs(offset)>band())return miss(offset<0?'少し早かった':'少し遅かった');
 if(!g.notes.includes(tick))return miss('休みの拍で入力');
 if(g.phase==='call'){
  if(tick===4){if(key>=total())return miss('指名先を確認');g.target=key;g.called[key]++}
  else{if(g.target<0)return miss('先に相手の名前');g.count=commandFor(key)}
 }else if(key!==replyKey(tick))return miss(isChorus()?'全員で★ → 指名された人の名前':'返すキーが違う');
 g.hits[seat]|=1<<tick;
 const isLast=tick===g.notes.at(-1),owns=seat===g.actor;
 const precise=Math.abs(offset)<=Math.min(.066,band()*.8);
 const finished=isLast&&g.notes.every(n=>g.hits[seat]&(1<<n));
 const {perfect,base,bonus:challenge}=hitPoints({seat,actor:g.actor,caller:g.caller,target:g.target,precise,finished,chorus:isChorus(),challenge:isChorus()||(extended()&&!moreBars())});
 g.combo++;
 const award=base+perfect+challenge;
 points[seat]+=award;streak[seat]++;best[seat]=Math.max(best[seat],streak[seat]);
 const onset=ac.currentTime;
 if(floorLevel(g.combo)>floorLevel(g.combo-1))cheer(floorLevel(g.combo),onset+step()*.53);
 if(!prevoiced){
  if(g.phase==='reply'&&g.count===CHANT){if(tick===0)startRap(seat,onset)}
  else{
   if(g.phase==='call'&&tick===6)fadeName(seat,onset);
   word(seat,voice,onset,step()*.86,owns?1:.30);
  }
 }
 if(owns){
  const done=isLast&&g.phase==='reply'&&!moreBars();
  successSound(precise,done,onset);
  shout(seat,voice+'！',t,step()*.74);
  const breakdown=[base?'完走 +'+base:'',perfect?'精度 +1':'',challenge?'上級 +15':''].filter(Boolean).join(' / ');
  feedback(precise?'PERFECT':done?'RELAY!':'GOOD',breakdown,seat,done);
 }
 if(!isChorus()&&g.kind==='gap'&&ended())g.closing=onset+step()*.86;
 viewDirty=true;
}
function finish(){
 chord.cancel();stopRap();
 carry=g.actor;level='result';paused=false;
 if(mix){mix.gain.cancelScheduledValues(ac.currentTime);mix.gain.setTargetAtTime(.0001,ac.currentTime,.04)}
 resetJud();render();
 // A short resolving chord closes the set after the last syllable.
 newMix(); const end=ac.currentTime+.02;
 [392,493.88,587.33].forEach((f,i)=>synth(f,f,end+i*.06,.40,.085,'sine',mix));
}
function pump(){
 if(online){online.pump();return}
 if(level!=='live'||paused||!ac)return;
 const t=audibleNow(),look=ac.currentTime+.11;
 if(g.revealed)return;
 if(g.closing){if(t>=g.closing)finish();return}
 if(g.fail){
  const f=g.fail;
  if(!f.shown&&t>=f.spoke){f.shown=true;shout(g.actor,f.reaction,t,f.reveal-t)}
  if(t>=f.reveal){
   g.revealed=true;g.completed++;g.misses++;points[g.actor]-=50;streak[g.actor]=0;newMix();
   phrase='';phraseUntil=0;feedback('MISS','−50 PTS',g.actor,false,true);
   viewDirty=true;render();
  }
  return;
 }
 while(at(g.eighth/2)<look){
  const time=at(g.eighth/2);
  if(time>=ac.currentTime-.015)groove(g.eighth,Math.max(ac.currentTime+.001,time));
  g.eighth++;
 }
 // Queue correct CPU syllables on the same clock as the drum kit; judge at heard time.
 for(const n of g.plan){
  if(n.voiced||n.time>look||g.chorusFault)continue;
  if(Math.abs(n.time-at(g.base+n.tick/2))>band())continue;
  if(g.phase==='reply'&&n.key!==replyKey(n.tick))continue;
  if(g.phase==='call'&&n.tick===6&&g.target<0)continue;
  const onset=Math.max(ac.currentTime,n.time);
  if(g.phase==='reply'&&g.count===CHANT){
   if(n.tick===0)startRap(n.seat,onset);
  }else{
   if(g.phase==='call'&&n.tick===6)fadeName(n.seat,onset);
   word(n.seat,inputWord(n.tick,n.key),onset,step()*.86,n.seat===g.actor?1:.30);
  }
  n.voiced=true;
 }
 while(g.plan.length&&g.plan[0].time<=t){
  const n=g.plan.shift();action(n.seat,n.key,n.time,n.voiced);if(g.fail||g.closing)return;
 }
 if(g.chorusFault&&t>at(g.base+3)+band()){
  const f=g.chorusFault;fail(f.why,t,f.voice,f.seat,f.pressed);return;
 }
 const players=isChorus()?Array.from({length:total()},(_,i)=>i):[g.actor];
 for(const tick of g.notes){
  if(t<=at(g.base+tick/2)+band()||(tick===6&&chord.waiting()))break;
  const missing=players.find(s=>!(g.hits[s]&(1<<tick)));
  if(missing!==undefined){fail('拍に入力がなかった',t,'',missing);return}
 }
 const last=(g.notes.at(-1)??6)/2;
 const tail=g.phase==='reply'&&!moreBars()&&ended(g.completed+1)?Math.max(.85,step()):band()+.03;
 if(!chord.waiting()&&t>=at(g.base+last)+tail){
  const base=g.base+4;
  if(g.phase==='call')clockBar('reply',base,g.target);
  else{
   if(moreBars()){clockBar('reply',base,g.actor,1);return}
   if(g.phase==='reply'){
    g.completed++;if(ended()){finish();return}
    g.attempt++;
    if($('ramp').checked&&bpm<144){
     const time=at(base);g.anchor={beat:base,time,step:step()};
     bpm=Math.min(144,bpm+4);g.origin=time-base*step();
    }
   }
   clockBar('call',base,g.actor);
  }
 }
}
function displayBeat(t){const n=Math.floor((t-at(g.base)+.022)/step());return n>=0&&n<=3?n:-1}
function render(){
 viewDirty=false;const live=level==='live',result=level==='result',t=audibleNow(),gBeat=live?displayBeat(t):-1;
 const n=total(),s=live?g.actor:-1,idle=level==='idle';
 $('setup').hidden=!idle;$('liveTools').hidden=!live;$('endTools').hidden=!result;$('boardLabel').textContent=result?'RESULT':'PTS';
 $('stop').disabled=live&&!!g.fail&&!g.revealed;
 $('pause').disabled=live&&!!g.revealed;
 $('resumeRound').hidden=!live||!g.revealed;
 if(live&&g.revealed)$('resumeRound').textContent=ended()?'Space　結果を見る':'Space　'+names[s]+' から再開　▶';
 $('pause').textContent=paused?'▶ 再開':'Ⅱ 一時停止';
 $('status').textContent=!live?(result?'SET COMPLETE':'STANDBY'):paused?'PAUSED':g.revealed?'BREAK':({intro:'OPENING',call:'CALL',reply:'RESPONSE'})[g.phase];
 $('rally').textContent=goalLabel();
 const combo=g?.combo??0,heat=floorLevel(combo);
 $('stage').dataset.heat=heat;$('floorMeter').hidden=idle;
 $('floorBars').textContent='●'.repeat(heat)+'○'.repeat(4-heat);
 $('floorText').textContent=combo+' COMBO · '+['開演','手拍子','ペンライト','歓声','総立ち'][heat];
 if(!live||g.revealed){drawAudience($('audience'),combo,0,true);drawStageLights($('showLights'),idle?0:combo,0,true)}
 $('tempoLabel').textContent='♩ '+bpm+' BPM';
 let route=n+'人のスコア対戦',title='READY?',tip='3拍目に名前、4拍目に回数。自分を呼んでもOK。';
 if(result){
  const max=Math.max(...points.slice(0,n)),leaders=names.slice(0,n).filter((_,i)=>points[i]===max);
  route='セッション結果';title=leaders.join('・')+'　'+max+' pts';tip='次のセットは'+names[carry]+'から。'+(g.kind==='gap'?'全員100点から再戦します。':'得点を引き継いで続けられます。');
 }else if(live){
  route=playerLabel(s)+' '+names[s]+(g.phase==='reply'?' が返す':g.target>=0?' → '+names[g.target]:g.phase==='call'?' が呼ぶ':' からスタート');
  title=g.phase==='intro'?(gBeat>=0?textFor(gBeat):'準備！'):g.phase==='reply'?(g.count===CHANT?'よーちぇけらっちょ':isChorus()?'全員で、うー '+names[s]:names[s]+' × '+(extended()?replyCounts(g.count).join(' ＋ '):g.count)):(g.target<0?'名前を呼ぶ':names[g.target]+' にコール');
  tip=g.phase==='intro'?'口上を1小節聴いたらコール。1・2拍目は休み。':g.phase==='call'?($('eight').checked?'3拍目で指名。4拍目に自分の★＋1〜4番目で5〜8回。':($('chant').checked?'3拍目で指名、4拍目で回数か★。':'3拍目で指名、4拍目で回数を選ぶ。')):g.count===CHANT?'1拍目の★で声がスタート。そのまま毎拍★でつなぐ。':isChorus()?'全員で3拍目に★、4拍目に「'+names[g.target]+'」の名前キー。':extended()?'全'+g.count+'回の '+(g.part+1)+'/2 小節目。最後の'+replyCounts(g.count)[g.part]+'拍で自分の名前キー。':'最後の'+g.count+'拍で自分の名前キー「'+keys[s][s]+'」を押す。';
  if(g.fail&&!g.revealed){route=playerLabel(s)+' '+names[s]+' の入力';title=g.fail.pressed;tip=g.fail.why}
  if(g.fail&&g.revealed){route='次のコール　'+playerLabel(s)+' '+names[s];title=ended()?'セット終了':names[s]+'から再開';tip=playerLabel(s)+' '+names[s]+' · '+g.fail.pressed+' ／ '+g.fail.why+'。Spaceで続ける。'}
  if(paused){title='一時停止';tip='再開すると、止めた拍の続きから演奏します。'}
 }
 $('speaker').hidden=!live;$('cast').classList.toggle('playing',live);
 if(live){
  $('speaker').style.setProperty('--seat',colors[s]);$('stage').style.setProperty('--focus',((s+.5)*100/n)+'%');
  $('micSeat').textContent=playerLabel(s);$('micName').textContent=names[s];
  $('micRole').textContent=g.revealed?'次の先頭':isChorus()?'全員で返す':g.phase==='reply'?'返す人':g.phase==='call'?'呼ぶ人':'口上';
 }
 $('route').textContent=route;$('cue').textContent=title;$('hint').textContent=tip;
 document.querySelectorAll('.zone').forEach(z=>z.classList.toggle('current',live&&(s===+z.dataset.seat||(isChorus()&&!g.fail))));
 const rows=Array.from({length:n},(_,i)=>{
  const row=card('div','score-row'+(i===s?' turn':''),'');row.style.setProperty('--seat',colors[i]);
  row.append(card('span','seatnum',playerLabel(i)),card('span','who',names[i]),card('span','combo',result?'BEST '+best[i]+' COMBO':streak[i]?'×'+streak[i]+' COMBO':''),card('strong','value',String(points[i])));
  return row
 });$('scores').replaceChildren(...rows);
 for(let i=0;i<n;i++){
  const el=$('cast').children[i];el.classList.toggle('lead',s===i);
  el.querySelector('.bubble').textContent=live&&i===phraseSeat&&t<phraseUntil?phrase:'';
 }
 [...$('pads').children].forEach((el,b)=>{
  const txt=live?(g.revealed?'·':textFor(b)):result?'—':['休み','休み','指名','回数'][b];
  el.querySelector('span').textContent=txt;
  el.className='beat'+(txt!=='休み'&&txt!=='—'&&txt!=='·'?' note':'')+(gBeat===b&&!g?.revealed?' on':'')+(live&&!g.revealed&&(g.hits[s]&(1<<(b*2)))?' hit':'');
 });
 const chorus=live&&isChorus()&&!g.revealed;
 $('chorusPads').hidden=!chorus;
 if(chorus){
  [...$('chorusPads').children].forEach((el,index)=>{
   const player=Math.floor(index/2),key=index%2?g.target:4;
   el.hidden=player>=n||cpu(player)||(online&&online.seat!==player);el.disabled=paused||!!g.fail;
   el.textContent=playerLabel(player)+' '+keys[player][key]+' · '+(index%2?names[g.target]:'うー');
  });
 }
 const deck=$('deck');deck.hidden=!live||g.phase==='intro'||g.revealed||chorus;deck.className='deck';
 if(!deck.hidden){
  const isNumber=numberPhase(),wide=isNumber&&$('eight').checked;
  deck.classList.toggle('wide',wide);
  [...deck.children].forEach((el,i)=>{
   el.hidden=i>=5&&!wide;
   const lab=i===4?(isChorus()?'★ うー':$('chant').checked?'★ チェケ':wide?'★ 同時押し':'★ OFF'):isNumber?commandLabel(commandFor(i)):i<n?names[i]:'—';
   const keyLabel=i>=5?keys[s][4]+'＋'+keys[s][i-5]:keys[s][i];
   el.firstChild.textContent=keyLabel;el.lastChild.textContent=lab;
   el.disabled=paused||!!g.fail||cpu(s)||(online&&online.seat!==s)||(isNumber&&i===4&&!$('chant').checked)||(!isNumber&&i<4&&i>=n);
   el.className=g.phase==='reply'&&i===replyKey(isChorus()&&!(g.hits[s]&16)?4:6)?'suggest':'';
   el.setAttribute('aria-label',playerLabel(s)+' '+lab+' '+keyLabel);
  })

 }
 if(online)online.controls();
}
function animate(stamp){
 requestAnimationFrame(animate);
 if(stamp-lastFrame<15)return;lastFrame=stamp;
 if(level!=='live'||g.revealed){if(viewDirty)render();return}
 const t=audibleNow(),beat=displayBeat(t),position=(t-g.origin)/step();
 if(beat!==beatSeen){beatSeen=beat;viewDirty=true}
 if(phrase&&t>=phraseUntil){phrase='';viewDirty=true}
 if(judUntil&&t>judUntil){$('jud').hidden=true;judUntil=0}
 if(viewDirty)render();
 const f=((position%4)+4)%4;$('cursor').style.left=(f*25)+'%';
 if(!reduce){
  const pulse=position<0?0:Math.max(0,1-((position%1+1)%1)*3.5);$('stage').style.setProperty('--pulse',pulse.toFixed(2));
  for(let i=0;i<total();i++)$('cast').children[i].style.setProperty('--hop',(-pulse*(i===g.actor?6:2)).toFixed(1)+'px');
 }
 if(stamp-lastFloorFrame>=32){drawAudience($('audience'),g.combo,Math.max(0,position),reduce);drawStageLights($('showLights'),g.combo,Math.max(0,position),reduce);lastFloorFrame=stamp}
 paint(t);
}
async function pauseGame(flag){
 if(online)return;
 if(level!=='live'||g.revealed||paused===flag)return;
 chord.cancel();paused=flag;if(flag)await ac.suspend();else await ac.resume();viewDirty=true;render();
}
const help='<h2>4拍の遊び方</h2><p>最初の1小節は「ソラから／はじまる／リズムに／あわせて」。続く小節の1・2拍目は休み、3拍目に相手の名前キー、4拍目に回数キーか★を押します。</p><p>「ミミ、2」なら、ミミは次の小節の3・4拍目に自分の名前キーを押します。「よーちぇけらっちょ」をオンにして「チェケ」を選ぶと、次の4拍すべてで★を押して「よー／チェケ／ラッ／チョ」と返します。返した人が次のコール役です。</p><p>各人の最初の4キーは順にソラたちの席（1〜4P）。回数を選ぶときは同じキーが1〜4になります。★は5つめのキー。手番外に自分のキーを押すと、押した人のミスです。「うー1」では全員が各自のキーで、3拍目に★、4拍目に指名された人の名前を押します。タッチではビートガイド下のボタンを使います。</p><p>自分の指名もOK。「ソラ、3」の数字は少し早く押しても押したタイミングで鳴ります。100点から始まり、コール・返答を1小節完走するたびに10点。7回は3＋4、8回は4＋4の2小節です。他の人を指名したラリーでは、呼ぶ人・返す人にPERFECTごとにさらに1点。自己指名した本人はコール・返答とも得点なし。うー1で両方の拍に成功した参加者には各5点（自己指名した本人を除く）。他人から指名された返答役には上級ボーナスも入ります。ミスは50点減点で、得点はマイナスにもなります。声のあとでビートが止まり、Spaceでミスした人から再開します。ラリー数、全員の合計ミス数、首位と2位の点差、エンドレスから終了条件を選べます。上級者設定の「うー1」と「5〜8回」を指名された人が返し切ると、完走に加えて15点（自己指名は対象外）。点差戦の再戦は全員100点から。他のモードは得点を引き継ぎます。</p><p>テンポアップを選ぶと、返答を完走するたび次のコールから4 BPMずつ加速します（上限144 BPM）。ミス後のSpace再開と新しいセットは、設定した最初のBPMからです。</p>';
const credits='<h2>ボイス・クレジット</h2><p>VOICEVOX:ずんだもん<br>VOICEVOX:四国めたん<br>VOICEVOX:春日部つむぎ<br>VOICEVOX:冥鳴ひまり</p><p>本デモ用に生成・整音した日本語の掛け声を収録しています。音声を再利用・配布する場合はVOICEVOXおよび各音声ライブラリの利用規約に従ってください。</p><p><a href="https://voicevox.hiroshiba.jp/term/" target="_blank" rel="noopener">VOICEVOX 利用規約 ↗</a></p><p>書体　Barlow Condensed（SIL Open Font License 1.1）</p>';
function showInfo(html){modalPaused=level==='live'&&!g.revealed&&!paused;if(modalPaused)pauseGame(true);$('info').innerHTML=html;$('modal').showModal()}
$('modal').addEventListener('close',()=>{if(modalPaused)pauseGame(false);modalPaused=false});
$('close').onclick=()=>$('modal').close();$('guide').onclick=()=>showInfo(help);$('credit').onclick=()=>showInfo(credits);
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'♪ 音 OFF':'♪ 音 ON';if(master)master.gain.setTargetAtTime(muted?0:.82,ac.currentTime,.018)};
$('resumeRound').onclick=resumeRound;
$('start').onclick=()=>start();$('continue').onclick=()=>start(true);$('pause').onclick=()=>pauseGame(!paused);$('stop').onclick=()=>{
 if(ac.state==='suspended')ac.resume();finish()
};
$('fresh').onclick=()=>{level='idle';g=null;bpm=baseBpm;points.fill(100);streak.fill(0);best.fill(0);resetJud();updateSetup()};
window.addEventListener('keydown',e=>{
 if(level!=='live'||paused||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||$('modal').open||['SELECT','INPUT'].includes(e.target.tagName))return;
 if(e.code==='Space'&&g.fail){e.preventDefault();resumeRound();return}
 for(let s=0;s<total();s++){
  const key=codes[s].indexOf(e.code);if(key<0)continue;
  e.preventDefault();if(!cpu(s))playerPress(s,key,e.timeStamp);return;
 }
});
function playerPress(seat,key,eventTime=performance.now()){
 if(online&&online.seat!==seat)return;
 if(level!=='live'||paused||g.fail||g.closing||cpu(seat))return;
 if(seat===g.actor&&$('eight').checked&&numberPhase()&&key<=4&&!(g.hits[seat]&64)){
  if(!chord.waiting())synth(880,540,ac.currentTime,.024,.036,'sine',drums);
  chord.press(seat,key,audibleNow(eventTime));
 }else action(seat,key,audibleNow(eventTime));
}
window.addEventListener('keyup',e=>{
 for(let s=0;s<total();s++){const key=codes[s].indexOf(e.code);if(key>=0)chord.release(s,key)}
});
window.addEventListener('blur',()=>chord.cancel());
document.addEventListener('visibilitychange',()=>{if(document.hidden&&level==='live'&&!paused)pauseGame(true)});
for(const h of [8,13,24,17,29,22,11,18,29,16,8]){const i=card('i','','');i.style.height=h+'px';document.querySelector('.tiny-wave').append(i)}
for(let i=0;i<4;i++){const cell=card('div','beat','');cell.append(card('strong','',String(i+1).padStart(2,'0')),card('span','',''));$('pads').append(cell)}
for(let i=0;i<8;i++){
 const seat=Math.floor(i/2),b=card('button','','');
 const tap=()=>action(seat,i%2?g.target:4);
 b.onpointerdown=e=>{if(e.button===0&&!b.disabled){e.preventDefault();tap()}};
 b.onclick=e=>{if(e.detail===0&&!b.disabled)tap()};$('chorusPads').append(b);
}
for(let i=0;i<9;i++){const b=card('button','','');b.append(card('b','',''),card('small','',''));b.onpointerdown=e=>{if(e.button===0&&!b.disabled){e.preventDefault();b.setPointerCapture(e.pointerId);playerPress(g.actor,i,e.timeStamp)}};b.onpointerup=()=>chord.release(g.actor,i);b.onpointercancel=()=>chord.cancel();b.onclick=e=>{if(e.detail===0&&!b.disabled)action(g.actor,i)};$('deck').append(b)}
const spark=document.createElement('canvas');spark.id='spark';$('fx').append(spark);const judge=card('div','jud','');judge.id='jud';judge.hidden=true;$('fx').append(judge);
$('eight').onchange=$('chant').onchange=buildMap;
$('endMode').onchange=updateGoal;$('limit').oninput=()=>{if($('limit').checkValidity())goals[$('endMode').value].limit=Number($('limit').value);render()};
drawScene($('sky'));updateSetup();setInterval(pump,12);requestAnimationFrame(animate);
