import asyncio
import base64
import io
import json
import secrets
import sqlite3
import time
from collections import defaultdict
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request, Response, WebSocket
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from . import arena, auth, records
from .commons import CAMPUSES

from .storage import db, initialize

STATIC = Path(__file__).parent / "static"
listeners = defaultdict(set)

def tell(kind, *, users=None, code=None):
    event = {"type":kind, "code":code}
    for uid in list(listeners) if users is None else users:
        for q in listeners.get(uid, ()):
            if q.full():
                # A full refresh subsumes queued invalidations for a slow browser.
                while not q.empty():
                    q.get_nowait()
                q.put_nowait({"type":"refresh"})
            else:
                q.put_nowait(event)

def friends_of(uid):
    with db() as con:
        return [r[0] for r in con.execute("SELECT CASE WHEN low=? THEN high ELSE low END FROM friends WHERE accepted=1 AND ? IN(low,high)",(uid,uid))]

async def clock():
    while True:
        await asyncio.sleep(.4)
        now = time.time()
        with db() as con:
            due = [r[0] for r in con.execute("SELECT code FROM rooms WHERE status IN ('play','reveal') AND json_extract(state,'$.deadline') <= ?",(now,))]
        for code in due:
            with db(True) as con:
                row,s = arena.room(con,code)
                if row["status"] in ("play","reveal") and s["deadline"] <= now:
                    arena.advance(con,code,row["status"],s)
            tell("arena",code=code)

@asynccontextmanager
async def lifespan(app):
    initialize()
    ticker = asyncio.create_task(clock())
    yield
    ticker.cancel()
    with suppress(asyncio.CancelledError):
        await ticker

app = FastAPI(title="42分の1",lifespan=lifespan, docs_url=None,redoc_url=None, openapi_url=None)

app.include_router(records.router)

@app.middleware("http")
async def headers(req, call_next):
    if req.method not in ("GET","HEAD","OPTIONS"):
        origin = req.headers.get("origin")
        if origin and origin != "https://" + req.headers.get("host",""):
            return JSONResponse({"detail":"別のオリジンから操作できません"}, status_code=403)
        if req.headers.get("content-type","").split(";")[0] != "application/json":
            return JSONResponse({"detail":"JSONが必要です"},status_code=415)
        if int(req.headers.get("content-length") or 0) > 400000:
            return JSONResponse({"detail":"入力サイズが大きすぎます"},status_code=413)
    response = await call_next(req)
    response.headers.update({"X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin",
        "Content-Security-Policy":"default-src 'self'; img-src 'self' data:; style-src 'self'; style-src-attr 'unsafe-inline'; connect-src 'self' wss:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
        "Cache-Control":"no-store" if req.url.path.startswith("/api") else "no-cache"})
    return response

class Form(BaseModel):
    model_config = ConfigDict(extra="forbid")
