# ft_ping

IPv4の宛先にICMP Echo Requestを1秒に1回送り、応答までの時間とパケット損失率を表示する。Cからraw socketを開き、ICMPの組み立て・チェックサム・応答の解析・統計を実装した。添付課題 Version 5.1 に対応。評価の表示基準は GNU inetutils 2.0 の ping。

## まず動かす

Debian VMの中で、Makefileがあるディレクトリから実行する。

```sh
make
./ft_ping '-?'
sudo ./ft_ping -c 3 127.0.0.1
sudo ./ft_ping -v localhost
# 最後のコマンドは Ctrl+C で終了して統計を表示
```

```text
PING 127.0.0.1 (127.0.0.1): 56 data bytes
64 bytes from 127.0.0.1: icmp_seq=0 ttl=64 time=0.042 ms
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.038 ms
64 bytes from 127.0.0.1: icmp_seq=2 ttl=64 time=0.040 ms
--- 127.0.0.1 ping statistics ---
3 packets transmitted, 3 packets received, 0% packet loss
round-trip min/avg/max/stddev = 0.038/0.040/0.042/0.002 ms
```

表示例のRTTとTTLは環境ごとに変わる。見出しの56はデータ部分、応答行の64はICMPヘッダ8バイト込み。通常のIPv4ヘッダ20バイトも含めたIPパケット全体は84バイトになる。

## 提出・評価環境

- 課題の指定は **Debian 7.0以上のVM、Linuxカーネルは3.14より新しいもの**。クラスタのPCからそのVMを使えるようにする。Macから準備する場合も、ビルド・動作確認はVM内で行う。
- ツールが足りなければVM内で `sudo apt-get update`、続けて `sudo apt-get install build-essential python3`。本体はCのみ。実通信テストのSIGINT検証でPython 3.5以上を使う。
- `socket(AF_INET, SOCK_RAW, IPPROTO_ICMP)` にはroot権限または `CAP_NET_RAW` が必要。通常ユーザーで `Operation not permitted` が出たら `sudo ./ft_ping ...`。ビルドとオフラインテストは一般ユーザーでよい。
- ZIPの `ft_ping/` の**中身**を提出Gitリポジトリのルートへ置く。`Makefile` と `README.md` が直下に並ぶ形。VMイメージとコンパイル済みバイナリは同梱していない。
- `make` と `make bonus` は同じ実行ファイルを作る。`make clean` は中間ファイル、`make fclean` は実行ファイルも削除し、`make re` はクリーンビルドする。`.d` でヘッダ依存を追跡するため、変更なしの再makeでは再リンクしない。

## オプション早見表

| 指定 | 挙動 | 評価で使う例 |
|---|---|---|
| HOST | IPv4、ホスト名、FQDNのいずれか1つ。回数の指定がなければCtrl+Cまで継続 | `sudo ./ft_ping 127.0.0.1` |
| `-?`, `--help` | 実装した引数を表示。ソケット権限は不要 | `./ft_ping '-?'` |
| `-v`, `--verbose` | 見出しにID。ICMPエラー時は元パケットのヘッダをダンプ | `sudo ./ft_ping -v -c 2 localhost` |
| `-c N`, `--count=N` | 送信回数。最後に未着の応答を待つ | `sudo ./ft_ping -c 3 localhost` |
| `--ttl=N` | 送信IPv4パケットのTTLを1〜255で設定 | `sudo ./ft_ping --ttl=1 -v -c 2 -W 1 www.debian.org` |
| `-w N`, `--timeout=N` | 測定開始からN秒で終了 | `sudo ./ft_ping -w 3 localhost` |
| `-W N`, `--linger=N` | 回数指定時、最後の送信後に待つ上限秒数。初期値10 | `sudo ./ft_ping -c 2 -W 1 localhost` |
| `-s N`, `--size=N` | データ長0〜65,507バイト。初期値56 | `sudo ./ft_ping -s 17 -c 1 localhost` |
| `-q`, `--quiet` | パケットごとの行を省き、見出しと集計を表示 | `sudo ./ft_ping -q -c 3 localhost` |

`'-?'` の引用符はシェルのワイルドカード展開を防ぐ。`-w` と `-W` を併用すると先に来た期限で終了する。Echo Replyを1つ以上受信すれば通常の終了コードは0、応答ゼロは1。引数エラーも非ゼロになる。

## テスト手順

### 1. 採点前の自動テスト

```sh
make test
sudo make test-live
make
```

| コマンド | 確認内容 |
|---|---|
| `make test` | 権限・外部通信不要。引数、奇数長チェックサム、不完全なパケット、IPv4オプション、ID不一致、重複とRTTを検証。TTL超過・到達不能の引用部を検査し、別のテストでは本体のイベントループに「seq=0でTTL超過、seq=1で成功」を通して50% lossまで照合する。 |
| `sudo make test-live` | Linuxのloopbackで実際にICMPを送受信。localhostの正引き、数値IP出力、データ長0・17・120・65,507、タイムアウト、quiet、SIGINTによる正常終了を検証する。標準的なloopback MTU 65,536を想定。 |
| もう一度 `make` | 変更がなければコンパイルもリンクも走らない。 |

### 2. FQDNと実経路のTTL超過を見せる

```sh
sudo ./ft_ping -c 2 -W 2 www.debian.org
sudo ./ft_ping --ttl=1 -v -c 3 -W 2 www.debian.org
```

最初のコマンドでは見出しに名前とIPv4が並び、応答行の送信元は数値IPv4になる。実経路テストにはVMからルータを越えて到達する宛先を使う。TTLを最初のルータで使い切ると `Time to live exceeded`、続いて `IP Hdr Dump:` と引用されたEcho Requestの `seq` が出る。3回送るので、1回目のエラー後も次の送信に進む様子を確認できる。このときは全件エラーでも正常な試験結果で、Echo Replyが0件なら100% lossになる。

