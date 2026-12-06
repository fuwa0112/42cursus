const G=Game42,P=Pulse,$=x=>document.getElementById(x);let a=null,muted=true,rec={runs:0,best:0,core:0,rncp:0},modal=null;const key='ace42_encore_v1';try{let x=JSON.parse(localStorage.getItem(key)||'null');if(x){a=x.a;rec=x.rec||rec;muted=x.muted!==false;}}catch{}const fmt=n=>Math.round(n||0).toLocaleString('ja-JP');const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));function save(){try{localStorage.setItem(key,JSON.stringify({a,rec,muted}));}catch{}}
let audio;
function note(hz, seconds, wave='sine', amplitude=.045, delay=0, endHz=hz) {
  if (muted) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + delay;
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(hz,t);
    oscillator.frequency.exponentialRampToValueAtTime(endHz,t + seconds);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(amplitude,t + .006);
    gain.gain.exponentialRampToValueAtTime(.0001,t + seconds);
    oscillator.connect(gain); gain.connect(audio.destination);
    oscillator.start(t); oscillator.stop(t + seconds + .01);
  } catch { /* Sound is optional on browsers without Web Audio. */ }
}
function sound(type) {
  if (type === 'tokyo') {
    [659,523,784,659,988].forEach((f,i) => note(f,.105,'triangle',.045,i*.10));
    return;
  }
  if (type === 'drop') return note(145,.31,'triangle',.081,0,34);
  if (type === 'stamp') { note(160,.12,'triangle',.08,0,62); return note(760,.09,'sine',.035,.07); }
  if (type === 'mail') { note(530,.12); return note(795,.18,'sine',.04,.09); }
  if (type === 'key') return note(180,.045,'square',.025);
  const tones = {rainbow:[330,440,554,659,880,1109,1319],clear:[392,523,659,784,1047],gold:[440,660,880],silver:[440,587],fail:[300,210]};
  (tones[type] || [520]).forEach((f,i) => note(f,.16,'sine',.045,i*.075));
}
function lockSound(gain, stop) {
  note(240 + 54 * stop,.058,'triangle',gain ? .067 : .039,0,70);
  if (gain > 0) note(370 + stop*95,.105,'sine',.039,.035);
  if (gain >= 20) sound(gain >= 40 ? 'rainbow' : 'gold');
}
const labels={code:'コーディング',review:'レビュー',social:'コミュ力',debug:'デバッグ'},colors={code:'#83b8ff',review:'#b4a4ff',social:'#ffbb80',debug:'#80f3ce'};const tierNames={blue:'BLUE',green:'GREEN',red:'RED',gold:'GOLD',rainbow:'RAINBOW',event:'EVENT'};
const skillRanks=[[150,'SS'],[120,'S'],[100,'A'],[80,'B'],[60,'C'],[45,'D'],[30,'E'],[0,'F']];
function skillRank(v){return skillRanks.find(([min])=>v>=min)?.[1]||'F';}
function gradeMarkup(v){let rank=skillRank(v);return `<span class="skill-grade grade-${rank}" aria-label="能力ランク ${rank}">${rank}</span>`;}
function statCards(s,l) {
  const gains = l?.gains || {};
  const total = Object.values(s.stats).reduce((x,y) => x+y,0);
  const gain = Object.values(gains).reduce((x,y) => x+y,0);
  const cards = Object.entries(s.stats).map(([skill,value]) => {
    const n = gains[skill] || 0;
    return `<div class="stat ${ArcadeReels.gainTier(n)}" data-skill="${skill}" style="--skill:${colors[skill]}">
      <div class="stat-top"><div class="name">${labels[skill]}</div>
      <div class="reeltotal"><b>${value}</b>${gradeMarkup(value)}</div></div>
      <div class="reelwindow" role="img" aria-label="${ArcadeReels.labelsForGain(n)}" data-gain="${n}">${ArcadeReels.resting(n)}</div></div>`;
  }).join('');
  return `<section class="reelcab"><div class="reelhead"><div class="overall"><span>総合力</span>
    <strong id="overallValue">${fmt(total)}</strong><small id="overallGain">+${gain}</small></div>
    <div class="reel-cut" hidden role="status"><strong></strong><small></small></div>
    <b class="tier ${l?.rarity || 'blue'}">${l ? (l.revival ? '再始動！' : tierNames[l.rarity] || 'RESULT') : 'READY'}</b></div><div class="stats">${cards}</div></section>`;
}
function rankValue(s){let avg=Object.values(s.stats).reduce((a,b)=>a+b,0);let p=s.piscineResult;return s.rncp?32000+s.rncp.stage*3000+Math.min(999,s.rncp.progress)*3+avg+s.rncp.bh*.3:s.core?10000+s.core.rank*2500+s.core.progress*4+avg+s.core.bh*.4:p?(p.pass?9000:3000)+p.exam*10+p.review*4+p.social*4+avg:s.turns*200+avg*3;}
function piscineValue(s){let p=s.piscineResult,sum=Object.values(s.stats).reduce((a,b)=>a+b,0);return p?(p.pass?10000:0)+p.exam*10+p.review*4+p.social*4+(p.total??sum):sum*3+(s.exams.at(-1)?.score||0)*2;}
function position(s){let d=globalThis.Rank42;if(!d)return null;let w=d.world[Math.min(a.sequence,d.world.length-1)],v=rankValue(s);let high=w.filter(x=>x>v).length;let rank=Math.max(1,Math.min(d.n,Math.round(high/w.length*(d.n-1))+1));let peers=d.pisc[Math.min(7,s.turns)];let local=1+peers.filter(x=>x>piscineValue(s)).length;return {rank,n:d.n,local,percent:Math.max(.01,rank/d.n*100)};}
function ranking(s){let r=position(s);if(!r)return '';let delta=a.last?.previousRank!=null?a.last.previousRank-r.rank:0;return `<section class="ranking"><div class="rankcell"><span>仮想総合順位</span><strong>${fmt(r.rank)}<small> / ${fmt(r.n)} 位</small></strong><div class="ranksub">上位 ${r.percent.toFixed(1)}% ${delta?`<b class="${delta>0?'up':'down'}">${delta>0?'↑':'↓'} ${fmt(Math.abs(delta))}</b>`:''}</div></div><div class="rankcell"><span>${s.piscineResult?'Piscine 最終順位':'Piscine 同期内順位'}</span><strong>${r.local}<small> / 200 位</small></strong><div class="ranksub">${s.piscineResult?'最終結果':'現在の成長・Exam'}</div></div></section>`;}
function eventCard(l){if(!l?.event||l.medal||l.event.correct!==undefined)return '';let e=l.event;return `<div class="encounter ${e.title==='LIFESAVER'?'lifesaver':''}"><b>${esc(e.title)}</b><span>${esc(e.text)}</span></div>`;}
function stageBar(s){let i=s.phase==='piscine'?0:s.phase==='core'?1:s.rncp?.stage>=3?3:2;return `<div class="stages">${['PISCINE','CORE','LEVEL 7','LEVEL 8'].map((n,k)=>`<div class="stage ${k===i?'current':k<i?'done':''}">${k<i?'✓ ':''}${n}</div>`).join('')}</div>`;}
function projectStrip(p){if(!p)return '';let row=(label,v,total,prefix)=>`<div class="task-row"><div class="task-label"><b>${label}</b><span>${Math.floor(v)} / ${total}</span></div><div class="task-tiles">${Array.from({length:total},(_,i)=>`<span class="${i<Math.floor(v)?'complete':i===Math.floor(v)?'active':''}" title="${prefix}${String(i).padStart(2,'0')}">${String(i).padStart(2,'0')}</span>`).join('')}</div></div>`;let b=p.bsq;return `<div class="pisc-projects"><div class="task-heading"><b>課題の進捗</b><span>合格した課題</span></div>${row('Shell',p.shell,2,'Shell')}${row('C',p.c,14,'C')}<div class="bsq-status"><b>BSQ</b><span class="${b?.pass?'complete':''}">${b?b.pass?'✓ 合格':b.attempted?'未完成':'見送り':'最終週に解放'}</span></div></div>`;}
function circleMap(s,expanded){let c=s.core;if(!c)return '';let status=(i,n,j,len)=>{if(i<c.rank)return ['complete','✓'];if(i>c.rank)return ['locked','–'];if(n.startsWith('@'))return ['locked','選択'];if(c.lastReview?.name===n&&!c.lastReview.pass)return ['failed','再審査'];let v=c.progress/c.goal*len;return [v>=j+1?'ready':v>=j?'active':'locked',v>=j+1?'審査待ち':v>=j?'実装中':'–'];};let rows=G.CIRCLES.map((_,i)=>{let tasks=G.circleTasks(s,i);return `<div class="circle-row ${i===c.rank?'current-circle':''}"><span class="circle-num">${i}</span><div class="circle-tasks">${tasks.map((n,j)=>{let [st,lab]=status(i,n,j,tasks.length);let label=n.startsWith('@')?G.ROUTES[n.slice(1)].join(' / '):n;return `<span class="circle-task ${st}"><b>${esc(label)}</b><small>${lab}</small></span>`}).join('')}</div></div>`;}).join('');return `<details class="circle-map" ${expanded?'open':''}><summary>Common Core · サークル進捗 <b>${Math.min(c.rank,G.CORE_COUNT)} / ${G.CORE_COUNT}</b></summary>${rows}<p>各サークルはまとめて最終レビュー。緑は突破済み。</p></details>`;}
function advancedMap(s,expanded){let c=s.rncp;if(!c)return '';let t=G.ADVANCED[c.track];if(!t)return '<div class="track-note">専攻を選択してAdvancedへ</div>';return `<details class="circle-map" ${expanded?'open':''}><summary>${esc(t.name)} <b>${c.stage} / 5</b></summary>${G.advancedTasks(s).map((n,i)=>`<div class="circle-row ${i===c.stage?'current-circle':''}"><span class="circle-num">${i<3?'7':'8'}</span><div class="circle-tasks"><span class="circle-task ${i<c.stage?'complete':i===c.stage?'active':'locked'}"><b>${esc(i===1&&!c.secondProject?n+' / '+G.ADV_ALTERNATES[c.track]:n)}</b><small>${i<c.stage?'✓':i===c.stage?'挑戦中':'–'}</small></span></div></div>`).join('')}</details>`;}
function hero(s){let p=s.phase==='piscine',c=s.phase==='core',x=p?null:c?s.core:s.rncp;let lv8=!p&&!c&&x.stage>=3;let n=p?7:c?G.CORE_COUNT:lv8?2:3,cur=p?s.turns:c?x.rank:lv8?x.stage-3:x.stage;let day=p?Math.min(28,s.turns*4):null;let danger=x&&x.bh<=30;return `<section class="arena"><div class="hero-line"><div><div class="stageLabel">${p?'PISCINE':c?'COMMON CORE':lv8?'RNCP LEVEL 8':'RNCP LEVEL 7'}</div><div class="bigNum">${p?String(day).padStart(2,'0'):c?'CIRCLE '+Math.min(x.rank,G.CORE_COUNT-1):`${cur} / ${n}`}${p?'<small> / 28 DAY</small>':''}</div></div>${p?`<div class="hero-side"><span>直近 Exam</span><b>${s.exams.at(-1)?.score??'–'}<small> 点</small></b></div>`:`<div class="deadline ${danger?'danger':''}"><span>BH 残り</span><b>${Math.max(0,x.bh)}<small>日</small></b><span class="bh-turns">標準育成なら あと約${Math.max(0,Math.ceil(x.bh/(c?19:21)))}回</span></div>`}</div><div class="project">${p?s.pending?.type==='transition'?'Piscine 合格！':'Piscine 28日間の挑戦':esc(c?(x.rank>=G.CORE_COUNT?'ALL CLEARED':G.circleTasks(s,x.rank).filter(n=>!n.startsWith('@')).join(' · ')):x.stage>=5?'ALL CLEARED':G.projectName(s,x.stage,'rncp'))}</div><div class="track">${Array.from({length:n},(_,i)=>`<i class="${i<cur?'on':i===cur?'next':''}"></i>`).join('')}</div>${p?projectStrip(s.projects):`<div class="progress-line"><div class="meter"><div style="width:${cur>=n?100:clamp(x.progress/x.goal*100,0,100)}%"></div></div><b>${cur>=n?'CLEAR':Math.min(100,Math.round(x.progress/x.goal*100))+'%'}</b></div>`}${!p?(c?circleMap(s,false):advancedMap(s,false)):''}<div class="energy-line"><span>体力</span><div class="meter"><div style="width:${s.energy}%"></div></div><span>${s.energy}%</span></div></section>`;}
function reward(s,l){if(!l)return `<div class="reward"><span class="rankTag">READY</span><div><strong>最初の4日間へ</strong><p>「4日間 進める」で最初のリールが回ります。</p></div></div>`;let fail=l.review?.pass===false||l.milestone&&['PISCINE FAILED','BLACK HOLE'].includes(l.milestone)||/FAILED/.test(l.title||'');let cls=fail?'fail':l.rarity==='rainbow'?'rainbow':l.milestone||l.rankUp?'clear':l.rarity||'normal';let title=l.overdrive?'RUSH OVERDRIVE！':l.milestone==='PISCINE PASS'?'PISCINE 合格！':l.milestone==='COMMON CORE CLEAR'?'COMMON CORE 修了！':l.milestone|| (l.rankUp?'CIRCLE CLEAR！':l.rarity==='rainbow'?'虹覚醒！':l.rarity==='gold'?'GOLDEN BREAKTHROUGH':l.rarity==='red'?'大成功！':l.rarity==='green'?'練習が実を結んだ':l.action==='rest'?'今日は早めに切り上げた':l.title||'成長成功');let d=l.event?.correct!==undefined?(l.event.correct?'正解！ ':'不正解：')+l.event.text:l.exam?`${l.exam.final?'FINAL':'WEEKLY'} EXAM ${l.exam.score}点`:l.action==='rest'?'休息して体力回復':l.review?(l.review.pass?'次のステージへ':'修正して再挑戦'):l.milestone?'新しいステージが開いた':l.event?.text||'';if(!d&&!l.action&&l.detail)d=l.detail;if(l.score>0&&!d)d=`+${fmt(l.score)} pts`;if(l.event?.correct!==undefined){title=l.event.correct?'正解！':'不正解…';cls=l.event.correct?'clear':'fail';}return `<div class="reward ${cls}" role="status"><span class="rankTag">${fail?'FAIL':l.rarity==='rainbow'?'RAINBOW':l.rankUp||l.milestone?'CLEAR':l.rarity==='event'?'EVENT':(l.rarity||'NORMAL').toUpperCase()}</span><div><strong>${esc(title)}</strong><p>${esc(d)}</p></div></div>`;}
function control(s){let d=P.decision(a);if(d)return `<div class="event choice-${esc(d.type)}"><h2>${esc(d.title)}</h2><p>${esc(d.desc)}</p><div class="choices ${d.type==='quiz'?'quiz-choices':''}">${d.options.map((o,i)=>`<button data-choice="${o[0]}"><span class="choice-letter">${String.fromCharCode(65+i)}</span><div><b>${esc(o[1])}</b><small>${esc(o[2])}</small></div><span class="choice-arrow">›</span></button>`).join('')}</div></div>`;let label=s.pending?.type==='transition'?'COMMON CORE へ進む':s.pending?.type==='transitionRNCP'?'RNCP Level 7 へ':s.pending?.type==='transition8'?'Level 8 へ挑戦':s.phase==='piscine'?'4日間 進める':'課題を進める';let sub=s.pending?'NEXT STAGE':s.phase==='piscine'?'4日分の成長':'次の課題に挑む';let bridge=s.pending&&['transition','transitionRNCP','transition8'].includes(s.pending.type)?`<div class="stage-bridge"><span>STAGE CLEARED</span><b>${s.pending.type==='transition'?'Piscine 合格 · 新しい仲間と本課程へ':s.pending.type==='transitionRNCP'?'Common Core 修了 · Alumni 達成':'RNCP Level 7 達成 · 次の挑戦へ'}</b></div>`:'';return `${bridge}<div class="control"><button class="press ${s.awakening?'awake':''}" data-ui="press">${label}<small>${sub}</small></button></div>`;}
function home() {
  return `<div class="intro"><div class="mark">42 CAMPUS ARCADE</div><h1>42分の1</h1><h2>PISCINE RUSH / ENCORE</h2>
    <p>初日は、隣の席に声をかけるところから。<br>28日後、あなたにはどんな通知が届く？</p>
    <label class="campus-start">スタート校舎 <select id="startCampus"><option value="42 Tokyo">42 Tokyo</option><option value="">おまかせ（10校から抽選）</option></select></label>
    <button class="press" data-ui="start">START<small>新しい42人生を始める</small></button>
    <details class="rehearsal"><summary>演出を試す</summary><div><button data-demo="reels">能力リール</button><button data-demo="rush">Rushの大当たり</button><button data-demo="exam">東京の初Exam</button><button data-demo="review">レビュー評価票</button><button data-demo="letter">合格通知</button></div></details>
    <div class="goals"><span>STAGE 01<b>Piscine</b></span><span>STAGE 02<b>Core</b></span><span>STAGE 03–04<b>RNCP 7 / 8</b></span></div>
    <p style="font-size:12px">最高スコア ${fmt(rec.best)} ／ 挑戦 ${rec.runs}回</p></div>`;
}
function medalSlip(l) {
  if (!l?.medal) return '';
  return `<aside class="medal-slip" role="status"><i aria-hidden="true">42</i><div><small>称号獲得</small><strong>${esc(l.medal)}</strong><p>${esc(l.detail)}</p></div></aside>`;
}
function game(s){return `<div class="topline"><strong>${esc(s.campus)} <span class="setting setting-${s.setting}">設定 <b>${s.setting}</b> / 6</span></strong><span class="score">SCORE <b>${fmt(s.score)}</b></span></div>${statCards(s,a.last)}${medalSlip(a.last)}${control(s)}${stageBar(s)}${hero(s)}${ranking(s)}${s.awakening?`<div class="awake-banner">虹覚醒中 <b>残り ${s.awakening}回</b></div>`:''}${a.last?.medal ? '' : reward(s,a.last)}${a.last?.review?.pass===false&&a.last.review.reason?`<div class="fail-reason"><b>${esc(a.last.review.name)} · 要修正</b><span>${esc(a.last.review.reason)}</span></div>`:''}${eventCard(a.last)}<details class="log"><summary>プレイ記録</summary><ul>${s.log.map(l=>`<li>${esc(l.day)} · ${esc(l.text)}</li>`).join('')}</ul></details>`;}
function baseCareer(s){let tier=s.rncp?.stage>=5?4:s.rncp?.stage>=3?3:s.core?.rank>=G.CORE_COUNT?2:s.piscineResult?.pass?1:0;let skill=Object.entries(s.stats).sort((a,b)=>b[1]-a[1])[0][0];const base=[['別の専門学校へ進学','独学を続けWeb制作会社へ就職','一般企業のITサポート職へ','地元企業の事務職からDX担当へ','大学で情報工学を学び直す','以前の職場に戻り、プログラミングを続ける'],['中小IT企業の開発職へ','受託開発会社へ就職','社内SEとしてシステム改善','独学で資格を取得しITインフラ職へ','フリーランスとして小さな案件からスタート','スタートアップのQAエンジニアへ'],['Web系IT企業のソフトウェアエンジニアに','外資系IT企業の開発チームへ','SaaSスタートアップに就職','仲間と起業し業務支援サービスを開発','大手企業の社内開発部門へ','42の仲間と共同制作を続ける'],['AIスタートアップのMLエンジニアへ','クラウド企業のシステムアーキテクトへ','海外の開発拠点でテックリードに','セキュリティ企業の専門エンジニアへ','共同創業者としてプロダクトを立ち上げる','大手IT企業の研究開発部門へ'],['国際的な研究チームで研究開発に従事','AI研究開発のリードエンジニアへ','研究開発型スタートアップを創業','分散システムの専門家として海外で活躍','大学と企業の共同研究プロジェクトへ','技術責任者として新規事業を立ち上げる']][tier];const special={code:['ゲーム開発会社のプログラマーに','バックエンド開発の専門職へ'],review:['品質保証・テスト自動化の専門職へ','技術教育サービスの教材開発者へ'],social:['プロダクト開発のプロジェクトマネージャーへ','チームで小さなIT企業を創業'],debug:['障害解析・インフラ運用の専門職へ','セキュリティ診断の専門職へ']}[skill];const joke=['校舎の近くで42時間営業のカフェを開く','Norminetteの愚痴を語る人気配信者に','謎のターミナル専門バーを開業','世界各地の校舎を巡る旅系YouTuberに','猫専用のコードレビューサービスを創業'];let x=(s.seed^Math.imul(s.score+1,0x9e3779b1))>>>0;x^=x>>>16;x=Math.imul(x,0x7feb352d)>>>0;x^=x>>>15;let u=(x>>>0)/4294967296;let track=G.ADVANCED[s.rncp?.track];let pool=u<.10?joke:track&&u<.82?track.jobs:[...base,...special];return {title:pool[Math.floor(((x>>>0)%65521)/65521*pool.length)],tier,skill};}
function career(s){return Encore42.future(a,baseCareer(s));}
function medals(){const list=Encore42.honors(a);return list.length?'<div class="medals"><h2>この人生で獲得した称号</h2>'+list.map(([name,why])=>'<div><b>'+esc(name)+'</b><small>'+esc(why)+'</small></div>').join('')+'</div>':'';}
function failureReason(s){if(s.piscineResult&&!s.piscineResult.pass){const p=s.piscineResult, criteria=G.admissionCriteria(s), bonus=p.projectBonus||0;
  const missing=[['最終Exam',criteria.exam-p.exam-bonus],['レビュー力',criteria.peer-p.review-bonus],['コミュ力',criteria.peer-p.social-bonus]].filter(([,gap])=>gap>0);
  return '合格ラインまで、'+missing.map(([skill,gap])=>skill+'があと'+gap+'点').join('、')+'でした。';}if(s.core&&s.core.rank<G.CORE_COUNT)return `${G.circleTasks(s,s.core.rank).filter(n=>!n.startsWith('@')).join('・')||'Circle '+s.core.rank}まで進んだが、期限までに残りの課題を完了できなかった。`;if(s.rncp&&s.rncp.stage<5)return s.rncp.stage<3?'Common Coreを修了し、Alumniに。Level 7への挑戦はここまで。':'Level 7を達成。Level 8の挑戦はここまで。';return '全ステージを突破した。';}
