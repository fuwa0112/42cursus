// All voices are pre-rendered. One audio clock drives the groove and the judgements.
const voiceIndex=__INDEX__, voiceNames=['ずんだもん','四国めたん','春日部つむぎ','冥鳴ひまり'];
const sampleData='__MP3__';
let ac,master,mix,drums,vox,noiseBuffer,atlas,decoded,muted=false;
function audibleNow(eventTime=performance.now()){
  if(!ac) return 0;
  const stamp=ac.getOutputTimestamp?.();
  if(stamp?.performanceTime && ac.state==='running'){
    const t=stamp.contextTime+(eventTime-stamp.performanceTime)/1000;
    return Math.min(ac.currentTime,Math.max(ac.currentTime-.22,t));
  }
  return ac.currentTime;
}
async function audioReady(){
  if(!ac){
    ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
    master=ac.createGain();master.gain.value=muted?0:.82;
    const limiter=ac.createDynamicsCompressor();limiter.threshold.value=-10;limiter.ratio.value=4;
    master.connect(limiter).connect(ac.destination);
    noiseBuffer=ac.createBuffer(1,Math.floor(ac.sampleRate*.24),ac.sampleRate);
    const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  }
  await ac.resume();
  if(!decoded) decoded=ac.decodeAudioData(Uint8Array.from(atob(sampleData),c=>c.charCodeAt(0)).buffer)
    .then(x=>atlas=x).catch(e=>{decoded=null;throw e});
  await decoded;
}
function newMix(){
  if(mix)mix.disconnect();
  mix=ac.createGain();mix.connect(master);
  drums=ac.createGain();drums.gain.value=.67;drums.connect(mix);
  vox=ac.createGain();vox.gain.value=1.04;vox.connect(mix);
}
// A name is addressed by seat, so identical display names or a name like "3" work.
function kana(text){
 return text.normalize('NFKC').trim().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
}
function morae(text,keepLong=false){
 const result=[],small={'ァ':'ア','ィ':'イ','ゥ':'ウ','ェ':'エ','ォ':'オ','ャ':'ヤ','ュ':'ユ','ョ':'ヨ','ヮ':'ワ','ヵ':'カ','ヶ':'ケ'};
 const vowels=['アカサタナハマヤラワガザダバパァャ','イキシチニヒミリギジヂビピィ','ウクスツヌフムユルグズヅブプヴゥュ','エケセテネヘメレゲゼデベペェ','オコソトノホモヨロヲゴゾドボポォョ'];
 for(let i=0;i<text.length;i++){
  let m=text[i];
  if(voiceIndex['0/m:'+text.slice(i,i+2)] && i+1<text.length){m=text.slice(i,i+2);i++}
  else if(m==='ー'&&keepLong&&result.length){result.push('ー');continue}
  else if(m==='ー'){const last=result.at(-1)?.slice(-1);const v=vowels.findIndex(row=>last&&row.includes(last));m=v<0?'ッ':'アイウエオ'[v]}
  else m=small[m]||m;
  if(m!=='ッ'&&!voiceIndex['0/m:'+m])return [];
  result.push(m);
 }
 return result;
}
const nameCache=new Map(),lastNamePlayed=[];
function fadeName(seat,time){
 const voice=lastNamePlayed[seat];
 if(voice&&voice.until>time)voice.vol.gain.setTargetAtTime(.0001,time,.006);
 lastNamePlayed[seat]=null;
}
function clipSamples(profile,key){
 const meta=voiceIndex[profile+'/'+key];if(!meta)return null;
 const [start,duration]=meta,sr=atlas.sampleRate;
 return atlas.getChannelData(0).subarray(Math.round(start*sr),Math.round((start+duration)*sr));
}
// Crossfade the vowels of running-speech samples, then render the name as one voice.
function makeName(profile,reading,accent,suffix){
 const sr=atlas.sampleRate,whole=accent===0&&clipSamples(profile,reading+(suffix?'から':''));
 if(whole)return whole;
 const parts=morae(reading,true),segments=[];
 if(suffix)parts.push('カ','ラ');
 for(let i=0;i<parts.length;i++){
  const m=parts[i],high=accent===2?i===0:i>0&&(accent>=3?i<accent-1:accent===1||i<parts.length-1);
  const pitch=high?1.045:.962;
  if(m==='ー'&&segments.length){
   const prev=segments.at(-1),end=Math.max(0,prev.length-Math.round(sr*.015));
   // Repeat one matched glottal cycle to sustain the preceding vowel without a new attack.
   const size=Math.min(Math.round(sr*.012),Math.floor(end/3));
   let best=Math.max(1,Math.floor(sr/270)),score=-Infinity;
   for(let lag=Math.round(sr/440);lag<=Math.min(Math.round(sr/130),end-size);lag++){
    let xy=0,xx=.000001,yy=.000001;
    for(let k=end-size;k<end;k+=3){const a=prev[k],b=prev[k-lag];xy+=a*b;xx+=a*a;yy+=b*b}
    const r=xy/Math.sqrt(xx*yy);if(r>score){score=r;best=lag}
   }
   const held=new Float32Array(Math.round(sr*.109));
   for(let j=0;j<held.length;j++)held[j]=prev[end-best+j%best]||0;
   segments.push(held);continue;
  }
  if(m==='ッ'){segments.push(new Float32Array(Math.round(sr*.066)));continue}
  let src=clipSamples(profile,(i<parts.length-1?'link:':'m:')+m)||clipSamples(profile,'m:'+m);
  const n=Math.floor(src.length/pitch),dest=new Float32Array(n);
  for(let j=0;j<n;j++){const p=j*pitch,k=Math.floor(p);dest[j]=src[k]+((src[k+1]||0)-src[k])*(p-k)}
  segments.push(dest);
 }
 const samples=new Float32Array(segments.reduce((n,x)=>n+x.length,0));
 let end=0;
 segments.forEach((seg,i)=>{
  const overlap=i?Math.min(Math.round(sr*.016),seg.length,end):0;end-=overlap;
  for(let j=0;j<overlap;j++){const f=(j+1)/(overlap+1);samples[end+j]=samples[end+j]*(1-f)+seg[j]*f}
  samples.set(seg.subarray(overlap),end+overlap);end+=seg.length;
 });
 return samples.subarray(0,end);
}
// Overlap matching shortens rapid-fire names without raising their pitch.
function fitName(src,limit,sr){
 const length=Math.floor(limit*sr);if(src.length<=length)return src;
 const hop=Math.floor(sr*.012),search=Math.floor(sr*.005),out=new Float32Array(length);
 out.set(src.subarray(0,Math.min(length,hop*2)));
 for(let pos=hop;pos+hop<length;pos+=hop){
  const ideal=Math.round(pos*(src.length-2*hop)/Math.max(1,length-2*hop));
  const lo=Math.max(0,ideal-search),hi=Math.min(src.length-2*hop,ideal+search);
  let best=Math.min(src.length-2*hop,ideal),score=-Infinity;
  for(let k=lo;k<=hi;k+=4){
   let ab=0,bb=.00001;for(let j=0;j<hop;j+=5){ab+=out[pos+j]*src[k+j];bb+=src[k+j]*src[k+j]}
   const similarity=ab/Math.sqrt(bb);if(similarity>score){score=similarity;best=k}
  }
  for(let j=0;j<2*hop&&pos+j<length;j++){
   const f=Math.min(1,j/hop);out[pos+j]=out[pos+j]*(1-f)+src[best+j]*f;
  }
 }
 const fade=Math.min(hop,length);for(let j=0;j<fade;j++)out[length-fade+j]*=1-j/fade;return out;
}
function nameBuffer(profile,target,suffix,limit){
 const reading=kana(readings[target]||names[target]),accent=accents[target],budget=Math.round(limit*1000);
 const id=[profile,reading,accent,suffix,budget].join('/');if(nameCache.has(id))return nameCache.get(id);
 const data=fitName(makeName(profile,reading,accent,suffix),budget/1000,atlas.sampleRate);
 if(!data.length)return null;
 const buf=ac.createBuffer(1,data.length,atlas.sampleRate);buf.copyToChannel(data,0);
 if(nameCache.size>240)nameCache.clear();nameCache.set(id,buf);return buf;
}
function playVoice(seat,buffer,time,offset,len,rate=1,gain=1){
 const source=ac.createBufferSource(),pan=ac.createStereoPanner(),vol=ac.createGain();
 source.buffer=buffer;source.playbackRate.value=rate;pan.pan.value=[-.22,.22,-.12,.12][seat];vol.gain.value=gain;
 source.connect(pan).connect(vol).connect(vox);
 source.onended=()=>{source.disconnect();pan.disconnect();vol.disconnect()};
 source.start(Math.max(ac.currentTime,time),offset,len);return {source,vol};
}
function word(seat,key,time,limit,volume=1){
 if(!atlas)return 0;
 const token=/^@([0-3])(\+)?$/.exec(key);
 if(token){
  const buf=nameBuffer(profiles[seat],+token[1],!!token[2],limit);if(!buf)return 0;
  const voice=playVoice(seat,buf,time,0,buf.duration,1,volume);
  lastNamePlayed[seat]={vol:voice.vol,until:Math.max(ac.currentTime,time)+buf.duration};return buf.duration;
 }
 const clip=voiceIndex[profiles[seat]+'/'+key];if(!clip)return 0;
 const [offset,len]=clip,rate=Math.max(1,len/limit);playVoice(seat,atlas,time,offset,len,rate,volume);return len/rate;
}
let rap=null;
function startRap(seat,onset){
 stopRap();
 const recorded=[80,96,112,128,144].reduce((a,b)=>Math.abs(a-bpm)<Math.abs(b-bpm)?a:b);
 const [offset,len]=voiceIndex[profiles[seat]+'/rap'+recorded];
 rap=playVoice(seat,atlas,onset,offset,len,bpm/recorded);
}
function stopRap(){
 if(!rap)return;
 rap.vol.gain.setTargetAtTime(.0001,ac.currentTime,.003);rap.source.stop(ac.currentTime+.016);rap=null;
}
function synth(f,end,at,len,vol,wave='sine',bus=drums){
  const osc=ac.createOscillator(),amp=ac.createGain();osc.type=wave;
  osc.frequency.setValueAtTime(f,at);osc.frequency.exponentialRampToValueAtTime(end,at+len);
  amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(vol,at+.005);
  amp.gain.exponentialRampToValueAtTime(.0001,at+len);osc.connect(amp).connect(bus);
  osc.start(at);osc.stop(at+len+.012);osc.onended=()=>{osc.disconnect();amp.disconnect()};
}
function percussion(at,len,frequency,gain){
  const s=ac.createBufferSource(),filter=ac.createBiquadFilter(),amp=ac.createGain();
  s.buffer=noiseBuffer;filter.type='highpass';filter.frequency.value=frequency;
  amp.gain.setValueAtTime(gain,at);amp.gain.exponentialRampToValueAtTime(.0001,at+len);
  s.connect(filter).connect(amp).connect(drums);s.start(at);s.stop(at+len);
  s.onended=()=>{s.disconnect();amp.disconnect();filter.disconnect()};
}
function groove(eighth,at){
  const e=eighth%8,bar=Math.floor(eighth/8),root=[110,87.31,130.81,98][bar%4];
  const down=e%2===0;
  percussion(at,down?.035:.048,6400,down?.105:.066);
  if(e===0||e===4){synth(131,40,at,.16,.42);synth(root,root,at+.012,.21,.13,'triangle')}
  if(e===2||e===6){percussion(at,.12,1150,.24);synth(205,155,at,.075,.13,'triangle')}
  if(g.combo>=4&&(e===2||e===6)){
    const heat=floorLevel(g.combo);percussion(at,.045,1700,.016*heat);
    if(heat>=2)percussion(at+.012,.035,2200,.012*heat);
  }
  if(e===7){synth(root*2,root*2,at,.10,.052,'triangle')}
}
function successSound(perfect,complete,at){
  const root=complete?659.25:perfect?783.99:523.25;
  synth(root,root,at,.095,.095,'sine',mix);
  if(perfect||complete)synth(root*1.5,root*1.5,at+.036,.14,.075,'sine',mix);
  if(complete)synth(root*2,root*2,at+.10,.23,.085,'triangle',mix);
}

// A short, quiet rising cheer sits between the player's syllables at the two loudest stages.
function cheer(heat,time){
 if(heat<3)return;
 const voices=heat===4?5:3;
 for(let i=0;i<voices;i++){
  const start=time+i*.026,base=290+i*37;
  synth(base,base*1.6,start,.17,.018,'sine',drums);
  synth(base*1.6,base*1.18,start+.15,.24,.012,'sine',drums);
 }
 percussion(time+.09,.19,1250,.045);
}
