/* 42分の1: interactive strategy simulation. No personal data or external API. */
(function(root,factory){
  const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;root.Game42=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION='11.0';
const CAMPUS=['42 Tokyo','42 Paris','42 Seoul','42 Lisboa','42 Berlin','42 Barcelona','42 Bangkok','42 Abu Dhabi','42 Kuala Lumpur','42 Porto'];
const SKILLS={code:{name:'コーディング力',short:'CODE',emoji:'⌘',sub:'Exam・実装'},review:{name:'レビュー力',short:'REVIEW',emoji:'◎',sub:'Peer評価'},social:{name:'コミュ力',short:'SOCIAL',emoji:'✦',sub:'Rush・チーム'},debug:{name:'デバッグ力',short:'DEBUG',emoji:'◇',sub:'問題解決'}};
const TRAIN={code:{name:'C課題を一気に進める',desc:'コーディング力を大きく伸ばす。デバッグ力も上昇',secondary:'debug'},review:{name:'Peer評価を回す',desc:'レビュー力を伸ばす。コミュ力も上昇',secondary:'social'},social:{name:'仲間と学ぶ',desc:'コミュ力を伸ばす。レビュー力も上昇',secondary:'review'},debug:{name:'バグと徹底的に戦う',desc:'デバッグ力を伸ばす。コーディング力も上昇',secondary:'code'}};
const CORE_PROJECTS=['Libft','ft_printf / get_next_line / Born2beroot','push_swap / 選択課題','philosophers / minishell','NetPractice / CPP / 描画','CPP / Inception / サーバー','ft_transcendence'];
const RNCP_PROJECTS=['Advanced Project I','Advanced Team Project II','Level 7 / Final Review','Research & Architecture','Level 8 / Final Defense'];
const CORE_COUNT=7;
const CIRCLES=[['Libft'],['ft_printf','get_next_line','Born2beroot'],['push_swap','@ipc','@graphics'],['philosophers','minishell'],['NetPractice','CPP00–04','@render'],['CPP05–09','Inception','@server'],['ft_transcendence']];
const ROUTES={ipc:['pipex','minitalk'],graphics:['so_long','fract-ol','FdF'],render:['cub3d','miniRT'],server:['ft_irc','webserv']};
const ADVANCED={ai:{name:'AI・データサイエンス',projects:['ft_linear_regression','dslr','Level 7 Jury','multilayer-perceptron','Level 8 Jury'],jobs:['AI企業のMLエンジニアに','データ分析基盤の開発職へ','医療AIスタートアップに参画','画像認識の研究開発部門へ']},cloud:{name:'クラウド・DevOps',projects:['cloud-1','Inception-of-Things','Level 7 Jury','taskmaster','Level 8 Jury'],jobs:['クラウド企業のSREに','分散システム開発チームへ','インフラ自動化の専門職に','クラウド基盤の技術責任者を目指す']},web:{name:'Web・プロダクト開発',projects:['camagru','red-tetris','Level 7 Jury','matcha','Level 8 Jury'],jobs:['SaaS企業のフルスタックエンジニアに','ゲーム配信サービスの開発職へ','仲間とWebサービスを創業','海外のプロダクト開発チームへ']},systems:{name:'低レイヤー・OS',projects:['libasm','malloc','Level 7 Jury','ft_linux','Level 8 Jury'],jobs:['OS開発チームに参加','組込みシステム企業の開発職へ','メモリ管理の研究開発部門へ','システムソフトウェアの専門職に']},security:{name:'セキュリティ',projects:['Darkly','Snowcrash','Level 7 Jury','Rainfall','Level 8 Jury'],jobs:['セキュリティ企業の診断・防御チームへ','社内セキュリティ基盤の開発職に','セキュリティ監査・品質保証職へ','セキュアなシステムの研究開発に従事']}};
const PROJECT_INFO={"Libft":{"focus":"C標準関数・境界値","fail":["ft_splitの途中確保失敗時にメモリリーク","ft_substrの境界値処理に誤り"],"q":"mallocで確保した領域が不要になったら？","options":["freeで解放する","NULL代入だけ","再確保する"],"answer":0,"why":"freeで動的確保領域を解放する。"},"ft_printf":{"focus":"可変長引数・書式","fail":["%pの出力が仕様と異なる","戻り値の出力文字数が不正"],"q":"va_startの後、引数列の使用を終えるには？","options":["va_end","free","close"],"answer":0,"why":"va_endで可変長引数リストの処理を終了する。"},"get_next_line":{"focus":"FD・バッファ管理","fail":["改行を含まない最終行で欠落","readエラー後にバッファが残る"],"q":"通常のファイルでreadが0を返すと？","options":["エラー","EOF","1バイト読み取った"],"answer":1,"why":"0はEOFを示す。"},"Born2beroot":{"focus":"VM・権限設定","fail":["sudoポリシーが未設定","SSHの設定が要件を満たさない"],"q":"sudoの主な役割は？","options":["DNSを変更","許可された権限でコマンドを実行","ファイルを圧縮"],"answer":1,"why":"sudoは許可された別ユーザーの権限でコマンドを実行する。"},"push_swap":{"focus":"操作数・整列","fail":["重複入力を拒否できない","操作数が多く評価条件を満たさない"],"q":"saの動作は？","options":["aの末尾を削除","bへpush","aの先頭2要素を交換"],"answer":2,"why":"saはaの先頭2要素を交換する。"},"pipex":{"focus":"パイプ・プロセス","fail":["不要なFDが開いたままになり終了しない","コマンド未発見時の終了コードが不正"],"q":"パイプの全書き込みFDが閉じられ、データもないとreadは？","options":["0を返す","SIGSEGV","永久に待つ"],"answer":0,"why":"読み取り側はEOFを受け取る。"},"minitalk":{"focus":"UNIXシグナル","fail":["連続信号でビットが欠落","クライアントPIDの管理が不正"],"q":"標準シグナルは同じ種類の未処理信号を常に個別にキューする？","options":["する","しない","TCPと同じ"],"answer":1,"why":"標準シグナルは同種の未処理信号がまとめられる場合がある。"},"so_long":{"focus":"2Dマップ・移動","fail":["到達不能な出口を許可してしまう","壁判定に漏れがある"],"q":"マップ上の到達可能性を調べる方法は？","options":["BFS/DFS","printfの書式","バブルソート"],"answer":0,"why":"BFSやDFSで到達可能なセルを調べられる。"},"fract-ol":{"focus":"複素数・描画","fail":["ズーム座標の変換がずれる","反復上限や発散判定が不正"],"q":"マンデルブロ集合の反復式は？","options":["z = z + 1","z = z² + c","z = c / z"],"answer":1,"why":"z²+cを反復する。"},"FdF":{"focus":"座標変換・線分描画","fail":["投影後の座標計算がずれる","斜めの線分に欠けがある"],"q":"3D点を2D画面に写す処理は？","options":["投影","ハッシュ","暗号化"],"answer":0,"why":"投影により画面上の座標を計算する。"},"philosophers":{"focus":"並行処理・mutex","fail":["フォークの取得順でデッドロック","死亡判定の共有変数にデータ競合"],"q":"共有変数への競合を防ぐために使うものは？","options":["sleepだけ","mutex","printf"],"answer":1,"why":"mutexで排他制御する。"},"minishell":{"focus":"構文解析・FD・signal","fail":["ヒアドキュメントのSIGINT処理が不正","パイプ途中のFDリーク","クォート内の変数展開が不正"],"q":"パイプの書き込み側FDが全て閉じられた場合、読み取り側は？","options":["バッファを読み切るとEOF","必ずSIGSEGV","永久に待つ"],"answer":0,"why":"全書き込みFDが閉じられ、データがなければreadは0。"},"NetPractice":{"focus":"IPv4・ルーティング","fail":["サブネットマスクが整合しない","デフォルトゲートウェイの設定が不正"],"q":"IPv4の/24でホスト部は何ビット？","options":["24","16","8"],"answer":2,"why":"32ビットから24ビットを引くと8ビット。"},"CPP00–04":{"focus":"C++基礎・クラス","fail":["基底クラスのデストラクタが非virtual","コピー時に所有資源を二重解放"],"q":"基底ポインタ経由で派生オブジェクトをdeleteする場合、基底デストラクタは？","options":["virtual","static","privateのみ"],"answer":0,"why":"virtualデストラクタにより派生側も適切に破棄される。"},"cub3d":{"focus":"レイキャスト・衝突判定","fail":["マップの閉鎖判定に漏れ","壁までの距離補正が不正"],"q":"魚眼歪みを避けるため壁の高さ計算に使う距離は？","options":["常にレイの長さ","カメラ平面に垂直な距離","画面のピクセル数"],"answer":1,"why":"視線方向に垂直な投影平面への距離を用いる。"},"miniRT":{"focus":"光線追跡・交差計算","fail":["球の交差解の選択が不正","シャドウレイの自己交差"],"q":"球とレイの交差計算は主に何を解く？","options":["一次方程式","二次方程式","SQL"],"answer":1,"why":"球の方程式にレイを代入すると二次方程式になる。"},"CPP05–09":{"focus":"例外・テンプレート・STL","fail":["例外時の資源解放が漏れる","ソート時にイテレータの有効性を誤る"],"q":"std::vectorの再確保で既存イテレータは？","options":["常に有効","無効になり得る","自動で末尾を指す"],"answer":1,"why":"再確保は既存要素へのイテレータ等を無効化する。"},"Inception":{"focus":"Docker・永続化","fail":["再起動するとDBデータが消える","サービス間接続またはTLS設定が不正"],"q":"コンテナ削除後もデータを残すには？","options":["コンテナ内の一時ファイルだけ","volumeなどの永続ストレージ","環境変数だけ"],"answer":1,"why":"volume等でコンテナの寿命とデータを分離する。"},"ft_irc":{"focus":"IRC・ソケット","fail":["切断後のチャンネル管理が不正","分割受信したコマンドを正しく処理できない"],"q":"TCPの1回のrecvでIRCの1コマンドが必ず届く？","options":["必ず届く","必ず2つ届く","保証されない"],"answer":2,"why":"TCPはバイトストリームなので境界は保証されない。"},"webserv":{"focus":"HTTP・非同期I/O・CGI","fail":["Content-Lengthに対する部分受信の処理が不正","CGIの終了・タイムアウト処理が不正","複数接続で送信バッファが混線"],"q":"non-blocking I/Oで書き込みが部分的に成功したら？","options":["残りを保持して次の書き込み機会に送る","成功分も破棄する","必ず接続を閉じる"],"answer":0,"why":"未送信分を保持し、書き込み可能時に再送する。"},"ft_transcendence":{"focus":"認証・対戦同期・必須要件","fail":["再接続で試合状態が同期されない","入力検証がサーバー側で不足","Docker起動後に一部機能が動作しない"],"q":"パスワードを保存する方法は？","options":["平文","Base64のみ","ソルト付きの専用パスワードハッシュ"],"answer":2,"why":"パスワード専用のハッシュで安全に保存する。"},"ft_linear_regression":{"focus":"線形回帰・勾配降下","fail":["特徴量のスケール処理が不適切","学習率が大きく損失が発散"],"q":"勾配降下法はどちらに更新する？","options":["損失の勾配と逆方向","常に正方向","乱数のみ"],"answer":0,"why":"損失を減らす方向へ更新する。"},"dslr":{"focus":"分類・ロジスティック回帰","fail":["テストデータが学習に混入","欠損値の処理が不適切"],"q":"二値ロジスティック回帰の出力に用いる関数は？","options":["ReLUのみ","シグモイド","sinのみ"],"answer":1,"why":"シグモイドで確率に対応する値へ変換する。"},"multilayer-perceptron":{"focus":"ニューラルネット・学習","fail":["逆伝播の勾配計算が不正","過学習の検証が不足"],"q":"逆伝播の基本となる微分法則は？","options":["連鎖律","オイラーの公式","合同式"],"answer":0,"why":"連鎖律で各層の勾配を求める。"},"cloud-1":{"focus":"クラウド・デプロイ","fail":["ネットワーク設定が不適切","再デプロイ時にデータが失われる"],"q":"秘密鍵を公開リポジトリに入れるべき？","options":["入れる","入れない","READMEに貼る"],"answer":1,"why":"認証情報は公開せず安全に管理する。"},"Inception-of-Things":{"focus":"Kubernetes・CI/CD","fail":["Pod再作成時にサービスが復旧しない","CIパイプラインが失敗"],"q":"KubernetesのDeploymentは主に何を管理する？","options":["宣言したPod群の状態","SQLの索引","ブラウザ履歴"],"answer":0,"why":"DeploymentはReplicaSetを通じてPod群を管理する。"},"taskmaster":{"focus":"プロセス管理","fail":["子プロセス再起動ルールに不整合","終了シグナルが処理できない"],"q":"終了済み子プロセスの状態を回収する関数は？","options":["malloc","waitpid","strlen"],"answer":1,"why":"waitpidで子の終了状態を回収できる。"},"camagru":{"focus":"Web・画像共有","fail":["アップロード検証が不十分","セッション管理が不正"],"q":"入力検証はどこで必要？","options":["ブラウザだけ","サーバーでも必要","CSSだけ"],"answer":1,"why":"信頼境界であるサーバー側でも検証する。"},"red-tetris":{"focus":"リアルタイムゲーム","fail":["切断時の状態更新が不正","衝突判定が同期しない"],"q":"対戦ゲームの勝敗を確定するのは原則どこ？","options":["任意のクライアント","CSS","信頼できるサーバー"],"answer":2,"why":"サーバー権威型なら不正なクライアント状態を信用しない。"},"matcha":{"focus":"Web・推薦","fail":["ユーザーのアクセス権限が不適切","検索結果の整合性が不足"],"q":"権限チェックはどこで行う？","options":["サーバー側","HTMLの非表示だけ","画像ファイル"],"answer":0,"why":"サーバー側で対象リソースへの権限を検証する。"},"libasm":{"focus":"アセンブリ・ABI","fail":["関数呼び出し規約を満たさない","戻り値・errno処理が不正"],"q":"ABIは何を規定する？","options":["画像の色","バイナリ間の呼び出し規約等","HTTPのURLだけ"],"answer":1,"why":"ABIは呼出規約やデータ表現などを定める。"},"malloc":{"focus":"メモリ管理","fail":["解放領域の管理に不整合","アラインメント要件を満たさない"],"q":"動的割当てでアラインメントが重要なのは？","options":["型やCPUの要求を満たすため","ファイル名のため","DNSのため"],"answer":0,"why":"型やアーキテクチャのアラインメント要求を満たす必要がある。"},"ft_linux":{"focus":"Linux・ビルド","fail":["起動設定の不整合","依存ライブラリが欠落"],"q":"カーネルは主に何を管理する？","options":["CSS","プロセス・メモリ・デバイス","画像の解像度"],"answer":1,"why":"OSカーネルは資源を管理する。"},"Darkly":{"focus":"Webセキュリティの理解","fail":["アクセス制御の説明が不十分","入力検証の分析に漏れ"],"q":"最小権限の原則とは？","options":["必要な権限だけを与える","全員管理者","認証を省略"],"answer":0,"why":"必要な範囲の権限だけを付与する。"},"Snowcrash":{"focus":"セキュリティ基礎","fail":["権限境界の考察が不足","監査記録の説明が不十分"],"q":"パスワードをログに残すべき？","options":["残す","残さない","公開する"],"answer":1,"why":"認証情報はログに記録しない。"},"Rainfall":{"focus":"バイナリ解析・安全性","fail":["メモリ安全性の説明が不十分","解析レポートの検証が不足"],"q":"境界外アクセスを防ぐには？","options":["境界検証を行う","警告を無視","常に大きな乱数"],"answer":0,"why":"アクセス範囲を検証する。"},"Level 7 Jury":{"focus":"成果物・技術説明","fail":["実装選択の根拠を説明できない","成果物の再現手順が不足"],"q":"技術選択を評価者に伝える際に重要なのは？","options":["トレードオフと検証結果","ライブラリ数だけ","説明なし"],"answer":0,"why":"根拠・代替案・検証結果を説明する。"},"Level 8 Jury":{"focus":"研究・最終発表","fail":["評価指標と検証方法が不明確","研究結果の限界を説明できない"],"q":"再現可能性を高めるには？","options":["結果のみ公表","条件・手順・評価指標を記録","乱数を隠す"],"answer":1,"why":"実験条件と手順を記録する。"},"Leaffliction":{"focus":"画像認識・評価指標","fail":["訓練データと検証データの分離が不適切","画像の前処理が学習時と推論時で異なる"],"q":"画像分類で未学習のテストデータを使う目的は？","options":["汎化性能を評価","学習率をゼロにする","画像の色を変える"],"answer":0,"why":"学習に使わないデータで汎化性能を評価する。"},"BADASS":{"focus":"ネットワーク・BGP","fail":["経路情報が正しく伝播しない","仮想ネットワーク間の疎通に問題"],"q":"BGPは主に何を交換するプロトコル？","options":["画像","経路情報","データベースの行"],"answer":1,"why":"BGPは自律システム間などで経路情報を交換する。"},"Hypertube":{"focus":"動画サービス・API","fail":["ユーザー権限の確認が不足","メディア読み込みのエラー処理が不正"],"q":"動画などの大きなファイル転送で有用なHTTPヘッダーは？","options":["Range","Set-Cookieのみ","Hostのみ"],"answer":0,"why":"Rangeによりリソースの一部を要求できる。"},"ft_ssl_md5":{"focus":"ハッシュ・バイト列","fail":["空文字列のダイジェストが不正","入力のパディング処理に問題"],"q":"MD5は現代の衝突耐性が必要な用途に安全？","options":["安全","安全ではない","暗号化専用なので関係ない"],"answer":1,"why":"MD5には衝突耐性上の問題があり、その用途には不適切。"}};
const ADV_ALTERNATES={ai:'Leaffliction',cloud:'BADASS',web:'Hypertube',systems:'taskmaster',security:'ft_ssl_md5'};
function advancedTasks(s){let t=ADVANCED[s.rncp?.track];if(!t)return [];let tasks=[...t.projects];if(s.rncp.secondProject)tasks[1]=s.rncp.secondProject;return tasks;}
function chooseAdvanced(s,name){let r=s.rncp;if(s.phase!=='rncp'||r.stage!==1||r.secondProject||![ADVANCED[r.track].projects[1],ADV_ALTERNATES[r.track]].includes(name))throw Error('課題を選択できません');r.secondProject=name;log(s,'Advanced選択課題：'+name,'gold');}
const CORE_GOALS=[110,126,136,146,144,126,140];
function circleTasks(s,i){return CIRCLES[i]?.map(n=>n.startsWith('@')?s.core?.routes?.[n.slice(1)]||n:n)||[];}
function coreGoal(s){let c=s.core;return CORE_GOALS[c.rank]+(c.rank===5&&c.routes.server==='webserv'?55:0);}
function projectName(s,i,phase){return phase==='rncp'?(advancedTasks(s)[i]||RNCP_PROJECTS[i]):(circleTasks(s,i).filter(n=>!n.startsWith('@')).at(-1)||CORE_PROJECTS[i]);}
function chooseProject(s,key,name){let c=s.core;if(s.phase!=='core'||!ROUTES[key]?.includes(name)||c.routes[key]||!CIRCLES[c.rank].includes('@'+key))throw Error('課題を選択できません');c.routes[key]=name;c.goal=coreGoal(s);log(s,`選択課題：${name}`,'gold');}
function chooseTrack(s,key){if(s.phase!=='rncp'||s.rncp.track||!ADVANCED[key])throw Error('専攻を選択できません');s.rncp.track=key;log(s,`Advanced専攻：${ADVANCED[key].name}`,'gold');}
function reviewTarget(s){let c=s.core,t=circleTasks(s,c.rank).filter(n=>!n.startsWith('@'));let r=projectRandom(s);return t.length===1?t[0]:r<.58?t.at(-1):t[Math.min(t.length-1,Math.floor((r-.58)/.42*t.length))];}
function failDetail(s,name){let p=PROJECT_INFO[name];return p?p.fail[Math.floor(projectRandom(s)*p.fail.length)]:'成果物の再現性に問題があった';}
function recordReview(s,c,name,clear,reason){c.lastReview={name,pass:clear,reason:clear?'':reason||failDetail(s,name)};c.reviewHistory.push({...c.lastReview,rank:c.rank??c.stage});if(!clear)log(s,`${name}：${c.lastReview.reason}`,'danger');}

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function rand(s){s.seed=(1664525*s.seed+1013904223)>>>0;return s.seed/4294967296;}
function ri(s,a,b){return Math.floor(rand(s)*(b-a+1))+a;}
function choice(s,arr){return arr[Math.floor(rand(s)*arr.length)];}
function log(s,text,kind='info'){s.log.unshift({day:s.phase==='piscine'?'D'+(s.turns*4||1):s.phase==='core'?'R'+s.core.rank:s.phase==='rncp'?'RNCP':'●',text,kind});s.log=s.log.slice(0,36);}
// Six equally likely talent settings. Rows are percentages, not real 42 statistics.
const BASE_ODDS=[[24,2,.3],[29,3,.5],[34,4,.7],[39,5,1.1],[44,6,1.5],[49,7,1.9]];
const HOT_ODDS=[[25,12,4],[29,15,6],[33,18,8],[37,22,10],[41,25,12],[45,28,14]];
function odds(setting,hot){let [red,gold,rainbow]=(hot?HOT_ODDS:BASE_ODDS)[clamp(setting||3,1,6)-1];let remain=100-red-gold-rainbow;return {blue:remain/2,green:remain/2,red,gold,rainbow};}
const GROWTH_MULT=[.78,.88,.96,1.04,1.17,1.38];
function growth(s,n){return Math.round(n*GROWTH_MULT[(s.setting||3)-1]);}
function rarity(s){let r=rand(s)*100;let b=s.awakening>0;if(b)s.awakening--;let o=odds(s.setting,b),type='rainbow';for(const [k,v] of Object.entries(o)){if(r<v){type=k;break;}r-=v;}if(type==='rainbow'){s.awakening=Math.max(2,s.awakening+1);s.rainbows++;}return {type,awakened:b,boosts:{blue:0,green:0,red:4,gold:10,rainbow:22}[type]};}
// Draw the optional encounters once. Painting, reloading and opening help cannot re-roll them.
function seasonPlan(seed,setting) {
  let state = (seed ^ 0x7f4a7c15) >>> 0;
  function draw() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15),state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7),t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function slot(chance,early,late) {
    const roll = draw();
    return roll >= chance ? null : roll < chance/2 ? early : late;
  }
  return {
    piscineSlot:slot(.34,'early','late'), coreSlot:slot(.40,'core1','core3'),
    piscineStory:Math.floor(draw()*5), coreStory:Math.floor(draw()*5),
    invitedWeek:draw()<.65 ? 1+Math.floor(draw()*3) : 0,
    roles:Array.from({length:3},()=>['join','exam','support'][Math.floor(draw()*3)]),
    momotaro:draw()<.23, lunch:draw()<.18, archive:draw()<.18, bbq:draw()<.14,
    cPace:(.89 + 1.15*Math.pow(draw(),5)) * (.82 + setting*.06)
  };
}
function newGame(seed,campus,rules=2){let s={version:VERSION,seed:(seed===undefined?((Date.now()^Math.floor(Math.random()*4294967295))>>>0):(seed>>>0)),phase:'piscine',campus:'',turns:0,stats:{code:0,review:0,social:0,debug:0},energy:84,awakening:0,rainbows:0,combo:0,maxCombo:0,score:0,exams:[],log:[],pending:null,done:null,piscineResult:null,core:null,rncp:null,history:[],achievements:[],totalActions:0,lifesavers:0,events:0,quizCount:0,coreDays:0,projects:{shell:0,c:0,bsq:null},projectSeed:0};// Independent hash of initial seed: does not consume the gameplay RNG.
 let h=s.seed;h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);h=(h^(h>>>16))>>>0;s.setting=1+Math.floor(h/4294967296*6);s.projectSeed=(h^0x51eaf0c3)>>>0;if(rules>=2)s.season=seasonPlan(s.seed,s.setting);const draw=choice(s,CAMPUS);s.campus=campus==='42 Tokyo'?campus:draw;for(const k in SKILLS)s.stats[k]=ri(s,18,24);log(s,'ようこそ、'+s.campus+'へ。Piscineの28日間が始まる。','gold');return s;}
