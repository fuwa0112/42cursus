// All branching uses the existing seeded game state. Visual effects never draw from it.
(function(root){
  const stories = [
    {id:'norm', title:'Norminette、あと1行', text:'「あと1行だけ長い」とNorminette。隣の同期が「じゃあ空行を……あ、そこにはなかった」。二人で関数を読み直す。', options:[
      ['split','役割ごとに関数を分ける','コード＋2','code','分割職人','入力を読む部分を切り出した。今度は関数名だけで説明できる。'],
      ['pair','隣の席に説明してみる','レビュー＋2','review','人間Norminette','説明の途中で、そもそも要らないループが見つかった。']]},
    {id:'vim', title:'クラスタに「Vimから出られない」の声', text:'隣で同期がEscを何度も押している。「編集は終わったんだけど、ここからどう閉じるの？」', options:[
      ['keys','Esc → :wq を一緒に打つ','コミュ＋2','social','クラスタの救急隊','無事に保存して終了。同期は付箋に大きく「まずEsc」と書いた。'],
      ['map','モードを紙に描いて渡す','レビュー＋2','review','モードの案内人','翌日、その紙がモニター三台の横に貼られていた。']]},
    {id:'duck',title:'アヒルに説明してみた',text:'「ここで次の文字に進んで……」と机のアヒルに説明して、手が止まった。空文字を渡したときも、先に進んでしまう。',options:[
      ['trace','最小の入力で再現する','デバッグ＋2','debug','アヒルの通訳','空文字を渡すと一発で再現した。アヒルは今回も黙って聞いていた。'],
      ['share','見落としていた条件を同期に話す','コミュ＋2','social','クラスタ放送局','同じところで詰まっていた二人が、アヒルごと話を聞きにきた。']]},
    {id:'make',title:'「僕の環境では通ります」',text:'自分の端末ではテストが通る。同期が同じコードをビルドすると、最初のテストで落ちた。',options:[
      ['clean','最初からビルドし直す','デバッグ＋2','debug','再ビルド職人','自分の端末でも make re を試すと同じエラーが出た。昨日のビルドだけが通っていた。'],
      ['deps','Makefileの依存関係を追う','コード＋2','code','依存関係の探偵','ヘッダを直したのに古いオブジェクトが残っていた。依存関係を書き足すと再現しなくなった。']]},
    {id:'mini',title:'exitしたのに、まだminishell',text:'exit を打った仲間が「まだシェルにいる」と首をかしげる。今いるのは、何代目のシェルだ？',options:[
      ['pid','PIDを並べて家系図を描く','デバッグ＋2','debug','プロセス家系図職人','シェルの中で、もう一回シェルを起動していた。親のPIDに矢印を引くと出口が見えた。'],
      ['explain','二人で親と子の動きを実演する','レビュー＋2','review','fork 劇団座長','子プロセス役が「終了！」と言うまで、親役は律儀に椅子で待った。']]},
    {id:'leak',title:'freeし忘れたのは誰だ',text:'普通の入力ではリーク0。ファイル名を間違えたときだけ、数バイトが解放されずに残る。',options:[
      ['map','確保と解放を線で結ぶ','コード＋2','code','メモリの帳簿係','対応するfreeが一つ足りない。ファイルを開けなかったときのreturnの手前だった。'],
      ['teach','仲間と終了経路を一つずつ試す','コミュ＋2','social','深夜のペアデバッガ','二人で異常系を順に試すと、解放を飛ばして戻る分岐が一つ見つかった。']]},
    {id:'newline',title:'出力は同じに見えるのに',text:'画面の二行を見比べても違いがわからない。同期が「いちばん最後、改行ある？」と聞いてきた。',options:[
      ['bytes','最後の1バイトを確かめる','デバッグ＋2','debug','改行鑑定士','表示を16進数に変えたら、末尾の0aが片方にだけあった。'],
      ['compare','二人で期待値を書き出す','レビュー＋2','review','差分の目利き','期待する出力を一文字ずつ書いて、ようやく違いを説明できた。']]},
    {id:'seat',title:'クラスタで待ち合わせ',text:'「いつもの席にいるよ」と連絡が来た。見回すと、思い浮かべた席には知らない人が座っている。',options:[
      ['locate','席の番号を聞いて会いに行く','コミュ＋2','social','待ち合わせ上手','列と席の番号を聞くと、二列先で同期が手を振っていた。'],
      ['note','自分の席からの道順を送る','レビュー＋2','review','クラスタの案内係','道順を三行にまとめた。次のレビューは時間ぴったりに始まった。']]},
    {id:'coffee',title:'コーヒーが冷めるまで',text:'同じバグを一時間追っている。飲み物を取りに立ったら、隣の同期も同じ顔で立ち上がった。',options:[
      ['talk','歩きながら症状を話す','コミュ＋2','social','休憩室の相談役','一往復するうちに、二人とも次に試すことが決まった。'],
      ['input','いちばん短い再現例を作る','デバッグ＋2','debug','再現名人','席に戻って入力を一文字にした。ようやくブレークポイントが役に立った。']]},
    {id:'fresh',title:'レビュー用の端末を借りた',text:'自分の端末なら一発で起動する。まっさらな端末で試すと、最初のコマンドで止まった。',options:[
      ['build','ビルドの手順を洗い直す','コード＋2','code','初回ビルドの番人','足りなかった依存関係を追加した。今度は隣の端末でも起動した。'],
      ['readme','初めて読む同期に手順を渡す','レビュー＋2','review','READMEの編集長','同期が迷ったところを一行書き足した。次の人は質問せずに起動できた。']]}
  ];
  const weeks=[
    ['Rush 00','高さ3、幅1の長方形。紙に描いた出力例が、三人で二通りに分かれた。提出前に何を担当する？'],
    ['Rush 01','「この方向からはビルが3棟見える」。端のヒントを頼りに、三人で盤面を埋めていく。どこを担当する？'],
    ['Rush 02','42はちゃんと「forty two」。ところが0を渡したら何も出てこない。提出までにどこを担当する？']
  ];
  function find(a){
    const s=a.s;if(s.pending)return null;
    const slot=s.phase==='piscine'&&s.turns===1?'early':s.phase==='piscine'&&s.turns===5?'late':s.phase==='core'&&s.core.rank===1?'core1':s.phase==='core'&&s.core.rank===3?'core3':null;
    if(!slot||a.seen['campus-'+slot])return null;
    if (s.season) {
      const pool = s.phase==='piscine' ? [0,1,2,6,7] : [3,4,5,8,9];
      const plannedSlot = s.phase==='piscine' ? s.season.piscineSlot : s.season.coreSlot;
      if (slot!==plannedSlot) return null;
      const index = pool[s.phase==='piscine' ? s.season.piscineStory : s.season.coreStory];
      return campusChoice(stories[index],slot,index);
    }
    const idx=(s.projectSeed>>>0)%3;
    const index=slot==='early'?idx:slot==='late'?((a.encounters?.find(x=>x.slot==='early')?.index??idx)+1+idx%2)%3:slot==='core1'?3+idx:3+(((a.encounters?.find(x=>x.slot==='core1')?.index??(3+idx))-3+1+idx%2)%3);
    return campusChoice(stories[index],slot,index);
  }
  function campusChoice(e,slot,index) {
    return {id:'campus-'+slot,type:'campus',slot,index,title:e.title,desc:e.text,options:e.options.map(o=>o.slice(0,3))};
  }
  function resolve(a,d,key){
    const e=stories[d.index],o=e.options.find(x=>x[0]===key);
    if(!o)throw Error('選択肢が無効です');
    a.s.stats[o[3]]+=2;
    const memory={slot:d.slot,index:d.index,title:e.title,medal:o[4],text:o[5],skill:o[3]};
    (a.encounters??=[]).push(memory);
    a.s.log.unshift({day:a.s.phase==='core'?'R'+a.s.core.rank:'D'+a.s.turns*4,text:o[4]+'：'+o[5],kind:'gold'});
    return {title:o[4],detail:o[5],rarity:'event',medal:o[4],event:{title:e.title,text:o[5]+'　'+o[2]}};
  }
  function honors(a){
    const s=a.s,items=(a.encounters||[]).map(e=>[e.medal,e.text]);
    if(s.projects.bsq?.pass)items.push(['最大正方形の目撃者','最終週にBSQを完成させた。']);
    if(a.rushChain>=2)items.push(['週末のエース','週末Rushで2回以上オーバードライブを発動。']);
    if(s.core?.reviewHistory?.some((r,i,arr)=>r.pass&&arr.slice(0,i).some(x=>!x.pass&&x.name===r.name)))items.push(['差し戻しの先へ','一度指摘を受けた課題のレビューに合格。']);
    if(s.lifesavers)items.push(['事象の地平線からの帰還','BH寸前でLifesaverを発動。']);
    if(s.rncp?.stage>=5)items.push(['クラスタの伝説','RNCP Level 8まで到達。']);
    return items;
  }
  function future(a,base){
    const last=a.encounters?.at(-1),s=a.s;
    if(!last||s.rncp?.track)return base;
    const took=s.core?.routes||{};
    const choices={code:'開発環境を整えるツールエンジニアへ',review:'新人エンジニアの育成を任される技術メンターへ',social:'クラスタで出会った仲間と開発スタジオを設立',debug:'不具合の再現が得意なQAエンジニアへ'};
    return {...base,title:took.render==='miniRT'&&last.skill==='debug'?'光線一本から原因を追うレンダリングエンジニアへ':took.server==='webserv'&&last.skill==='code'?'自作HTTPサーバーをきっかけに基盤開発へ':choices[last.skill],reason:'称号「'+last.medal+'」につながった行動から'};
  }
  const api={find,resolve,weeks,honors,future};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.Encore42=api;
})(globalThis);
