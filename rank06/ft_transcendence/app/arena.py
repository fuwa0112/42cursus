"""Room transitions. Caller owns the write transaction and publishes after commit."""
import json
import secrets
import time
from fastapi import HTTPException
from .game import card_view
from . import commons

ROUND_SECONDS = 30
REVEAL_SECONDS = 5

def fail(detail, status=409):
    raise HTTPException(status, detail)

def room(con, code):
    row = con.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
    if row is None:
        fail("ルームが見つかりません", 404)
    return row, json.loads(row["state"])

def seats(con, code):
    return con.execute("SELECT s.*,u.name FROM seats s JOIN users u ON u.id=s.uid WHERE code=? ORDER BY s.rowid",(code,)).fetchall()

def active_room(con, uid):
    row = con.execute("SELECT r.code FROM rooms r JOIN seats s USING(code) WHERE s.uid=? AND r.status IN ('lobby','play','reveal')",(uid,)).fetchone()
    return row[0] if row else None

def save(con, code, status, state):
    con.execute("UPDATE rooms SET status=?,state=? WHERE code=?", (status,json.dumps(state),code))

def create(con, uid, campus):
    if active_room(con, uid):
        fail("参加中のルームがあります")
    code = secrets.token_hex(4).upper()
    state = commons.new(campus)
    state.update(deadline=0, last=None)
    con.execute("INSERT INTO rooms VALUES(?,?,'lobby',?,?)", (code,uid,json.dumps(state),time.time()))
    con.execute("INSERT INTO seats(code,uid) VALUES(?,?)",(code,uid))
    return code

def join(con, code, uid):
    row, _ = room(con,code)
    if active_room(con,uid) == code:
        return
    if row["status"] != "lobby" or len(seats(con,code)) >= 4 or active_room(con,uid):
        fail("入室できません。空きと参加中の部屋を確認してください")
    con.execute("INSERT INTO seats(code,uid) VALUES(?,?)",(code,uid))

def leave(con, code, uid):
    row, _ = room(con,code)
    if row["status"] != "lobby":
        fail("対戦開始後は締切まで再接続できます")
    con.execute("DELETE FROM seats WHERE code=? AND uid=?",(code,uid))
    remaining = seats(con,code)
    if not remaining:
        con.execute("DELETE FROM rooms WHERE code=?",(code,))
    elif row["host"] == uid:
        con.execute("UPDATE rooms SET host=? WHERE code=?",(remaining[0]["uid"],code))

def start(con, code, uid):
    row, state = room(con, code)
    if uid != row["host"] or row["status"] != "lobby" or len(seats(con,code)) < 2:
        fail("ホストが2〜4人の待機室で開始できます")
    state["deadline"] = time.time() + ROUND_SECONDS
    save(con, code, "play", state)

def reveal(con, code, state):
    step = state["step"]
    card = state["deck"][step]
    players = seats(con,code)
    modern = state.get("version") == 3
    if modern:
        points, state["last"] = commons.settle(card, players)
        state["echo"] = state["last"]["answer"]
    else:
        points = {p["uid"]:100 * (p["choice"] == card["key"]) for p in players}
        state["last"] = {"answer":card["options"][card["key"]],"detail":card["detail"]}
    for p in players:
        earned = points[p["uid"]]
        con.execute("INSERT INTO rounds(code,turn,uid,choice,correct,points) VALUES(?,?,?,?,?,?)",
                    (code,step,p["uid"],p["choice"],int(not modern and earned>0),earned))
        con.execute("UPDATE seats SET score=score+? WHERE code=? AND uid=?",(earned,code,p["uid"]))
    state["deadline"] = time.time() + REVEAL_SECONDS
    save(con,code,"reveal",state)

def advance(con, code, status, state):
    if status == "play":
        reveal(con,code,state)
    elif status == "reveal":
        state["step"] += 1
        if state["step"] == len(state["deck"]):
            players = seats(con,code)
            best = max(p["score"] for p in players)
            tied = sum(p["score"] == best for p in players) > 1
            for p in players:
                outcome = ("draw" if tied else "win") if p["score"] == best else "loss"
                con.execute("UPDATE seats SET outcome=? WHERE code=? AND uid=?",(outcome,code,p["uid"]))
            state["deadline"] = 0
            save(con,code,"done",state)
        else:
            state.update(last=None, deadline=time.time()+ROUND_SECONDS)
            con.execute("UPDATE seats SET choice=NULL WHERE code=?",(code,))
            save(con,code,"play",state)

def answer(con,code,uid,turn,choice):
    row, state = room(con,code)
    if row["status"] != "play" or state["step"] != turn or state["deadline"] <= time.time():
        fail("このラウンドの受付は終了しました")
    updated = con.execute("UPDATE seats SET choice=? WHERE code=? AND uid=? AND choice IS NULL",(choice,code,uid))
    if updated.rowcount != 1:
        fail("回答は参加者につき一度だけです")
    if all(p["choice"] is not None for p in seats(con,code)):
        reveal(con,code,state)

def snapshot(con,code,uid):
    row, s = room(con,code)
    players = seats(con,code)
    own = next((p for p in players if p["uid"] == uid), None)
    status = row["status"]
    card = None
    if status in ("play","reveal"):
        raw = s["deck"][s["step"]]
        card = raw if s.get("version")==3 else card_view(raw)
    return dict(code=code,status=status,host=row["host"],campus=s["campus"],source=s["source"],
                step=s["step"],total=len(s["deck"]),deadline=s["deadline"],now=time.time(),card=card,
                version=s.get("version",2), echo=s.get("echo",""), last=s["last"],member=own is not None, mine=own["choice"] if own else None,
                players=[dict(id=p["uid"],name=p["name"],score=p["score"],answered=p["choice"] is not None,
                              outcome=p["outcome"]) for p in players])