function logGain(gains){return Object.entries(gains).filter(x=>x[1]>0).map(x=>`${SKILLS[x[0]].short} +${x[1]}`).join(' / ');}
// Separate RNG stream: project events do not consume the original growth/Exam RNG.
function projectRandom(s){s.projectSeed=(Math.imul(1664525,s.projectSeed)+1013904223)>>>0;return s.projectSeed/4294967296;}
// C00 through C13 need progressively more work. c is the completed count plus fractional progress.
const C_WORK = [0,.85,1.8,2.85,4,5.3,6.8,8.5,10.5,12.8,15.4,18.3,21.5,25,29];
function projectWork(s,key,g,mode) {
  const p = s.projects;
  const effort = {code:1.8,debug:1.5,review:1.05,social:.8};
  let work = effort[key] + Math.min(1,(g[key]||0)/36) + projectRandom(s)*.8;
  if (p.shell<2) {
    const spent = Math.min(2-p.shell,work*.85);
    p.shell += spent;
    work -= spent*.8;
  }
  if (s.season) {
    p.cWork = (p.cWork||0) + Math.max(0,work)*s.season.cPace*(mode==='bsq' ? .55 : 1);
    const next = C_WORK.findIndex(threshold => threshold>p.cWork);
    p.c = next<0 ? 14 : next-1+(p.cWork-C_WORK[next-1])/(C_WORK[next]-C_WORK[next-1]);
  } else {
    p.c = clamp(p.c+Math.max(0,work),0,14);
  }
  if (mode==='bsq') {
    const chance = clamp(.24+s.stats.code*.004+s.stats.debug*.003+p.c*.018,.25,.88);
    const pass = projectRandom(s)<chance;
    p.bsq = {attempted:true,pass};
    log(s,pass?'BSQの提出が通った。':'BSQは提出期限までに仕上がらなかった。',pass?'gold':'danger');
    if (pass) s.score+=160;
  } else if (mode==='train') {
    p.bsq={attempted:false,pass:false};
    log(s,'最終週はFinal Examの練習に使った。','info');
  }
}
function actPiscine(s,key,mode){if(s.phase!=='piscine'||s.pending||!TRAIN[key])throw new Error('選択できないアクション');
 const r=rarity(s),g={};const base={blue:8,green:10,red:12,gold:19,rainbow:36}[r.type];g[key]=base+ri(s,0,['blue','green'].includes(r.type)?1:r.type==='red'?2:3);g[TRAIN[key].secondary]=ri(s,2,4)+(r.type==='rainbow'?5:0);

 for(const k in g)g[k]=growth(s,g[k]);if(mode==='bsq'){for(const k in g)g[k]=Math.max(1,Math.round(g[k]*.72));}for(const k in g)s.stats[k]+=g[k];projectWork(s,key,g,mode);s.energy=clamp(s.energy-ri(s,5,13),10,100);s.turns++;s.totalActions++;s.score+=({blue:30,green:40,red:65,gold:150,rainbow:420}[r.type]);if(r.type==='gold'||r.type==='rainbow'){s.combo++;s.maxCombo=Math.max(s.maxCombo,s.combo);s.score+=Math.min(5,s.combo)*40;}else s.combo=0;
 let detail=logGain(g);log(s,`Day ${s.turns*4}：${TRAIN[key].name} ｜ ${detail}`,r.type==='rainbow'?'rainbow':r.type==='gold'?'gold':'info');
 s.pending={type:'reward',rarity:r.type,awakened:r.awakened,title:r.type==='rainbow'?'虹覚醒！確変突入':r.type==='gold'?'GOLDEN BREAKTHROUGH':r.type==='red'?'大成功':r.type==='green'?'好成長':'成長成功',detail,subtitle:r.type==='rainbow'?'次の2回は設定別の覚醒確率で抽選！':`4日間の積み上げが力になった。残り ${7-s.turns} 回。`};return s;
}
function getExam(s,final) {
  const st = s.stats, bonus = final ? 0 : ri(s,-4,5);
  const score = clamp(Math.round(16 + .70*st.code + .32*st.debug + .08*st.review + ri(s,-12,12) + bonus),0,100);
  const index=s.exams.length;
  let flavor=null;
  if (s.campus==='42 Tokyo') {
    if (index===0 && (!s.season || s.season.momotaro)) flavor='momotaro';
    if (index===1 && (!s.season || s.season.lunch)) flavor='lunch';
  }
  s.exams.push({day:s.turns*4,score,final,flavor});
  if (flavor==='momotaro') log(s,'初めてのExam。教室のスピーカーから「桃太郎」が流れた。','info');
  if (flavor==='lunch') log(s,'試験前に同期と都庁の食堂へ。曇りで景色は見えなかった。','info');
  log(s,`${final?'FINAL EXAM':'WEEKLY EXAM'}：${score}/100`,score>=68?'gold':'info');
  return score;
}
function processPiscine(s){if(s.turns===2||s.turns===4||s.turns===6){s.pending={type:'rush',title:`RUSH ${s.turns/2}`,subtitle:'週末、仲間からRushの誘いが届いた。どう動く？'};return s;}
 if(s.turns===7){let exam=getExam(s,true);endPiscine(s,exam);return s;} s.pending=null;return s;}
