// The room owns scores and the beat grid. The same stage, voices and effects
// used in local play present each accepted input on every connected device.
online=(()=>{
 let socket,user=null,room=null,retry,pinger,offset=0,bestRTT=Infinity,loggedOut=false;
 let setId='',seq=-1,eventId=0,grooveAt=0,eighth=0,grooveStep=0,soundedIntro=false,lastPreview=null;
 const clock=()=>performance.timeOrigin+performance.now();
 const now=()=>clock()+offset;
 const audioTime=ms=>audibleNow()+(ms-now())/1000;
 const send=data=>{if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))};
 const status=text=>{$('netStatus').textContent=text};
 const error=text=>{$('netError').textContent=text};
 const command=type=>{if(room?.game&&room.you>=0)send({type,setId:room.setId,seq:room.game.seq})};
 async function api(path,body){
  const res=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  const data=await res.json();if(!res.ok)throw Error(data.error);return data;
 }
 async function unlock(){
  await audioReady();if(!mix)newMix();$('audioUnlock').hidden=true;
  if(room?.game&&room.game.phase!=='end'&&!g?.fail){g.origin=audioTime(room.game.start);introVoice();}
 }
 function introVoice(){
  if(!g||room?.game?.phase!=='intro'||soundedIntro||!atlas||ac.state!=='running'||paused)return;
  soundedIntro=true;
  ['@'+g.actor+'+','はじまる','リズムに','あわせて'].forEach((k,i)=>{
   const t=g.origin+i*step();if(t>=ac.currentTime-.06)word(g.actor,k,Math.max(t,ac.currentTime),step()*.89);
  });
 }
 function controls(){
  const host=room?.you===0, n=room?.people.length??0;
  $('setup').hidden=!(host&&!room.game);
  $('start').disabled=!host||seats<n||!!room?.people.some(p=>!p.online);
  Array.from($('modes').children).forEach((b,i)=>b.disabled=i+2<n);
  Array.from($('seatTypes').querySelectorAll('select')).forEach((el,i)=>{
   el.disabled=i<n;el.options[0].disabled=i>=n;
  });
  $('continue').hidden=$('fresh').hidden=$('stop').hidden=!host;
  if(room?.you===-1)$('resumeRound').hidden=true;
  if(room&&paused&&level==='live'){$('cue').textContent='再接続を待っています';$('hint').textContent='接続が戻ると演奏を再開します。';}
 }
 function lobby(){
  $('authForm').hidden=!!user;$('netHome').hidden=!user||!!room;$('netRoom').hidden=!room;
  for(const id of ['createRoom','joinRoom','watchRoom'])$(id).disabled=socket?.readyState!==WebSocket.OPEN;
  if(room){
   $('codeLabel').textContent=room.code;
   $('seatLabel').textContent=room.you<0?'観戦中':(room.you+1)+'P · '+keys[room.you].join(' ');
   $('membersLabel').textContent=room.people.map((p,i)=>(i+1)+'P '+p.name+(p.online?'':'（再接続中）')).join(' ／ ')+'　観戦 '+room.spectators+'人';
   status(room.game?'':room.you===0?'参加者がそろったら演奏スタート。空席にはCPUを追加できます。':'ホストが設定しています。');
  }
  controls();
 }
 function idle(){
  if(mix){stopRap();newMix();}
  chord.cancel();resetJud();level='idle';g=null;setId='';seq=-1;paused=false;
  points=Array(4).fill(100);streak=Array(4).fill(0);best=Array(4).fill(0);bpm=baseBpm;updateSetup();
 }
 function readOptions(){
  return {bpm:baseBpm,kind:$('endMode').value,limit:Number($('limit').value),
   ...Object.fromEntries(['chant','woo','eight','ramp'].map(k=>[k,$(k).checked])),
   seats:Array.from({length:seats},(_,i)=>({name:names[i].trim(),reading:readings[i].trim(),voice:profiles[i],accent:accents[i],look:looks[i],cpu:controllers[i]}))};
 }
 function applyOptions(o){
  seats=o.seats.length;baseBpm=o.bpm;
  o.seats.forEach((p,i)=>{names[i]=p.name;readings[i]=p.reading;profiles[i]=p.voice;accents[i]=p.accent;looks[i]=p.look;controllers[i]=p.cpu});
  for(const k of ['chant','woo','eight','ramp'])$(k).checked=o[k];
  $('endMode').value=o.kind;$('limit').value=o.limit;rebuildPlayers();buildMap();
 }
 function played(e){
  if(!atlas||ac.state!=='running')return;
  const t=ac.currentTime,s=e.seat;
  if(e.type==='miss'){
   stopRap();newMix();const wait=e.voice?word(s,e.voice,t,Math.max(.6,step()*.9))+.12:0;
   if(e.voice)shout(s,e.voice,t,wait);
   const reaction=reactionLabels[e.reaction]||['あっ、ずれた！','あっ、しまった！','あれっ、ミスった！','おっと、はずした！'][profiles[s]];
   word(s,'miss'+(e.reaction||''),t+wait,1.2);
   const id=room.setId,bar=seq;
   setTimeout(()=>{if(room?.setId===id&&seq===bar&&g?.fail&&!g.revealed)shout(s,reaction,audibleNow(),1.2)},wait*1000);
   return;
  }
  const owns=s===g.actor,rap=g.phase==='reply'&&g.count===CHANT;
  const preview=s===room.you&&lastPreview?.seq===seq&&lastPreview.voice===e.voice&&performance.now()-lastPreview.time<450;
  if(rap){if(e.tick===0&&!preview)startRap(s,t);}
  else if(!preview){if(g.phase==='call'&&e.tick===6)fadeName(s,t);word(s,e.voice,t,step()*.86,owns?1:.3);}
  if(preview)lastPreview=null;
  if(floorLevel(g.combo)>floorLevel(g.combo-1))cheer(floorLevel(g.combo),t+step()*.53);
  if(owns){
   successSound(e.precise,e.done,t);shout(s,e.voice+'！',t,step()*.74);
   const a=e.award,label=[a.base?'完走 +'+a.base:'',a.perfect?'精度 +1':'',a.bonus?'上級 +15':''].filter(Boolean).join(' / ');
   feedback(e.precise?'PERFECT':e.done?'RELAY!':'GOOD',label,s,e.done);
  }
 }
 function receive(next){
  const old=room;room=next;
  if(!next.game){
   if(level!=='idle')idle();
   seats=Math.max(seats,next.people.length);
   for(let i=0;i<4;i++){
    if(i<next.people.length){
     controllers[i]=0;
     if(old?.people[i]?.name!==next.people[i].name){
      names[i]=next.people[i].name;readings[i]=/^[ぁ-ゖァ-ヺー]+$/.test(names[i])?'':namesPool[i];
     }
    }else if(!controllers[i])controllers[i]=2;
   }
   updateSetup();lobby();return;
  }
  const v=next.game,fresh=setId!==next.setId,barChanged=fresh||v.seq!==seq,
    recovered=paused&&next.paused===null,wasRevealed=g?.revealed,wasResult=level==='result';
  if(fresh){applyOptions(v.options);changeVenue(v.venue,v.seed);eventId=old?.game?0:v.eventId;resetJud();if(atlas)newMix();}
  setId=next.setId;seq=v.seq;paused=next.paused!==null;
  if(paused&&old?.paused==null&&mix){stopRap();newMix();}
  bpm=v.bpm;level=v.phase==='end'?'result':'live';
  points=[...v.points];streak=[...v.streak];best=[...v.best];carry=v.actor;
  const origin=(barChanged||recovered)?audioTime(v.start):g.origin;
  const fail=v.fail?{...v.fail,pressed:v.fail.key==null?'入力なし':
    (v.fail.key>=5?keys[v.actor][4]+'＋'+keys[v.actor][v.fail.key-5]:keys[v.actor][v.fail.key])+'「'+labelFor(v.fail.voice)+'」'}:null;
  g={...v,base:0,origin,fail};
  if(barChanged||recovered){
   chord.cancel();soundedIntro=false;lastPreview=null;beatSeen=-2;
   if(fresh||v.phase==='intro'||recovered){
    grooveStep=60000/bpm/2;eighth=Math.max(0,Math.ceil((now()-v.start)/grooveStep));grooveAt=v.start+eighth*grooveStep;
    if(mix)newMix();resetJud();
   }
   introVoice();
  }
  if(!ac||ac.state!=='running')$('audioUnlock').hidden=false;
  if(v.event&&v.event.id>eventId){eventId=v.event.id;if(!paused&&!v.revealed&&level==='live')played(v.event);}
  if(v.revealed&&!wasRevealed){phrase='';phraseUntil=0;feedback('MISS','−50 PTS',v.actor,false,true);}
  if(level==='result'&&!wasResult&&atlas){stopRap();newMix();resetJud();[392,493.88,587.33].forEach((f,i)=>synth(f,f,ac.currentTime+i*.06,.4,.085,'sine',mix));}
  lobby();render();
 }
 function pump(){
  if(!g||level!=='live'||paused||g.fail||!atlas||ac.state!=='running')return;
  const n=now(),look=n+(ac.currentTime-audibleNow()+.11)*1000;
  if(grooveAt<n-300){const skip=Math.ceil((n-grooveAt)/grooveStep);eighth+=skip;grooveAt+=skip*grooveStep;}
  while(grooveAt<look){
   if(grooveAt>=n-15)groove(eighth,Math.max(ac.currentTime+.001,audioTime(grooveAt)));
   if(grooveAt>=g.start-1)grooveStep=60000/bpm/2;
   grooveAt+=grooveStep;eighth++;
  }
 }
 function input(seat,key,t){
  if(!room?.game||room.you!==seat||level!=='live'||paused||g.fail||g.closing)return;
  const atServer=now()+(t-audibleNow())*1000;
  send({type:'key',setId,seq,key,at:atServer});
  // Monitor legal local syllables immediately, before the server echoes the score.
  const seconds=(atServer-g.start)/1000;
  const early=numberPhase()&&key!==4&&seconds<3*step()&&seconds>=3*step()-numberLead(step());
  const tick=early?6:Math.round(seconds/step())*2;
  if(!early&&Math.abs(seconds-tick*step()/2)>win())return;
  if(!atlas||!g.notes.includes(tick)||g.hits[seat]&(1<<tick)||(!isChorus()&&seat!==g.actor))return;
  if(g.phase==='reply'&&key!==replyKey(tick))return;
  if(g.phase==='call'&&(tick===4&&key>=seats||tick===6&&key===4&&!$('chant').checked))return;
  const voice=inputWord(tick,key),onset=ac.currentTime;
  if(g.phase==='reply'&&g.count===CHANT){if(tick===0)startRap(seat,onset);}
  else{if(numberPhase())fadeName(seat,onset);word(seat,voice,onset,step()*.86,seat===g.actor?1:.3);}
  lastPreview={seq,voice,time:performance.now()};
 }
 function connect(){
  if(!user||loggedOut)return;
  const ws=new WebSocket('wss://'+location.host+'/ws');socket=ws;
  ws.onopen=()=>{
   bestRTT=Infinity;const ping=()=>send({type:'ping',sent:clock()});ping();pinger=setInterval(ping,2200);lobby();
  };
  ws.onmessage=({data})=>{
   const m=JSON.parse(data);
   if(m.type==='pong'){
    const rtt=clock()-m.sent;if(rtt<bestRTT){bestRTT=rtt;offset=m.server-m.sent-rtt/2;if(room?.game&&g)g.origin=audioTime(room.game.start);}
   }else if(m.type==='room')receive(m);
   else if(m.type==='error')error(m.message);
   else if(m.type==='home'){room=null;idle();status('ルームを作るか、コードを入力して参加してください。');lobby();}
  };
  ws.onclose=e=>{
   clearInterval(pinger);if(ws!==socket||loggedOut)return;
   if(g){paused=true;if(mix){stopRap();newMix();}render();}
   if(e.code===4001||e.code===4003){error(e.code===4001?'別のタブで接続されました。':'ログインし直してください。');room=null;user=null;idle();lobby();return;}
   status('再接続しています…');retry=setTimeout(connect,800);
  };
 }
 $('authForm').onsubmit=async e=>{
  e.preventDefault();error('');
  try{const data=await api(e.submitter?.value==='register'?'register':'login',{email:$('email').value,password:$('password').value,name:$('nickname').value});
   user=data.user;$('password').value='';loggedOut=false;lobby();connect();
  }catch(ex){error(ex.message);}
 };
 for(const [id,type] of [['createRoom','create'],['joinRoom','join'],['watchRoom','watch']])$(id).onclick=async()=>{
  error('');try{await unlock();send({type,scoreMode:true,bpm:baseBpm,code:$('roomCode').value.trim().toUpperCase()});}catch(ex){error(ex.message);}
 };
 $('signOut').onclick=async()=>{try{await api('logout',{});loggedOut=true;clearTimeout(retry);socket?.close();user=null;lobby();}catch(ex){error(ex.message);}};
 $('leaveRoom').onclick=()=>send({type:'leave'});
 $('audioUnlock').onclick=()=>unlock().catch(ex=>error(ex.message));
 $('start').onclick=async()=>{
  error('');if(!$('limit').reportValidity()||Array.from({length:seats},(_,i)=>i).some(i=>!validSeat(i)))return;
  try{await unlock();send({type:'start',options:readOptions()});}catch(ex){error(ex.message);}
 };
 $('continue').onclick=()=>send({type:'start'});$('fresh').onclick=()=>command('settings');$('stop').onclick=()=>command('finish');
 if(['#stats','#terms','#privacy'].includes(location.hash))location.replace('/account'+location.hash);
 api('me').then(data=>{user=data.user;lobby();if(user)connect();}).catch(ex=>error(ex.message));
 return {get seat(){return room?.you??-1},input,pump,controls,command};
})();
buildMap();render();
