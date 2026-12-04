"""Five shared evenings. Each activity's available work is divided among its visitors."""
import random
CAMPUSES = ["Tokyo","Paris","Seoul","Lisboa","Berlin","Porto"]

NIGHTS = [
    ("Rush 00", "四角形の右下だけ角が違う。提出までの仕事を分けよう。", ["幅1のケースを試す","角の仕様を読み直す","出力を並べて比べる"]),
    ("Norminette", "関数が26行。全員が同じ空行を消そうとしている。", ["分割案を考える","境界テストを回す","仲間に意図を説明する"]),
    ("minishell", "exitしたはずなのにプロンプトが帰ってきた。何代目のシェルだ？", ["PIDをたどる","終了ステータスを確認","親子で寸劇をする"]),
    ("miniRT", "球はある。光源もある。なぜか画面は真っ黒だ。", ["法線を可視化する","ベクトルを正規化","光源の裏で見守る"]),
    ("最終レビュー", "『僕の環境では動きます』と言う前に、最後の一仕事。", ["新規環境でビルド","READMEを読み合わせ","デモを通しで実演"])
]

def new(campus,rng=None):
    rng=rng or random.SystemRandom()
    campus=rng.choice(CAMPUSES) if campus=="*" else campus
    if campus not in CAMPUSES:
        raise ValueError("unknown campus")
    deck=[]
    for chapter,text,activities in NIGHTS:
        amounts=rng.sample([120,96,72],3)
        deck.append(dict(chapter=chapter,question=text,options=activities,pools=amounts))
    return dict(version=3,campus=campus,source="ゲーム内設定",deck=deck,step=0,echo="")

def settle(card, players):
    counts=[sum(p["choice"]==i for p in players) for i in range(3)]
    points={p["uid"]:0 if p["choice"] is None else card["pools"][p["choice"]]//counts[p["choice"]] for p in players}
    details=[f"{name}：{count}人・一人{pool//count if count else 0}点" for name,count,pool in zip(card["options"],counts,card["pools"])]
    busy=max(counts)
    if busy==0:
        echo="誰も名乗り出ず、三枚の紙が机に残った。"
    else:
        i=counts.index(busy)
        echo=f"「{card['options'][i]}」の紙には{busy}人の名前が残った。翌朝、その仕事を引き継ぐ人が紙を持ち帰った。"
    return points,dict(answer=echo,detail=" ／ ".join(details))