function resolveRush(s,key){if(s.phase!=='piscine'||s.pending?.type!=='rush')throw new Error('Rush状態ではありません');let m={join:{social:5,review:4,code:1},exam:{code:5,debug:4,social:1},support:{review:5,social:4,debug:1}}[key];if(!m)throw new Error('不正な選択');let roll=ri(s,1,100), multiplier=roll<=20?.4:roll<=82?1:roll<=97?1.6:2.4;for(const k in m)m[k]=growth(s,m[k]*multiplier);for(const [k,v] of Object.entries(m))s.stats[k]+=v;s.energy=clamp(s.energy-(key==='join'?11:key==='exam'?9:7),5,100);s.totalActions++;log(s,`Rush: ${key==='join'?'テスト係':key==='exam'?'実装係': '仲間のサポート'} ｜ ${logGain(m)}`,'gold');let exam=getExam(s,false);const overdrive=roll>82;if(overdrive)s.awakening=Math.max(2,s.awakening);s.pending={type:'rushResult',overdrive,title:`RUSH COMPLETE · Exam ${exam}`,detail:logGain(m),subtitle:'選択が能力値に反映された。次の4日へ。'};return s;}
function admissionCriteria(s) {
  return s.season ? {exam:70,peer:41,projects:9} : {exam:73,peer:42,projects:11};
}
function endPiscine(s,exam){const criteria=admissionCriteria(s);const archive=s.campus==='42 Tokyo'&&(!s.season||s.season.archive);if(archive)log(s,'同期のDiscordが閉じた。隣の同期とは、顔を見て「おつかれ！」を言えた。','info');let st=s.stats; let bonus=(s.projects.bsq?.pass?2:0)+(s.projects.c>=criteria.projects?1:0);let pass=exam+bonus>=criteria.exam&&st.review+bonus>=criteria.peer&&st.social+bonus>=criteria.peer; s.piscineResult={pass,exam,archive,review:st.review,social:st.social,projectBonus:bonus,projects:JSON.parse(JSON.stringify(s.projects)),total:Object.values(st).reduce((a,b)=>a+b,0)};if(pass){s.score+=1300;log(s,'Piscine突破！本課程への扉が開いた。','rainbow');s.pending={type:'transition',title:'PISCINE CLEARED',subtitle:'Common Coreへ進む。BHの時計が動き始める。',detail:'入学審査を通過しました。'};}else{log(s,'Piscine終了。次の人生へ挑戦できる。','info');s.done={result:'PISCINE FAILED',subtitle:'この挑戦の記録はここまで。もう一度、別の人生で挑戦しよう。'};s.phase='end';s.pending={type:'ending',title:'PISCINE FAILED',subtitle:s.done.subtitle,detail:'入学審査の結果が届きました。'};}return s;}
function beginCore(s){s.phase='core';s.core={rank:0,bh:150,progress:0,goal:110,attempts:0,clears:0,failed:0,projects:[],routes:{},reviewHistory:[],lastReview:null,xp:0,streak:0};s.energy=clamp(s.energy+35,45,100);s.pending=null;log(s,'Common Core開始。BH残り150日。','gold');return s;}
const CORE_ACTIONS={build:{name:'実装を進める',skill:'code',secondary:'debug',cost:[17,25],energy:18,base:24},review:{name:'Peer評価 / 研究',skill:'review',secondary:'social',cost:[12,20],energy:13,base:20},team:{name:'仲間と開発',skill:'social',secondary:'code',cost:[15,23],energy:15,base:22},debug:{name:'詰まりを突破',skill:'debug',secondary:'code',cost:[14,22],energy:16,base:22},rest:{name:'ついサボってしまった',skill:null,cost:[7,11],energy:-31,base:0}};
const QUIZZES=[
 {q:'mallocで確保したメモリを使用後にどうする？',options:['freeで解放する','ポインタをNULLにするだけ','毎回再確保する'],answer:0,why:'freeで動的確保領域を解放する。'},
 {q:'read() が 0 を返した場合は何を示す？',options:['常にエラー','EOF（読み取るデータの終端）','1バイト読み取った'],answer:1,why:'通常のファイル読み取りでは0はEOF。'},
 {q:'push_swapのsaは何をする？',options:['aの末尾を削除','bへpush','aの先頭2要素を交換'],answer:2,why:'saはスタックaの先頭2要素を交換する。'},
 {q:'パイプの書き込み側FDが全て閉じられた場合、読み取り側は？',options:['バッファを読み切るとEOF','必ずSIGSEGV','永久に待つ'],answer:0,why:'書き込み側が全て閉じられ、データがなければreadは0を返す。'},
 {q:'レイキャスティングで魚眼歪みを避ける距離は？',options:['常にユークリッド距離','カメラ平面に垂直な距離','画面のピクセル数'],answer:1,why:'カメラ平面に垂直な距離を使う。'},
 {q:'パスワードの保存方法として適切なのは？',options:['平文でDBへ','Base64だけ','ソルト付きのパスワードハッシュ'],answer:2,why:'専用のパスワードハッシュを使い、平文保存しない。'}];