class Credentials(Form):
    email:str=Field(min_length=3,max_length=254,pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password:str=Field(min_length=10,max_length=128)
class Register(Credentials):
    name:str=Field(min_length=2,max_length=24,pattern=r"^[\w-]+$")
class Profile(Form):
    name:str=Field(min_length=2,max_length=24,pattern=r"^[\w-]+$")
    bio:str=Field(max_length=160)
class Avatar(Form):
    data:str=Field(max_length=350000)
class Friend(Form):
    action:Literal["request","accept","remove"]
class Message(Form):
    body:str=Field(min_length=1,max_length=500)
class City(Form):
    campus:str=Field(default="*",max_length=80)
class Answer(Form):
    turn:int=Field(ge=0,le=8,strict=True)
    choice:int=Field(ge=0,le=2,strict=True)

def fail(msg,status=400):
    raise HTTPException(status,msg)

def listing(row):
    return dict(id=row["id"],name=row["name"],bio=row["bio"],avatar=bool(row["avatar"]), online=bool(listeners.get(row["id"])))

def lookup(con,uid):
    row=con.execute("SELECT * FROM users WHERE id=?",(uid,)).fetchone()
    if row is None:
        fail("ユーザーが見つかりません",404)
    return row

@app.exception_handler(sqlite3.IntegrityError)
async def conflict(req,exc):
    return JSONResponse({"detail":"その名前またはメールは使用済みです"},status_code=409)

@app.get("/api/health")
def health():
    with db() as con:
        con.execute("SELECT 1 FROM users LIMIT 1")
    return {"ok":True}

@app.get("/api/config")
def config():
    return dict(campuses=CAMPUSES)

@app.post("/api/register",status_code=201)
async def register(body:Register, req:Request, response:Response):
    auth.limited(("register",req.client.host),12,300)
    hashed=await run_in_threadpool(auth.password_hash,body.password)
    with db(True) as con:
        uid=con.execute("INSERT INTO users(email,name,password) VALUES(?,?,?)",(body.email.lower(),body.name,hashed)).lastrowid
        auth.login(con,response,uid)
    return {"id":uid}

@app.post("/api/login")
async def login(body:Credentials,req:Request,response:Response):
    auth.limited(("login",req.client.host),40,120)
    with db() as con:
        row=con.execute("SELECT id,password FROM users WHERE email=?",(body.email.lower(),)).fetchone()
    test_hash = row["password"] if row else "00"*16+"."+"00"*64
    valid = await run_in_threadpool(auth.matches,body.password,test_hash)
    if not row or not valid:
        fail("メールまたはパスワードが違います",401)
    with db(True) as con:
        auth.login(con,response,row["id"])
    return {"id":row["id"]}

@app.post("/api/logout")
async def logout(req:Request,response:Response):
    with db(True) as con:
        u=auth.account(con,req)
        con.execute("DELETE FROM sessions WHERE token=?",(auth.digest(req.cookies[auth.COOKIE]),))
    response.delete_cookie(auth.COOKIE,secure=True,httponly=True,samesite="strict")
    tell("session",users=[u["id"]])
    return {"ok":True}

@app.get("/api/me")
async def me(req:Request):
    with db() as con:
        u=auth.identify(con,req.cookies.get(auth.COOKIE))
        if u is None:
            return {"user":None}
        return {"user":listing(u),"active":arena.active_room(con,u["id"])}

@app.post("/api/profile")
async def edit_profile(body:Profile,req:Request):
    with db(True) as con:
        u=auth.account(con,req)
        con.execute("UPDATE users SET name=?,bio=? WHERE id=?",(body.name,body.bio.strip(),u["id"]))
    tell("people")
    return {"ok":True}

def thumbnail(raw):
    try:
        img=Image.open(io.BytesIO(base64.b64decode(raw,validate=True)))
        if img.format not in ("PNG","JPEG","WEBP") or max(img.size)>4096 or img.width*img.height>8000000:
            raise ValueError()
        img=ImageOps.fit(ImageOps.exif_transpose(img).convert("RGB"),(160,160))
        output=io.BytesIO()
        img.save(output,format="JPEG",quality=82)
        return output.getvalue()
    except (ValueError,OSError,Image.DecompressionBombError):
        fail("PNG・JPEG・WebPの小さい画像を選んでください")

@app.post("/api/avatar")
async def avatar(body:Avatar,req:Request):
    with db() as con:
        uid=auth.account(con,req)["id"]
    blob=await run_in_threadpool(thumbnail,body.data) if body.data else None
    with db(True) as con:
        con.execute("UPDATE users SET avatar=? WHERE id=?",(blob,uid))
    tell("people")
    return {"ok":True}

@app.get("/api/people/{uid}/avatar")
async def image(uid:int,req:Request):
    with db() as con:
        auth.account(con,req)
        blob=lookup(con,uid)["avatar"]
    if blob:
        return Response(blob, media_type="image/jpeg")
    return FileResponse(STATIC/"avatar.svg")

@app.get("/api/people")
async def people(req:Request,q:str=""):
    if len(q)>24:
        fail("検索は24文字までです")
    with db() as con:
        uid=auth.account(con,req)["id"]
        rows=con.execute("""SELECT u.*,f.accepted,f.sender FROM users u LEFT JOIN friends f
         ON f.low=min(u.id,?) AND f.high=max(u.id,?) WHERE u.id<>? AND
         (instr(lower(u.name),lower(?))>0 OR f.low IS NOT NULL)
         ORDER BY f.accepted DESC,f.sender DESC,u.name LIMIT 200""",(uid,uid,uid,q))
        return [{**listing(r),"relation":("friend" if r["accepted"] else "sent" if r["sender"]==uid else "received" if r["sender"] else "none")} for r in rows]

@app.get("/api/people/{other}")
async def get_person(other:int,req:Request):
    with db() as con:
        auth.account(con,req)
        return listing(lookup(con,other))

@app.post("/api/friends/{other}")
async def friend(other:int,body:Friend,req:Request):
    with db(True) as con:
        uid=auth.account(con,req)["id"]
        lookup(con,other)
        if uid==other:
            fail("自分は選択できません")
        pair=tuple(sorted((uid,other)))
        if body.action=="remove":
            con.execute("DELETE FROM friends WHERE low=? AND high=?",pair)
        elif body.action=="request":
            con.execute("INSERT OR IGNORE INTO friends(low,high,sender) VALUES(?,?,?)",(*pair,uid))
        elif not con.execute("UPDATE friends SET accepted=1 WHERE low=? AND high=? AND sender=? AND accepted=0",(*pair,other)).rowcount:
            fail("受信した申請がありません",409)
    tell("people",users=[uid,other])
    return {"ok":True}

def chat_allowed(con,uid,other):
    if not con.execute("SELECT 1 FROM friends WHERE low=? AND high=? AND accepted=1",sorted((uid,other))).fetchone():
        fail("フレンド承認が必要です",403)

@app.get("/api/chat/{other}")
async def chat(other:int,req:Request):
    with db() as con:
        uid=auth.account(con,req)["id"]
        chat_allowed(con,uid,other)
        rows=con.execute("""SELECT id,sender,body,created FROM messages WHERE (sender=? AND recipient=?) OR
          (sender=? AND recipient=?) ORDER BY id DESC LIMIT 100""",(uid,other,other,uid)).fetchall()
        return [dict(r) for r in reversed(rows)]

@app.post("/api/chat/{other}",status_code=201)
async def post_chat(other:int,body:Message,req:Request):
    msg=body.body.strip()
    if not msg:
        fail("メッセージを入力してください")
    with db(True) as con:
        uid=auth.account(con,req)["id"]
        chat_allowed(con,uid,other)
        auth.limited(("chat",uid),40)
        con.execute("INSERT INTO messages(sender,recipient,body,created) VALUES(?,?,?,?)",(uid,other,msg,int(time.time())))
    tell("chat",users=[uid,other])
    return {"ok":True}

@app.get("/api/arena")
async def lobby(req:Request):
    with db() as con:
        uid=auth.account(con,req)["id"]
        rows=con.execute("""SELECT r.code,r.status,u.name host,json_extract(r.state,'$.campus') campus,
        count(s.uid) n FROM rooms r JOIN seats s USING(code) JOIN users u ON u.id=r.host
        WHERE status<>'done' GROUP BY r.code ORDER BY created DESC LIMIT 100""")
        return {"rooms":[dict(r) for r in rows],"active":arena.active_room(con,uid)}

@app.post("/api/arena",status_code=201)
async def new_room(body:City,req:Request):
    with db(True) as con:
        uid=auth.account(con,req)["id"]
        try:
            code=arena.create(con,uid,body.campus)
        except ValueError:
            fail("校舎が無効です")
    tell("arena",code=code)
    return {"code":code}

@app.get("/api/arena/{code}")
async def room_state(code:str,req:Request):
    with db() as con:
        return arena.snapshot(con,code,auth.account(con,req)["id"])

@app.post("/api/arena/{code}/answer")
async def arena_answer(code:str,body:Answer,req:Request):
    with db(True) as con:
        arena.answer(con,code,auth.account(con,req)["id"],body.turn,body.choice)
    tell("arena",code=code)
    return {"ok":True}

@app.post("/api/arena/{code}/{action}")
async def room_action(code:str,action:Literal["join","leave","start"],req:Request):
    with db(True) as con:
        uid=auth.account(con,req)["id"]
        {"join":arena.join,"leave":arena.leave,"start":arena.start}[action](con,code,uid)
    tell("arena",code=code)
    return {"ok":True}

RANKING = """SELECT u.id,u.name,count(s.outcome) games,coalesce(sum(s.outcome='win'),0) wins,
 coalesce(sum(s.outcome='draw'),0) draws,coalesce(sum(s.outcome='loss'),0) losses,
 coalesce(sum(s.score),0) xp FROM users u LEFT JOIN seats s ON s.uid=u.id AND outcome IS NOT NULL
 GROUP BY u.id ORDER BY wins DESC,xp DESC,games ASC,u.id"""

@app.get("/api/stats")
async def stats(req:Request):
    with db() as con:
        uid=auth.account(con,req)["id"]
        board=[dict(r) for r in con.execute(RANKING)]
        ranked=[p for p in board if p["games"]]
        for rank,p in enumerate(ranked,1):
            p["rank"]=rank
        mine=next(p for p in board if p["id"]==uid)
        solo=[dict(r) for r in con.execute("SELECT id,created,ending,score,campus FROM ace_runs WHERE uid=? AND ending IS NOT NULL ORDER BY id DESC LIMIT 30",(uid,))]
        return dict(mine=mine,board=ranked[:50],solo=solo)

@app.get("/api/history")
async def history(req:Request,q:str=Query("",max_length=24),result:Literal["all","win","draw","loss"]="all",
                  sort:Literal["recent","oldest","score"]="recent",page:int=Query(1,ge=1,le=100000),
                  size:Literal["1","5","10"]="5"):
    order={"recent":"r.created DESC,r.code DESC","oldest":"r.created ASC,r.code ASC",
           "score":"s.score DESC,r.created DESC,r.code DESC"}[sort]
    with db() as con:
        uid=auth.account(con,req)["id"]
        where=""" FROM seats s JOIN rooms r USING(code)
           WHERE s.uid=? AND s.outcome IS NOT NULL AND (?='all' OR s.outcome=?)
           AND (?='' OR EXISTS (SELECT 1 FROM seats other JOIN users u ON u.id=other.uid
             WHERE other.code=r.code AND other.uid<>s.uid AND instr(lower(u.name),lower(?))>0))"""
        args=(uid,result,result,q,q)
        count=con.execute("SELECT count(*)"+where,args).fetchone()[0]
        per_page=int(size)
        pages=max(1,(count+per_page-1)//per_page)
        page=min(page,pages)
        rows=con.execute("SELECT s.code,s.score,s.outcome,r.created"+where+
                         " ORDER BY "+order+" LIMIT ? OFFSET ?",(*args,per_page,(page-1)*per_page))
        items=[{**dict(r),"opponents":[p["name"] for p in arena.seats(con,r["code"]) if p["uid"]!=uid]}
               for r in rows]
        return dict(items=items,count=count,page=page,pages=pages)

@app.websocket("/ws")
async def websocket(ws:WebSocket):
    if ws.headers.get("origin") != "https://"+ws.headers.get("host",""):
        await ws.close(code=1008)
        return
    token=ws.cookies.get(auth.COOKIE)
    with db() as con:
        u=auth.identify(con,token)
    if not u:
        await ws.close(code=1008)
        return
    uid=u["id"]
    await ws.accept()
    q=asyncio.Queue(maxsize=32)
    first=not listeners.get(uid)
    listeners[uid].add(q)
    if first:
        tell("people",users=friends_of(uid))
    async def push():
        await ws.send_json({"type":"refresh"})
        while True:
            try:
                event=await asyncio.wait_for(q.get(),timeout=20)
            except TimeoutError:
                event={"type":"heartbeat"}
            with db() as con:
                if not auth.identify(con,token):
                    await ws.close(code=1008)
                    return
            await ws.send_json(event)
    async def receive():
        while True:
            await ws.receive_text()
    tasks=[asyncio.create_task(push()),asyncio.create_task(receive())]
    try:
        await asyncio.wait(tasks,return_when=asyncio.FIRST_COMPLETED)
    finally:
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks,return_exceptions=True)
        listeners[uid].discard(q)
        if not listeners[uid]:
            del listeners[uid]
            tell("people",users=friends_of(uid))

app.mount("/",StaticFiles(directory=STATIC,html=True),name="web")