function journey(s){let out=[['START',s.campus+' でPiscine開始']];for(let j of a.journey||[]){if(j.bsq)out.push(['BSQ',j.bsq.pass?'BSQ 合格':j.bsq.attempted?'BSQ 未完成':'試験対策を優先']);if(j.exam!==null&&j.exam!==undefined)out.push(['EXAM',`Final Exam ${j.exam}点`]);if(j.event==='REVIEW QUESTION')out.push(['QUIZ',j.correct?'レビュワーの質問に正解':'レビュワーの質問に不正解']);if(j.milestone==='PISCINE PASS')out.push(['PISCINE','合格・Common Coreへ']);else if(j.milestone==='PISCINE FAILED')out.push(['PISCINE','不合格']);if(j.review){let r=j.review;out.push([r.phase==='core'?'CORE':'RNCP',`${r.name||G.projectName(s,r.index,r.phase)} — ${r.pass?'合格':'差し戻し：'+(r.reason||'要修正')}`]);}if(j.event&&['HACKATHON','LIFESAVER','PEER MENTOR','DEBUG MIRACLE','TECH TALK','CAMPUS MEETUP','BUG BASH'].includes(j.event))out.push(['EVENT',({HACKATHON:'ハッカソン参加',LIFESAVER:'Lifesaverで期限延長','PEER MENTOR':'先輩との勉強会','DEBUG MIRACLE':'仲間とバグを解決','TECH TALK':'LT会に参加','CAMPUS MEETUP':'他校舎交流','BUG BASH':'バグ探し大会'})[j.event]]);if(j.milestone==='COMMON CORE CLEAR')out.push(['CORE','Common Core修了 · Alumni']);if(j.milestone==='RNCP LEVEL 7')out.push(['RNCP','Level 7達成']);if(j.milestone==='RNCP LEVEL 8')out.push(['RNCP','Level 8達成']);}if(s.core&&s.core.rank<G.CORE_COUNT)out.push(['END','Black Hole：本課程の期限到達']);else if(s.rncp&&s.rncp.stage<5)out.push(['END',s.rncp.stage>=3?'Level 8挑戦終了 · Level 7達成済み':'Level 7挑戦終了 · Alumni']);if(s.rncp?.track)out.push(['TRACK',G.ADVANCED[s.rncp.track].name+(s.rncp.secondProject?' · '+s.rncp.secondProject:'')]);out.push(['NEXT',career(s).title]);return out;}
function end(s){let job=career(s),ok=job.tier>=2,r=position(s),path=journey(s);let title=job.tier===4?'ALUMNI · LEVEL 8':job.tier===3?'ALUMNI · LEVEL 7':ok?'ALUMNI':s.piscineResult?.pass?'BLACK HOLE 到達':'PISCINE 不合格';let badges=['Piscine','Common Core','RNCP 7','RNCP 8'];let passed=[!!s.piscineResult?.pass,ok,job.tier>=3,job.tier>=4];return `<section class="ending legacy-result"><div class="stageLabel">YOUR 42 LIFE</div><h1 class="end-title ${ok?'win':''}">${title}</h1><p class="end-reason">${esc(failureReason(s))}</p><div class="career-card"><span>数年後 · 架空のエンディング</span><h2>${esc(job.title)}</h2><p>${job.reason?esc(job.reason)+" · ":""}最も高い能力：${labels[job.skill]}${s.rncp?.track?' · 専攻：'+esc(G.ADVANCED[s.rncp.track].name)+(s.rncp.secondProject?' / '+esc(s.rncp.secondProject):''):''}</p></div>${medals()}<div class="end-badges">${badges.map((x,i)=>`<div class="${passed[i]?'earned':''}"><b>${passed[i]?'✓':'—'}</b>${x}</div>`).join('')}</div><div class="result-metrics"><div><span>最終スコア</span><strong>${fmt(s.score)}</strong></div><div><span>仮想総合順位</span><strong>${r?fmt(r.rank):'–'}<small> / ${r?fmt(r.n):'–'}</small></strong></div><div><span>Piscine同期</span><strong>${r?.local??'–'}<small> / 200</small></strong></div><div><span>レビュー差し戻し</span><strong>${(s.core?.failed||0)+(s.rncp?.failed||0)}<small> 回</small></strong></div></div><div class="end-overall"><span>最終総合力</span><strong>${fmt(Object.values(s.stats).reduce((x,y)=>x+y,0))}</strong></div><div class="end-statrow">${Object.entries(s.stats).map(([k,v])=>`<div><span>${labels[k]}</span><b>${v}</b>${gradeMarkup(v)}</div>`).join('')}</div>${projectStrip(s.piscineResult?.projects)}${circleMap(s,true)}${advancedMap(s,true)}<div class="result-path"><h2>あなたが歩んだ道</h2><ol>${path.map(x=>`<li><span>${esc(x[0])}</span>${esc(x[1])}</li>`).join('')}</ol></div><p class="result-note">設定 ${s.setting} / 6 · Final Exam ${s.piscineResult?.exam??'–'}点 · 虹覚醒 ${s.rainbows}回 · 進路・資格・順位はゲーム内の架空の結果です。</p>${a.ticket?'<button data-ui="record">'+(a.recorded?'戦績に登録済み':'この結果を自分の戦績に登録')+'</button>':''}<button class="press" data-ui="start">もう一度挑戦<small>NEW LIFE</small></button><button class="tools back-home" data-ui="home">タイトルへ戻る</button></section>`;}
function draw(){let s=a?.s;$('app').innerHTML=trial?trialView():!s?home():s.phase==='end'?end(s):game(s);$('sound').textContent=muted?'音 OFF':'音 ON';$('overlay').innerHTML=modal?`<div class="veil" role="dialog" aria-modal="true"><div class="dialog"><h2>${modal==='reset'?'挑戦を終了しますか？':'遊び方'}</h2>${modal==='reset'?'<p>今回の途中経過を削除します。最高記録は残ります。</p><button data-ui="confirmReset">終了する</button><button class="cancel" data-ui="close">戻る</button>':'<p>「4日間 進める」を押すと4本のリールが回ります。窓の数字が今回の上昇量、能力名の横の数字とランクが現在の実力です。小さな出目から順に止まります。もう一度タップすると結果をすぐに表示できます。</p><p>Piscineは28日間。週末のRushはチームで進め、声がかかった回は担当を選べます。大成功すると次の2回は確変です。最終週はBSQに挑むか、試験対策に時間を使うかを決めましょう。入学審査では最終Exam、レビュー力、コミュ力に加え、課題の進み具合も評価されます。</p><p>Common Coreではレビューで差し戻されても、Black Hole（提出期限）までは再提出できます。残り日数を見ながら進めましょう。修了後は専攻と課題を選び、RNCPに挑みます。</p><details><summary>ランクと抽選のしくみ</summary><p>能力ランクはFから始まり、30でE、45でD、60でC、80でB、100でA、120でS、150でSSです。総合力は4能力の合計です。</p><p>素質は開始時に設定1〜6から同じ確率で決まります。設定が高いほど伸びやすく、金・虹を引く確率も上がります。順位は架空の2万プレイと同期199人との比較です。合否・進路・資格はゲーム内の結果です。</p></details><button data-ui="close">閉じる</button>'}</div></div>`:'';}
function step(choice){if(scene||stopRoll)return;try{let before=a.s.phase,previousRank=position(a.s)?.rank;P.press(a,choice);if(a.ticket)(a.inputs??=[]).push(choice??null);a.last.previousRank=previousRank;if(before!=='end'&&a.s.phase==='end'){rec.runs++;rec.best=Math.max(rec.best,a.s.score);rec.core+=+(a.s.core?.rank>=G.CORE_COUNT);rec.rncp+=+(a.s.rncp?.stage>=3);}save();spinReels(a.last);}catch(e){console.error(e);alert(e.message);}}
let starting = false, scene = null, stopRoll = null, trial = false, trialLanded = false;
let fast = false, trialTrigger = '', campusChoice = '42 Tokyo';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
try { fast = localStorage.getItem('ace42_tempo') === '1'; } catch {}
function updateTempo() {
  $('tempo').textContent = fast ? '演出 短縮' : '演出 通常';
  $('tempo').setAttribute('aria-pressed',String(fast));
  $('sound').setAttribute('aria-pressed',String(!muted));
  if ($('startCampus')) $('startCampus').value = campusChoice;
}
function focusPlay() {
  const selector = trial ? '[data-demo="reels"]' : a ? '.choices button,.press,[data-ui="home"]' : '[data-ui="start"]';
  $('app').querySelector(selector)?.focus({preventScroll:true});
}
function present(pages, complete) {
  if (!pages.length) { complete(); return; }
  document.querySelector('.shell').inert = true;
  scene = CampusStage.play($('cinema'),pages,{
    compact:fast || motion.matches, sound, done() {
      scene = null;
      document.querySelector('.shell').inert = false;
      complete();
    }
  });
}
function playSequence(l) {
  present(CampusStage.frames(a.s,l), () => {
    draw(); updateTempo(); focusPlay();
    if (l.medal) sound('gold');
  });
}
function startRoll(l,stats,done) {
  const cabinet = $('app').querySelector('.reelcab');
  if (cabinet.getBoundingClientRect().top < -18) cabinet.scrollIntoView({block:'start',behavior:'instant'});
  const control = $('app').querySelector('.press,.choices,.demo-actions');
  if (control?.matches('.press')) control.innerHTML = 'リール回転中<small>タップで停止結果を表示</small>';
  else if (control) control.innerHTML = '<button data-ui="skipRoll">停止結果を表示</button>';
  stopRoll = ArcadeReels.play(cabinet,l,stats,{
    compact: fast || motion.matches, reduced: motion.matches, tone:lockSound, grade:skillRank,
    labels,
    done() { stopRoll = null; done(); }
  });
}
function spinReels(l) {
  if ((!l.action && !l.medal) || l.action === 'quiz') { playSequence(l); return; }
  startRoll(l,a.s.stats,() => playSequence(l));
}
const trialStats = {code:32,review:27,social:19,debug:24};
const trialSpins = [
  {gains:{code:0,review:3,social:0,debug:42},rarity:'rainbow'},
  {gains:{code:24,review:1,social:13,debug:6},rarity:'gold',revival:'code'},
  {gains:{code:4,review:32,social:8,debug:17},rarity:'gold'}
];
let trialIndex = 0;
function trialTotal() {
  const gains=trialSpins[trialIndex].gains;
  return Object.fromEntries(Object.entries(trialStats).map(([skill,v])=>[skill,v+gains[skill]]));
}
function trialView() {
  return '<div class="demo-head"><div><small>試し打ち</small><h1>能力リール</h1></div><button data-ui="leaveTrial">' + (a ? 'プレイに戻る' : 'タイトルへ戻る') + '</button></div>' +
    statCards({stats:trialLanded ? trialTotal() : trialStats},trialLanded ? trialSpins[trialIndex] : null) +
    '<div class="demo-actions"><button data-demo="reels">もう一度回す</button></div>';
}
function openDemo(type) {
  trialTrigger = type;
  if (type === 'reels') {
    trialIndex = trial ? (trialIndex+1)%trialSpins.length : 0;
    trial = true; trialLanded = false; draw();
    startRoll(trialSpins[trialIndex],trialTotal(),() => { trialLanded = true; draw(); focusPlay(); });
    return;
  }
  let pages;
  if (type === 'rush') pages = CampusStage.rushFrames('RUSH 00',true);
  if (type === 'exam') pages = CampusStage.examFrames({day:8,final:false,score:64},'42 Tokyo');
  if (type === 'review') pages = CampusStage.reviewFrames({review:{phase:'core',index:0,name:'Libft',pass:false,reason:'空文字を渡すと戻り値が変わる。境界値をもう一度確認しよう。',bhAfter:38}});
  if (type === 'letter') pages = CampusStage.admissionFrames({campus:'42 Tokyo',piscineResult:{pass:true,exam:86}});
  if (pages) present(pages,restoreTrialFocus);
}
function restoreTrialFocus() {
  if (location.hash==='#reels') {
    try { history.replaceState(null,'',location.pathname+location.search); } catch {}
  }
  const box = document.querySelector('.rehearsal');
  if (box) { box.open = true; box.querySelector('[data-demo="'+trialTrigger+'"]')?.focus({preventScroll:true}); }
  else focusPlay();
}
async function startLife(button) {
  if (starting) return;
  starting = true; button.disabled = true;
  const campus = campusChoice || null;
  try {
    const ticket = globalThis.AceAccount ? await AceAccount.open(campus) : null;
    a = P.create(ticket?.seed,ticket ? ticket.campus : campus,ticket ? ticket.rules_version ?? 1 : 2);
    if (ticket) { a.ticket = ticket.id; a.inputs = []; }
    save(); draw(); updateTempo(); focusPlay(); sound('silver');
  } catch (error) { button.disabled = false; alert(error.message); }
  finally { starting = false; }
}
document.addEventListener('change', event => {
  if (event.target.id === 'startCampus') campusChoice = event.target.value;
});
document.addEventListener('click', async event => {
  const b = event.target.closest('button');
  if (!b) return;
  const u = b.dataset.ui;
  if (scene) {
    if (u === 'skipCinema') scene.finish();
    else if (u === 'sceneNext') scene.next();
    return;
  }
  if (stopRoll) {
    if (u === 'leaveTrial' && trial) { stopRoll(); trial = false; draw(); restoreTrialFocus(); }
    else if (u === 'press' || u === 'skipRoll') stopRoll();
    return;
  }
  if (starting) return;
  if (b.dataset.demo) { openDemo(b.dataset.demo); return; }
  if (b.dataset.choice !== undefined) { step(b.dataset.choice); return; }
  if (u === 'start') { await startLife(b); return; }
  if (u === 'press') { step(); return; }
  if (u === 'leaveTrial') { trial = false; draw(); updateTempo(); restoreTrialFocus(); return; }
  if (u === 'record') {
    if (!a.ticket || a.recorded) return;
    b.disabled = true;
    try { await AceAccount.finish(a.ticket,a.inputs); a.recorded = true; save(); draw(); }
    catch (err) { b.disabled = false; alert(err.message); }
    return;
  }
  if (u === 'tempo') {
    fast = !fast;
    try { localStorage.setItem('ace42_tempo',fast?'1':'0'); } catch {}
    updateTempo(); return;
  }
  if (u === 'sound') {
    muted = !muted; save();
    $('sound').textContent = muted ? '音 OFF' : '音 ON'; updateTempo();
    if (!muted) sound('silver');
    return;
  }
  if (u === 'help' || u === 'reset') modal = u;
  else if (u === 'close') modal = null;
  else if (u === 'home' || u === 'confirmReset') { a = null; trial = false; modal = null; save(); }
  else return;
  draw(); updateTempo();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (scene) scene.finish();
    else if (stopRoll) stopRoll();
    else if (modal) { modal = null; draw(); updateTempo(); }
    return;
  }
  if (event.code === 'Space' && !event.repeat && event.target === document.body &&
      a && a.s.phase !== 'end' && !scene && !stopRoll && !modal && !P.decision(a)) {
    event.preventDefault(); step();
  }
});
draw(); updateTempo();
if (location.hash === '#reels') openDemo('reels');