function finishCoreReview(s,clear,extra='',name=projectName(s,s.core.rank,'core')){let c=s.core;const old=c.rank;recordReview(s,c,name,clear,extra);if(clear){c.clears++;c.streak++;let xp=[1250,1900,4200,6500,8800,15000,24630][old];c.xp+=xp;s.score+=450+old*150;log(s,`CIRCLE ${old}突破！ +${xp.toLocaleString()} XP`,'gold');c.projects.push({rank:old,success:true,attempt:c.attempts,tasks:circleTasks(s,old)});c.rank++;c.progress=0;if(c.rank<CORE_COUNT){c.goal=coreGoal(s);c.bh=clamp(c.bh+94,0,154);s.energy=clamp(s.energy+19,0,100);}}else{c.failed++;c.streak=0;let setback=Math.round(c.goal*.43);c.progress=Math.max(0,c.progress-setback);c.bh-=ri(s,4,10);log(s,`Peer評価で差し戻し！進捗 -${setback}`,'danger');}return extra;}
function coreReward(s,r,txt,clear,event){let c=s.core,finished=c.rank>=CORE_COUNT,dead=c.bh<=0; s.pending={type:'reward',rarity:r.type,title:dead?'BLACK HOLE':finished?'COMMON CORE COMPLETE':clear===false?'EVALUATION FAILED':clear===true?'RANK UP!':event?.title|| (r.type==='rainbow'?'虹覚醒！':r.type==='gold'?'GOLDEN BREAKTHROUGH':r.type==='red'?'大成功':r.type==='green'?'好成長':'進捗獲得'),subtitle:dead?'BHの猶予が尽きた。':finished?'次はRNCPへの挑戦。':clear===false?`${c.lastReview.name}：${c.lastReview.reason}`:clear===true?'BHが延長された。次のRankへ。':`BH残り ${Math.max(0,c.bh)}日。`,detail:txt,flag:dead?'dead':finished?'finished':null,event};return s;}
function resolveQuiz(s,key){let p=s.pending;if(p?.type!=='quiz')throw Error('質問がありません');let q=PROJECT_INFO[p.project],correct=Number(key)===q.answer;let clear=correct&&p.basePass;finishCoreReview(s,clear,correct?'':'技術説明：'+q.why,p.project);log(s,`${correct?'説明成功':'説明できず差し戻し'}：${q.why}`,correct?'gold':'danger');return coreReward(s,{type:'event'},`${correct?'正解':'不正解'}：${q.why}`,clear,{title:'REVIEW QUESTION',text:q.why,correct});}
function actCore(s,key){if(s.phase!=='core'||s.pending||!CORE_ACTIONS[key]||circleTasks(s,s.core.rank).some(n=>n.startsWith('@')))throw new Error('Common Coreのアクションを選択できません');let c=s.core,a=CORE_ACTIONS[key];c.attempts++;s.totalActions++;let r=rarity(s),days=ri(s,...a.cost),prog=0;let gain={},event=null;if(key!=='rest'){
 let fatigue=(s.energy<22?.55:s.energy<40?.78:1);
 prog=Math.round((a.base+s.stats[a.skill]*.22+s.stats[a.secondary]*.085+r.boosts*.8+ri(s,-4,6))*fatigue);
 gain[a.skill]=ri(s,1,3)+(r.type==='rainbow'?5:r.type==='gold'?2:r.type==='red'?1:0);gain[a.secondary]=ri(s,0,2);
 // High-growth results occasionally apply extra skill development instead of merely progress.
 if(r.type==='gold')gain[a.skill]+=ri(s,3,6);if(r.type==='rainbow')gain[a.skill]+=ri(s,6,11);
 for(let k in gain){gain[k]=growth(s,gain[k]);s.stats[k]+=gain[k]};c.progress+=prog;
 }else{s.score+=10;}
 c.bh-=days;s.coreDays+=days;s.energy=clamp(s.energy-a.energy,0,100);s.score+=Math.round(prog)+({blue:12,green:18,red:30,gold:80,rainbow:220}[r.type]);let txt=key==='rest'?'今日は早めに帰宅。体力を回復した。':`進捗 +${prog} / ${c.goal}（${logGain(gain)}）`;
 // Optional encounters; no extra click on ordinary turns.
 if(key!=='rest'&&c.bh>10&&c.progress<c.goal&&rand(s)<.085){let type=ri(s,0,5);if(type===0){let extra=ri(s,3,10);s.stats.social+=extra;s.stats.code+=ri(s,0,5);c.bh-=3;s.coreDays+=3;event={title:'HACKATHON',text:`三人でデモを仕上げて、ようやく一息。「そういえば、まだ名前を聞いてなかった」 コミュ力 +${extra} / BH -3日`};}else if(type===1){let extra=ri(s,4,12);s.stats.review+=extra;event={title:'PEER MENTOR',text:`隣の席で説明を聞き直した。今度は自分の言葉で話せる。 レビュー力 +${extra}`};}else if(type===2){let extra=ri(s,7,20);c.progress+=extra;event={title:'DEBUG MIRACLE',text:`「空文字だとどうなる？」と同期に聞かれた。試してみると、昨日から探していたバグが再現した。 進捗 +${extra}`};}else if(type===3){let extra=ri(s,3,8);s.stats.code+=extra;event={title:'TECH TALK',text:`5分のLTで知った書き方を、自分の課題でも試してみた。 コーディング +${extra}`};}else if(type===4){let extra=ri(s,4,9);s.stats.social+=extra;event={title:'CAMPUS MEETUP',text:`他校舎の同期と通話。変数名の癖だけで、書いた人がわかるらしい。 コミュ力 +${extra}`};}else{let extra=ri(s,4,10);s.stats.debug+=extra;event={title:'BUG BASH',text:`同期を集めて境界値を試した。一番短い入力で落とせた人が、今日のバグ探しの優勝者だ。 デバッグ +${extra}`};}const repeats=s.season && (c.seenEvents??=[]).includes(event.title);
 if(repeats){event=null;}else{if(s.season)c.seenEvents.push(event.title);s.events++;log(s,event.text,'gold');txt+=' / '+event.text;}}
 // Game-only rescue: at most one successful rescue per run. Never claim actual school policy.
 if(c.bh<=0&&!s.lifesavers&&rand(s)<.22){s.lifesavers++;let bonus=ri(s,18,28);c.bh=bonus;event={title:'LIFESAVER',text:`Lifesaver 発動！ BH +${bonus}日（ゲーム内救済）`};log(s,event.text,'rainbow');txt+=' / '+event.text;}
 log(s,`${projectName(s,c.rank,'core')} ｜ ${txt} ｜ BH -${days}日`,r.type==='rainbow'?'rainbow':'info');
 let clear=null;if(c.progress>=c.goal&&c.bh>0){let chance=clamp(.70+s.stats.review*.0015+(s.energy>25?.05:-.06),.55,.91);clear=rand(s)<chance;let target=reviewTarget(s);if(s.quizCount<3&&rand(s)<.20){s.quizCount++;s.pending={type:'quiz',rarity:r.type,index:c.rank,project:target,basePass:clear,title:'レビュワーから質問！',detail:txt,event};return s;}finishCoreReview(s,clear,'',target);}
 return coreReward(s,r,txt,clear,event);}
