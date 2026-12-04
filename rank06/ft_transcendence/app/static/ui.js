const $ = s => document.querySelector(s);
const main = $('#main');
const escape = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = (hash, label, cls='btn') => '<a class="'+cls+'" href="#'+hash+'">'+escape(label)+'</a>';
const button = (act, label, val='', cls='') => '<button type="button" data-act="'+act+'" data-value="'+escape(val)+'" class="'+cls+'">'+escape(label)+'</button>';
const title = (en,ja) => '<span class="eyebrow">'+en+'</span><h1>'+ja+'</h1>';
const resultName = {win:'勝利',loss:'敗北',draw:'引き分け'};
const when = t => new Date(t*1000).toLocaleString('ja-JP');
const avatar = p => '<img class="face" width="47" height="47" alt="" src="'+(p.avatar?'/api/people/'+p.id+'/avatar?v='+avatarVersion:'/avatar.svg')+'">';
const who = p => avatar(p)+link('person/'+p.id,p.name,'')+'<span class="pill">'+(p.online?'オンライン':'オフライン')+'</span>';
let conf, me, socket, retry, noticeTimer, avatarVersion=Date.now(), generation=0, redirect='home', selected='*', room, roomOffset=0;
let registration=false, hintTurn='', lastSocketEvent=0, roomRevision=0;
const route = () => (location.hash.slice(1)||'home').split('/');
function notice(msg) {
  $('#notice').textContent=msg; clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('#notice').textContent='',4500);
}
async function api(path,body) {
  const opts = body===undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};
  const res=await fetch('/api/'+path,opts);
  const data=await res.json();
  if (!res.ok) throw Error(typeof data.detail==='string'?data.detail:'入力内容を確認してください');
  return data;
}
function cities() {
  return '<label class="field">出発校舎<select id="campus">'+[['*','対象校舎から抽選'],...conf.campuses.map(c=>[c,c])].map(([v,l])=>'<option value="'+escape(v)+'" '+(v===selected?'selected':'')+'>'+escape(l)+'</option>').join('')+'</select></label>';
}
function home(){return '<section class="panel"><h1>Campus Rush</h1><p>5夜のクラスタで、仲間の一手を読もう。</p><div class="actions">'+link('arena','対戦ロビー')+' <a class="btn alt" href="/">ソロ育成へ</a></div></section>';}
function authView() {
  return `
    <div class="panel formbox">${title('PLAYER ACCOUNT',registration?'新規登録':'ログイン')}
      <form id="authForm" class="stack section">${(registration?'<label>プレイヤー名<input name="name" minlength="2" maxlength="24" required autocomplete="nickname" placeholder="例：campus42"></label>':'')}
        <label>メールアドレス
          <input type="email" name="email" maxlength="254" required autocomplete="email">
        </label>
        <label>パスワード（10〜128文字）
          <input type="password" name="password" minlength="10" maxlength="128" required autocomplete="${(registration?'new-password':'current-password')}">
        </label>
        <button>${(registration?'登録して進む':'ログインする')}</button>
      </form>
      <div class="actions">${button('switchAuth',registration?'ログインに切り替え':'アカウントを作成','','alt')}</div>
    </div>
  `;
}
function feedback(s) {
  return s?'<div class="feedback"><b>'+(s.correct===undefined?'解説':s.correct?'正解 +100':'不正解')+'　'+escape(s.answer)+'</b><div>'+escape(s.detail)+'</div></div>':'';
}
function question(card,turn,action,locked=false,choice=null) {
  const id=route().join('/')+'-'+turn;
  return `
    <span class="eyebrow">${escape(card.chapter)}</span>
    <h2 class="question">${escape(card.question)}</h2>
    <div class="answers">${card.options.map((o,i)=>'<button type="button" class="answer '+(choice===i?'selected':'')+'" data-act="'+action+'" data-turn="'+turn+'" data-value="'+i+'" '+(locked?'disabled':'')+'><b>'+String.fromCharCode(65+i)+'</b>'+escape(o)+'</button>').join('')}</div>
    <details data-hint="${escape(id)}" ${(hintTurn===id?'open':'')}>
      <summary>ヒントを見る（無料）</summary>
      <p>${escape(card.hint)}</p>
    </details>
  `;
}
function archive(a) {
  let m=a.mine;
  const blocks=[[m.wins,'勝利'],[m.losses,'敗北'],[m.draws,'引き分け'],[m.rank?'#'+m.rank:'—','順位']];
  return `
    ${title('LOGBOOK','戦績')}
    <div class="row section">${blocks.map(([n,l])=>'<div class="panel"><div class="metric">'+n+'</div>'+l+'</div>').join('')}</div>
    <div class="grid section">
      <section class="panel">
        <h2>進行と実績</h2>
        <p>Lv. ${(1+Math.floor(m.xp/500))} ／ 累計 ${m.xp} XP</p>
        <progress class="track" value="${m.xp%500}" max="500" aria-label="次のレベル">
        </progress>
        <p>次のレベルまで ${(500-m.xp%500)} XP</p>
        <ul>
          <li>初陣：${(m.games?'達成':'対戦を1回完了')}</li>
          <li>初勝利：${(m.wins?'達成':'単独首位を1回')}</li>
          <li>常連：${(m.games>=5?'達成':m.games+' / 5試合')}</li>
        </ul>
      </section>
      <section class="panel">
        <h2>ランキング</h2>
        <small>勝利数、次に累計得点で順位を決定</small>
        <ol>${a.board.map(p=>'<li>'+escape(p.name)+' ／ '+p.wins+'勝・'+p.xp+' XP</li>').join('')}
        </ol>${(!a.board.length?'最初の対戦を完了すると掲載されます。':'')}
      </section>
    </div>
    <section class="panel section">
      <h2>対戦履歴を検索</h2>
      <form id="historyForm" class="grid">
        <label>対戦相手の名前
          <input name="q" maxlength="24">
        </label>
        <label>結果
          <select name="result">
            <option value="all">すべて</option>
            <option value="win">勝利</option>
            <option value="loss">敗北</option>
            <option value="draw">引き分け</option>
          </select>
        </label>
        <label>並び順
          <select name="sort">
            <option value="recent">新しい順</option>
            <option value="oldest">古い順</option>
            <option value="score">得点が高い順</option>
          </select>
        </label>
        <label>1ページの件数
          <select name="size">
            <option value="5">5</option>
            <option value="1">1</option>
            <option value="10">10</option>
          </select>
        </label>
        <button>履歴を検索</button>
      </form>
      <div id="historyResults" aria-live="polite"></div>
    </section>
    <section class="panel section">
      <h2>人生の記録</h2>
      <ul class="list">${a.solo.map(s=>'<li><b>'+escape(s.ending)+'</b>　'+escape(s.campus)+' ／ '+s.score+'点　'+when(s.created)+'</li>').join('')}</ul>${a.solo.length?'':'ログインして育成を開始し、最終画面で記録すると表示されます。'}
    </section>
  `;
}
let historyRevision=0;
async function listHistory(page=1) {
  const form=$('#historyForm');
  if(!form) return;
  const revision=++historyRevision;
  const params=new URLSearchParams(new FormData(form));
  params.set('page',String(page));
  const h=await api('history?'+params);
  const box=$('#historyResults');
  if(!box||revision!==historyRevision) return;
  const rows=h.items.map(r=>`<li><b>${resultName[r.outcome]}</b>　vs ${escape(r.opponents.join('・'))}
    ／ ${r.score}点　<small>${when(r.created)}</small></li>`);
  box.innerHTML=`<p class="section">${h.count} 件 ／ ${h.page}・${h.pages} ページ</p>
    <ul class="list">${rows.join('')}</ul>
    ${h.count?'':'条件に合う対戦はありません。'}
    <div class="actions">${h.page>1?button('historyPage','前のページ',h.page-1,'alt'):''}
    ${h.page<h.pages?button('historyPage','次のページ',h.page+1,'alt'):''}</div>`;
}
function lobby(a) {
  return `
    ${title('ARENA / MATCHMAKING','対戦ロビー')}
    <div class="grid section">
      <section class="panel">
        <h2>ルームを作る</h2>
        <p>ホストは2〜4人が揃ったら開始できます。5つの夜に、3つの仕事から行き先を選びます。各仕事の点を集まった人数で等分し、合計点で競います。同率首位は引き分け。時間内に選ばないと0点です。</p>${cities()}
        <div class="actions">${(a.active?link('room/'+a.active,'参加中のルームへ'):button('createRoom','ルームを作成'))}</div>
      </section>
      <section class="panel">
        <h2>ルーム一覧</h2>
        <ul class="list">${a.rooms.map(r=>'<li><b>'+escape(r.host)+'</b> ／ '+escape(r.campus)+'<br><small>'+r.n+' / 4人 · '+(r.status==='lobby'?'待機中':'対戦中')+' · '+escape(r.code)+'</small><div class="actions">'+link('room/'+r.code,r.status==='lobby'?'開く':'対戦を見る','btn alt')+'</div></li>').join('')}
        </ul>${(!a.rooms.length?'<p>開いているルームはありません。</p>':'')}
      </section>
    </div>
  `;
}
function roomView(r) {
  room=r; roomOffset=r.now*1000-Date.now();
  const board='<section class="panel"><h2>プレイヤー</h2><ul class="list">'+r.players.map(p=>'<li class="split"><b>'+escape(p.name)+(p.id===me.id?'（あなた）':'')+'</b><span>'+p.score+'点　'+(p.outcome?resultName[p.outcome]:r.status==='play'&&p.answered?'選択済み':'')+'</span></li>').join('')+'</ul></section>';
  let body='';
  if(r.status==='lobby') body='<h2>開始を待っています</h2><p>別端末で対戦ロビーからこの部屋を開くか、現在のURLを共有してください。</p><div class="actions">'+(!r.member&&r.players.length<4?button('roomAction','対戦に参加','join'):'')+(me.id===r.host&&r.players.length>=2?button('roomAction','対戦開始','start'):'')+(r.member?button('roomAction','退出','leave','alt'):'')+'</div>';
  else if(r.status==='done') body='<h2>'+(!r.member?'対戦終了':({win:'あなたの勝利！',draw:'首位で引き分け',loss:'今回は敗北でした'}[r.players.find(p=>p.id===me.id).outcome]))+'</h2><p>5ラウンドが終了しました。</p>'+link('stats','戦績を見る')+' '+link('arena','ロビーへ','btn alt');
  else if(r.version===3) {
    const card=r.card,locked=r.status!=='play'||!r.member||r.mine!==null;
    const choices=card.options.map((label,i)=>`<button class="answer ${r.mine===i?'selected':''}" data-act="duelAnswer" data-turn="${r.step}" data-value="${i}" ${locked?'disabled':''}>${escape(label)} <b>${card.pools[i]}点を分配</b></button>`).join('');
    body=`<div class="split"><span class="pill">${r.member?'対戦':'観戦'} ／ ${r.step+1} / ${r.total}</span><span class="pill" id="countdown"></span></div>
     <section class="section"><p class="date-line">${escape(card.chapter)}</p><h2>${escape(r.campus)}の夕方</h2>
     ${r.echo&&r.status==='play'?`<p class="muted">${escape(r.echo)}</p>`:''}
     <p>${escape(card.question)}</p><div class="answers">${choices}</div>
     ${r.status==='reveal'?`<div class="feedback"><b>${escape(r.last.answer)}</b><p>${escape(r.last.detail)}</p></div>`:r.mine!==null?'行き先を記録しました。':''}</section>`;
  }
  else body='<div class="split"><span class="pill">'+(r.member?'対戦':'観戦')+' ／ '+(r.step+1)+' / '+r.total+'</span><span class="pill" id="countdown"></span></div><div class="section">'+question(r.card,r.step,'duelAnswer',r.status!=='play'||!r.member||r.mine!==null,r.mine)+'</div>'+(r.status==='reveal'?feedback(r.last):r.member&&r.mine!==null?'<p>回答を受け付けました。ほかの参加者を待っています。</p>':'');
  return '<div class="narrow stack"><div class="split">'+title('ARENA / '+escape(r.code),escape(r.campus)+' 対戦室')+'<small id="connection"></small></div><section class="panel">'+body+'</section>'+board+'</div>';
}
function tick() {
  if($('#countdown')&&room) $('#countdown').textContent=(room.status==='reveal'?'次へ ':'残り ')+Math.max(0,Math.ceil((room.deadline*1000-Date.now()-roomOffset)/1000))+'秒';
  if($('#connection')) $('#connection').textContent=socket?.readyState===1?'ライブ接続中':'接続を復元中…';
}
setInterval(tick,300);
function peopleList(items) {
  return `
    <ul class="list">${items.map(p=>'<li><div class="row">'+who(p)+'</div><div class="actions">'+(p.relation==='friend'?link('chat/'+p.id,'メッセージ','btn alt')+button('friend','フレンド解除',p.id+'/remove','alt'):p.relation==='received'?button('friend','承認',p.id+'/accept')+button('friend','辞退',p.id+'/remove','alt'):p.relation==='sent'?button('friend','申請を取り消す',p.id+'/remove','alt'):button('friend','フレンド申請',p.id+'/request','alt'))+'</div></li>').join('')}
    </ul>${(!items.length?'該当するプレイヤーはいません。':'')}
  `;
}
function profile(p,edit) {
  return `
    <div class="narrow stack">${title('PLAYER PROFILE',edit?'マイプロフィール':escape(p.name))}
      <section class="panel">
        <div class="row">${who(p)}</div>
        <p class="section wrap">${escape(p.bio||'自己紹介はまだありません。')}</p>
      </section>${(edit?'<section class="panel stack"><form id="profileForm" class="stack"><label>プレイヤー名<input name="name" maxlength="24" minlength="2" required value="'+escape(p.name)+'"></label><label>自己紹介<textarea name="bio" maxlength="160">'+escape(p.bio)+'</textarea></label><button>プロフィールを保存</button></form><form id="avatarForm" class="stack"><label>アバター（PNG・JPEG・WebP、256 KiB以下）<input name="file" type="file" required accept="image/png,image/jpeg,image/webp"></label><button class="alt">画像を保存</button></form>'+button('clearAvatar','初期アバターに戻す','','alt')+button('logout','ログアウト','','alt')+'</section>':link('people','フレンド一覧へ','btn alt'))}
    </div>
  `;
}
const policy={
  privacy:'<h1>プライバシーポリシー</h1><p>運営者は、このURLを提供したプロジェクトチームです。一人用ゲームの途中経過・選択・自己ベストは、このブラウザに保存します。端末から消すにはブラウザのサイトデータを削除してください。</p><p>登録メールとソルト付きパスワードハッシュは認証に使います。ログインCookieの有効期間は7日間です。他の利用者には表示名、プロフィール、アバター、オンライン状態、対戦ランキングが表示されます。メールは公開しません。</p><p>ログインして育成を始めると、サーバーは開始日時と抽選用の数値を保存します。終了画面で記録を選ぶと選択の履歴を送信して再計算し、校舎・結末・得点をアカウントに保存します。対戦の参加者・各夜の行動と得点、フレンド関係、DMもサーバーに保存します。DMの閲覧は画面上では当事者に限られます。運営者は保存領域を管理します。</p><p>校舎と成長・合否はゲーム内の設定です。42 APIへの接続や外部広告・アクセス解析はありません。サーバー上の記録は運営者による削除または環境廃棄まで保持します。削除の希望は、このURLを案内した運営チームに表示名を添えてご連絡ください。</p>',
  terms:'<h1>利用規約</h1><p>「42分の1」は42の課題制作のための非公式学習ゲームです。成績・合否・所属や実在の学生について証明するものではありません。</p><p>本人が使えるメールと、このサービス専用のパスワードで登録してください。表示名、画像、紹介文、メッセージに第三者の個人情報や権利を侵害する内容を投稿しないでください。嫌がらせや対戦の妨害を禁止します。</p><p>対戦の判定はサーバーの締切と得点に従います。途中で切断しても試合は進行し、同じアカウントから復帰できます。運営チームは評価・保守・不正対応のために運用を停止し、記録を削除することがあります。連絡はこの環境を提供したチームにお願いします。</p>'
};
async function refreshPeople() {
  const q=$('#search')?.value||'';
  const items=await api('people?q='+encodeURIComponent(q));
  if($('#directory')&&($('#search')?.value||'')===q) $('#directory').innerHTML=peopleList(items);
}
async function refreshChat(id) {
  const rows=await api('chat/'+id);
  if(route().join('/')!=='chat/'+id||!$('#messages'))return;
  $('#messages').innerHTML=rows.map(m=>'<div class="msg '+(m.sender===me.id?'mine':'')+'"><small>'+when(m.created)+'</small><br>'+escape(m.body)+'</div>').join('')||'最初のメッセージを送りましょう。';
  $('#messages').scrollTop=$('#messages').scrollHeight;
}
async function render() {
  const seq=++generation;
  const [page,id]=route();
  if(!me&&!['home','auth','terms','privacy'].includes(page)) {
    redirect=route().join('/'); location.hash='auth'; return;
  }
  document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+page?'page':'false'));
  $('#account').textContent=me?me.name:'ログイン'; $('#account').href=me?'#profile':'#auth';
  let html;
  if(page==='home') html=home();
  else if(page==='auth') {if(me){location.hash='profile';return;} html=authView();}
  else if(policy[page]&&Object.hasOwn(policy,page)) html='<article class="panel narrow stack">'+policy[page]+'</article>';
  else if(page==='arena') html=lobby(await api('arena'));
  else if(page==='room') {
    const rev=++roomRevision, r=await api('arena/'+encodeURIComponent(id)); if(rev!==roomRevision||seq!==generation)return;
    html=roomView(r);
  } else if(page==='people') html='<div class="narrow stack">'+title('COMMUNITY','フレンド')+'<section class="panel stack"><form id="searchForm" class="stack"><label>名前で検索<input id="search" maxlength="24" placeholder="プレイヤー名"></label><button>検索</button></form><div id="directory">'+peopleList(await api('people'))+'</div></section></div>';
  else if(page==='person'||page==='profile') html=profile(await api('people/'+(page==='profile'?me.id:encodeURIComponent(id))),page==='profile');
  else if(page==='stats') html=archive(await api('stats'));
  else if(page==='chat') {
    const p=await api('people/'+encodeURIComponent(id));
    html='<div class="narrow stack">'+title('DIRECT MESSAGE',escape(p.name))+'<section class="panel"><div id="messages" class="chatbox" aria-live="polite"></div><form id="chatForm" class="stack section"><label>メッセージ<input name="body" required maxlength="500"></label><button>送信</button></form></section></div>';
  } else {location.hash='home';return;}
  if(seq!==generation)return;
  main.innerHTML=html; tick();
  if(page==='chat')await refreshChat(id);
  if(page==='stats')await listHistory();
}
function safe(fn){Promise.resolve().then(fn).catch(e=>notice(e.message));}
function connect(){
  if(!me||socket&&[0,1].includes(socket.readyState))return;
  const ws=new WebSocket(new URL('/ws', location.href).href.replace(/^http/, 'ws')); socket=ws;
  ws.onmessage=event=>{
    if(socket!==ws)return;
    const e=JSON.parse(event.data), [p,id]=route(), full=e.type==='refresh';
    lastSocketEvent=Date.now();
    if(e.type==='heartbeat')return;
    if(p==='room'&&(full||e.type==='arena'&&id===e.code))safe(render);
    if(p==='arena'&&(full||e.type==='arena'))safe(render);
    if(p==='people'&&(full||e.type==='people'))safe(refreshPeople);
    if(p==='chat'&&(full||e.type==='chat'))safe(()=>refreshChat(id));
  };
  ws.onclose=()=>{if(socket!==ws)return;socket=null;if(me)retry=setTimeout(()=>safe(async()=>{
    const session=await api('me');
    if(!session.user){me=null;location.hash='auth';await render();return;}
    connect();
  }),900);};
}
async function setMe(){
  me=(await api('me')).user;
  if(me)connect();
}
document.addEventListener('toggle',e=>{const hint=e.target.dataset?.hint;if(hint&&e.target.isConnected)hintTurn=e.target.open?hint:'';},true);
document.addEventListener('change',e=>{if(e.target.id==='campus')selected=e.target.value;});
document.addEventListener('click',e=>{
  if(e.target.closest('.skip')){e.preventDefault();main.focus();return;}
  const b=e.target.closest('[data-act]'); if(!b||b.disabled)return;
  const act=b.dataset.act,v=b.dataset.value; b.disabled=true;
  safe(async()=>{try{
    if(act==='historyPage')await listHistory(Number(v));
    if(act==='switchAuth'){registration=!registration;await render();}
    if(act==='createRoom'){const r=await api('arena',{campus:selected});location.hash='room/'+r.code;}
    if(act==='roomAction'){await api('arena/'+route()[1]+'/'+v,{});if(v==='leave')location.hash='arena';else await render();}
    if(act==='duelAnswer'){await api('arena/'+route()[1]+'/answer',{turn:Number(b.dataset.turn),choice:Number(v)});await render();}
    if(act==='friend'){const [uid,action]=v.split('/');await api('friends/'+uid,{action});await refreshPeople();}
    if(act==='clearAvatar'){await api('avatar',{data:''});avatarVersion=Date.now();await render();}
    if(act==='logout'){await api('logout',{});me=null;redirect='home';clearTimeout(retry);const old=socket;socket=null;old?.close();location.hash='home';}
  } finally{if(b.isConnected)b.disabled=false;}});
});
document.addEventListener('submit',e=>{
  e.preventDefault();const form=e.target,btn=form.querySelector('button');if(btn.disabled)return;btn.disabled=true;
  safe(async()=>{try{
    const data=Object.fromEntries(new FormData(form));
    if(data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))throw Error('有効なメールアドレスを入力してください');
    if(data.name&&!/^[\p{L}\p{N}_-]{2,24}$/u.test(data.name))throw Error('名前は文字・数字・ハイフン・アンダースコアで2〜24文字です');
    if(form.id==='authForm'){
      await api(registration?'register':'login',data);await setMe();registration=false;
      const dest=redirect;redirect='home';location.hash=dest;await render();
    } else if(form.id==='profileForm'){
      await api('profile',data);await setMe();notice('プロフィールを保存しました');await render();
    } else if(form.id==='avatarForm'){
      const f=data.file;if(f.size>262144||!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error('256 KiB以下のPNG・JPEG・WebPを選んでください');
      const bitmap=await createImageBitmap(f);
      const ok=bitmap.width<=4096&&bitmap.height<=4096&&bitmap.width*bitmap.height<=8000000;
      bitmap.close();if(!ok)throw Error('画像の縦横を小さくしてください');
      const raw=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(f);});
      await api('avatar',{data:raw}); avatarVersion=Date.now();notice('アバターを更新しました');await render();
    } else if(form.id==='historyForm')await listHistory();
    else if(form.id==='searchForm')await refreshPeople();
    else if(form.id==='chatForm'){if(!data.body.trim())throw Error('本文を入力してください');const id=route()[1];await api('chat/'+id,{body:data.body.trim()});form.reset();await refreshChat(id);}
  }finally{if(btn.isConnected)btn.disabled=false;}});
});
addEventListener('hashchange',()=>{main.focus({preventScroll:true});window.scrollTo(0,0);safe(render);});
addEventListener('online',connect);
setInterval(()=>{if(me&&!socket)connect();else if(socket?.readyState===1&&lastSocketEvent&&Date.now()-lastSocketEvent>55000)socket.close();},5000);
safe(async()=>{conf=await api('config');await setMe();await render();});