`localhost` はルータを通らないので、TTL=1でも成功する。学内ネットワークやVMのNATがICMPエラーを返さない場合、実経路ではタイムアウトだけが見える。エラー処理そのものは上の `make test` で再現できる。

### 3. 指定版との表示比較

VMにある参照コマンドを確認する。Debian 11（bullseye）の `inetutils-ping` は2.0系で、比較用に使える。他のDebianではバージョンが異なることがある。

```sh
ping -V
# 「ping (GNU inetutils) 2.0」の環境で実行
sudo sh tests/compare.sh "$(command -v ping)"
```

独立したテストスクリプトが、IPv4とlocalhost、それぞれ通常・verboseの4通りで両コマンドを別々に実行する。毎回変わるRTTとプロセスIDを除き、改行・空白を含めて `diff -u` で比較する。別バージョンを渡すと理由を表示して終了する。ビルド・本体の実行・通常の自動テストは参照用pingに依存しない。

## 口頭評価のチートシート

**「何を作った？」と聞かれたら**

> 起動時に宛先を一度だけIPv4に解決し、raw socketから自分で作ったICMP Echo Requestを毎秒送ります。返ってきたIPv4パケットからICMPを取り出し、IDとシーケンス番号で自分の要求に対応付けます。Echo ReplyならRTTと受信数を更新し、ルータからのエラーなら引用された元の要求を確認します。Ctrl+Cで損失率とRTTの統計を出します。

| 質問 | コードを指しながら答えるポイント |
|---|---|
| なぜraw socket？ | アプリがICMPのType、Code、Checksum、ID、Sequenceを設定するため。送信時のIPv4ヘッダはカーネルが付ける。Linuxのraw受信ではIPv4ヘッダも含まれる。 |
| RequestとReplyはどこが違う？ | RequestはType 8、ReplyはType 0。どちらもCode 0。IDはPIDの下位16ビット、Sequenceは0から。ヘッダの16ビット値はネットワークバイトオーダーで扱う。 |
| checksumの計算は？ | チェックサム欄を0にして、ICMPヘッダとデータを16ビット単位で足す。奇数長の末尾は上位8ビットとして加え、桁あふれを下位に足し、最後にビット反転する。受信時はチェックサム欄込みで同じ関数が0を返すか確かめる。 |
| IPv4ヘッダは常に20バイト？ | 先頭バイト下位4ビットのIHLを4倍する。オプション付きでは長くなる。IHL、IP全長、実際の受信長を調べてからICMPの中身を読む。 |
| 自分の応答をどう見分ける？ | 送信元IPv4、Echo Replyの型・コード、ID、送信済みSequence、長さを照合。8バイト以上のデータでは折り返された送信時刻も照合し、Sequence一周後の古い応答を区別する。 |
| RTTはどう測る？ | 送信直前と受信直後の `CLOCK_MONOTONIC` の差をmsに変換する。壁時計の時刻変更の影響を受けない。短いデータではinetutilsの表示に合わせ、`sizeof(struct timeval)` 未満のときRTT欄を省く。 |
| なぜ送信後に `sleep(1)` しない？ | 受信処理も1秒近く遅れ、RTTを過大に測ってしまう。`ppoll` は応答が来た時点、または次の送信期限で起きる。 |
| TTL超過は誰から届く？ | 中継ルータからType 11 Code 0が届く。外側の送信元はルータで、エラーの中に元のIPv4ヘッダとICMP先頭8バイト以上が入る。その宛先・ID・Sequenceで自分の要求と照合し、Echo Replyの受信数には加えない。応答行の `ttl=` は受信したIPヘッダの残りTTL。 |
| FQDNで逆引きをしない仕組みは？ | 開始時の `getaddrinfo` でIPv4を決める。応答の送信元は受信ヘッダのバイナリアドレスを `inet_ntop` で文字列に変換するだけ。 |
| Ctrl+Cでどう安全に終わる？ | SIGINTハンドラは `volatile sig_atomic_t` のフラグだけをセットする。通常はSIGINTをブロックし、`ppoll` の待ちと同時に解除するため、終了判定直後にシグナルを取り逃して待ち続ける競合を避けられる。統計出力は通常の処理に戻ってから行う。 |
| 損失率と重複の扱いは？ | 損失率は `100 × (送信数 − 重複を除いた受信数) / 送信数`。同じ要求への2件目は `(DUP!)` と表示する。RTTの最小・平均・最大・母標準偏差には重複も含める。平均と分散は値が届くたびに更新する。 |

### ソースを開く順番

1. **src/main.c** で名前解決、raw socket、TTL設定を確認。**src/options.c** に引数と範囲チェックがある。
2. **src/loop.c** の `run_ping → event_loop → send_probe / receive_one` を追う。回数、次の送信時刻、打ち切り、Ctrl+Cはここでつながる。
3. **src/packet.c** の `make_request → checksum` で送信側、`handle_packet → reply` で受信側を説明する。
4. **src/diagnostic.c** の `print_error_packet` で、外側の送信元と引用内の元の宛先を見比べる。
5. **src/stats.c** の `record_reply → print_summary` で重複・損失・標準偏差を説明する。

参考資料は [GNU Inetutils マニュアル](https://www.gnu.org/software/inetutils/manual/html_node/ping-invocation.html)、[RFC 792（ICMP）](https://www.rfc-editor.org/rfc/rfc792)、[Debian 11 の参照パッケージ](https://packages.debian.org/bullseye/inetutils-ping)。