function processCore(s,flag){if(flag==='dead'){s.phase='end';s.done={result:'BLACK HOLE',subtitle:`Rank ${s.core.rank} で終了。次の人生で再挑戦できる。`};s.pending={type:'ending',title:'BLACK HOLE',subtitle:s.done.subtitle,detail:`${s.core.clears} RANKS CLEARED / ${s.core.xp.toLocaleString()} XP`};return s;}if(flag==='finished'){s.pending={type:'transitionRNCP',title:'COMMON CORE CLEARED',subtitle:'Common Core修了！次はRNCP Level 7へ。',detail:`獲得XP +${s.core.xp.toLocaleString()}`};return s;}s.pending=null;return s;}
function beginRncp(s){s.phase='rncp';s.energy=clamp(s.energy+25,60,100);s.rncp={stage:0,bh:s.season?107:100,goal:113,progress:0,clears:0,failed:0,attempts:0,track:null,secondProject:null,reviewHistory:[],lastReview:null};s.pending=null;log(s,'RNCPへの追加チャレンジ開始。','rainbow');return s;}
function actRncp(s,key){if(s.phase!=='rncp'||s.pending||!CORE_ACTIONS[key]||!s.rncp.track||(s.rncp.stage===1&&!s.rncp.secondProject))throw new Error('RNCPのアクションを選択できません');let c=s.rncp,a=CORE_ACTIONS[key];s.totalActions++;c.attempts++;let r=rarity(s),days=ri(s,...a.cost)+2;let prog=0;if(key==='rest'){s.energy=clamp(s.energy+30,0,100);}else{prog=Math.round((a.base+s.stats[a.skill]*.16+s.stats[a.secondary]*.075+r.boosts*.7+ri(s,-4,6))*(s.energy<25?.58:s.energy<42?.79:1));c.progress+=prog;s.stats[a.skill]+=growth(s,ri(s,1,2));s.energy=clamp(s.energy-a.energy,0,100);}c.bh-=days;s.score+=Math.round(prog);log(s,`RNCP ${c.stage+1}/5 | +${prog} / ${c.goal} | BH -${days}`,'info');let clear=null;if(c.progress>=c.goal&&c.bh>0){clear=rand(s)<clamp(.68+s.stats.review*.0014+(s.energy>=30?.05:-.08),.55,.86);recordReview(s,c,projectName(s,c.stage,'rncp'),clear);if(clear){c.clears++;c.stage++;s.score+=1800;c.progress=0;if(c.stage<5){c.goal=[113,133,155,155,185][c.stage];c.bh=c.stage===3?(s.season?138:128):clamp(c.bh+(c.stage<3?80:83),0,c.stage<3?136:145);s.energy=clamp(s.energy+(c.stage===3?30:15),0,100);}log(s,`RNCP課題クリア！ ${c.clears}/5`,'gold');}else{c.failed++;c.progress=Math.max(0,c.progress-Math.round(c.goal*.5));c.bh-=ri(s,6,13);log(s,'RNCP審査：差し戻し · '+c.lastReview.reason,'danger');}}
 let dead=c.bh<=0,finished=c.stage>=5;s.pending={type:'reward',rarity:r.type,title:dead?'RNCP CHALLENGE ENDED':finished?'RNCP LEVEL 8':clear&&c.stage===3?'RNCP LEVEL 7':clear?'RNCP STAGE CLEAR':clear===false?'REVIEW FAILED':r.type==='rainbow'?'虹覚醒！':'RNCP 進捗',subtitle:dead?'RNCPは今回未達成。':finished?'伝説の到達！':clear===false?c.lastReview.name+'：'+c.lastReview.reason:`残りBH ${Math.max(0,c.bh)}日`,detail:`進捗 +${prog} ／ 残りBH ${Math.max(0,c.bh)}日`,flag:dead?'rncpDead':finished?'rncpWin':clear&&c.stage===3?'rncp7':null};return s;}
function processRncp(s,flag){if(flag==='rncpDead'||flag==='rncpWin'){let win=flag==='rncpWin',lv=s.rncp.stage>=3?7:0;s.phase='end';s.done={result:win?'RNCP LEVEL 8':lv?'ALUMNI · RNCP LEVEL 7':'ALUMNI',subtitle:win?'RNCP Level 8まで完走。':lv?'Level 7を達成し、Level 8への挑戦を終えた。':'Common Coreを修了。RNCPへの挑戦はここまで。'};s.pending={type:'ending',title:s.done.result,subtitle:s.done.subtitle,detail:`最終スコア ${s.score.toLocaleString()} pts`};}else if(flag==='rncp7'){s.pending={type:'transition8',title:'RNCP LEVEL 7',subtitle:'Level 7達成！次はLevel 8へ。'};}else{s.pending=null;}return s;}
function continueGame(s){let p=s.pending;if(!p)throw new Error('進むイベントがありません');if(p.type==='reward'){
  s.pending=null;if(s.phase==='piscine')return processPiscine(s);if(s.phase==='core')return processCore(s,p.flag);if(s.phase==='rncp')return processRncp(s,p.flag);
 }if(p.type==='rushResult'){s.pending=null;return s;}if(p.type==='transition')return beginCore(s);if(p.type==='transitionRNCP')return beginRncp(s);if(p.type==='transition8'){s.pending=null;return s;}if(p.type==='ending'){s.pending=null;return s;}throw new Error('ここでは続行できません');}
function examPrediction(s){let st=s.stats;return Math.round(16+.70*st.code+.32*st.debug+.08*st.review);}
function progressPct(s){if(s.phase==='piscine')return Math.round(s.turns/7*100);if(s.phase==='core')return Math.round((s.core.rank + clamp(s.core.progress/s.core.goal,0,1))/CORE_COUNT*100);if(s.phase==='rncp')return Math.round((s.rncp.stage+clamp(s.rncp.progress/s.rncp.goal,0,1))/5*100);return 100;}
return {VERSION,admissionCriteria,GROWTH_MULT,CORE_COUNT,CIRCLES,ROUTES,ADVANCED,ADV_ALTERNATES,advancedTasks,chooseAdvanced,PROJECT_INFO,projectName,circleTasks,chooseProject,chooseTrack,odds,CAMPUS,SKILLS,TRAIN,CORE_ACTIONS,CORE_PROJECTS,RNCP_PROJECTS,newGame,actPiscine,resolveRush,resolveQuiz,QUIZZES,continueGame,actCore,actRncp,progressPct,examPrediction};
});
