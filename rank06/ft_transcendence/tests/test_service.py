"""Real TLS service, isolated DB, separate cookie jars and WSS connections."""
import asyncio
import base64
import concurrent.futures
import http.cookiejar
import io
import json
import os
from pathlib import Path
import socket
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from PIL import Image
from websockets.asyncio.client import connect

ROOT=Path(__file__).resolve().parents[1]

class Server:
    def __init__(self):
        self.temp=tempfile.TemporaryDirectory()
        with socket.socket() as s:
            s.bind(("127.0.0.1",0))
            self.port=s.getsockname()[1]
        self.url=f"https://127.0.0.1:{self.port}"
        self.file=str(Path(self.temp.name)/"db")
    def start(self):
        env={**os.environ,"APP_PORT":str(self.port),"BIND_HOST":"127.0.0.1","TLS_DIR":self.temp.name+"/tls",
             "DB_FILE":self.file}
        self.proc=subprocess.Popen([sys.executable,"tools/serve.py"],cwd=ROOT,env=env,
                                   stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                cert=Path(env["TLS_DIR"])/"cert.pem"
                self.ssl=ssl.create_default_context(cafile=str(cert))
                if Client(self).call("health")=={"ok":True}:
                    return
            except (OSError,urllib.error.URLError):
                time.sleep(.08)
        raise RuntimeError("HTTPS server failed to start")
    def stop(self):
        self.proc.terminate()
        self.proc.wait(timeout=10)
    def close(self):
        self.stop()
        self.temp.cleanup()
    def sql(self,statement,params=()):
        with sqlite3.connect(self.file) as con:
            return con.execute(statement,params).fetchall()
    def expire(self,code):
        self.sql("UPDATE rooms SET state=json_set(state,'$.deadline',0) WHERE code=?",(code,))
        time.sleep(.55)

class Client:
    def __init__(self,server):
        self.s=server
        self.cookies=http.cookiejar.CookieJar()
        self.opener=urllib.request.build_opener(urllib.request.HTTPSHandler(context=server.ssl),
                      urllib.request.HTTPCookieProcessor(self.cookies))
    def call(self,path,body=None):
        data=json.dumps(body).encode() if body is not None else None
        req=urllib.request.Request(self.s.url+"/api/"+path,data=data,
             headers={"Content-Type":"application/json","Origin":self.s.url})
        with self.opener.open(req,timeout=8) as res:
            return json.load(res) if "json" in res.headers.get("Content-Type","") else res.read()
    def register(self,name):
        self.uid=self.call("register",{"email":name+"@example.test","name":name,"password":"study-42-test"})["id"]
        return self
    def ws(self):
        cookie="; ".join(c.name+"="+c.value for c in self.cookies)
        return connect(self.s.url.replace("https","wss")+"/ws",origin=self.s.url,ssl=self.s.ssl,
                       additional_headers={"Cookie":cookie},proxy=None)

class Service(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s=Server()
        cls.s.start()
    @classmethod
    def tearDownClass(cls):
        cls.s.close()
    def error(self,status,fn,*args):
        with self.assertRaises(urllib.error.HTTPError) as caught:
            fn(*args)
        self.assertEqual(caught.exception.code,status)

    def test_two_player_draw_and_lobby_host_transfer(self):
        a,b=Client(self.s).register("duoA"),Client(self.s).register("duoB")
        code=a.call("arena",{})["code"]
        path="arena/"+code
        b.call(path+"/join",{})
        a.call(path+"/leave",{})
        self.assertEqual(b.call(path)["host"],b.uid)
        a.call(path+"/join",{})
        b.call(path+"/start",{})
        for turn in range(5):
            for p in (a,b):
                p.call(path+"/answer",dict(turn=turn,choice=1))
            self.s.expire(code)
        self.assertEqual([p["outcome"] for p in a.call(path)["players"]],["draw","draw"])
        self.assertEqual(a.call("history")["items"][0]["opponents"],["duoB"])
        second=a.call("arena",{})["code"]
        path="arena/"+second
        b.call(path+"/join",{})
        a.call(path+"/start",{})
        for turn in range(5):
            pools=json.loads(self.s.sql("SELECT state FROM rooms WHERE code=?",(second,))[0][0])["deck"][turn]["pools"]
            key=pools.index(max(pools))
            a.call(path+"/answer",dict(turn=turn,choice=key))
            b.call(path+"/answer",dict(turn=turn,choice=(key+1)%3))
            self.s.expire(second)
        newest=a.call("history?q=duoB&size=1&sort=recent&page=1")
        oldest=a.call("history?q=duoB&size=1&sort=recent&page=2")
        self.assertEqual((newest["pages"],newest["items"][0]["code"],oldest["items"][0]["code"]),(2,second,code))
        self.assertEqual(a.call("history?result=draw")["count"],1)

    def test_social_avatar_presence_and_private_chat(self):
        a,b,c=[Client(self.s).register("social"+k) for k in "abc"]
        a.call(f"friends/{b.uid}",{"action":"request"})
        self.error(403,a.call,f"chat/{b.uid}",{"body":"early"})
        b.call(f"friends/{a.uid}",{"action":"accept"})
        async def online():
            async with b.ws() as ws:
                self.assertIn("refresh",await ws.recv())
                with self.subTest("friend online"):
                    self.assertTrue(a.call(f"people/{b.uid}")["online"])
                a.call(f"chat/{b.uid}",{"body":"レビューしよう"})
                event=json.loads(await asyncio.wait_for(ws.recv(),2))
                self.assertEqual(event["type"],"chat")
        asyncio.run(online())
        self.assertEqual(b.call(f"chat/{a.uid}")[0]["body"],"レビューしよう")
        self.error(403,c.call,f"chat/{b.uid}")
        blob=io.BytesIO()
        Image.new("RGB",(20,20),"green").save(blob,format="PNG")
        a.call("avatar",{"data":base64.b64encode(blob.getvalue()).decode()})
        self.assertEqual(Image.open(io.BytesIO(b.call(f"people/{a.uid}/avatar"))).size,(160,160))
        a.call("profile",{"name":"socialChanged","bio":"reviewer"})
        self.assertEqual(b.call(f"people/{a.uid}")["bio"],"reviewer")
        b.call(f"friends/{a.uid}",{"action":"remove"})
        self.error(403,a.call,f"chat/{b.uid}")
        a.call("logout",{})
        self.assertIsNone(a.call("me")["user"])
        a.call("login",{"email":"sociala@example.test","password":"study-42-test"})
        self.assertEqual(a.call("me")["user"]["name"],"socialChanged")
    def test_four_players_spectator_reconnect_timeout_and_results(self):
        a,b,c,d,w=[Client(self.s).register("arena"+k) for k in "abcdw"]
        code=a.call("arena",{})["code"]
        base="arena/"+code
        for p in (b,c,d):p.call(base+"/join",{})
        self.error(409,w.call,base+"/join",{})
        self.error(409,b.call,base+"/start",{})
        a.call(base+"/start",{})
        def answer(p,turn,choice):
            return p.call(base+"/answer",dict(turn=turn,choice=choice))
        self.error(409,answer,w,0,0)
        for turn in range(5):
            pools=json.loads(self.s.sql("SELECT state FROM rooms WHERE code=?",(code,))[0][0])["deck"][turn]["pools"]
            key=pools.index(max(pools))
            if turn==0:
                async def reconnect():
                    async with b.ws() as ws:
                        await ws.recv()
                        answer(a,turn,key)
                        event=json.loads(await asyncio.wait_for(ws.recv(),2))
                        self.assertEqual(event,{"type":"arena","code":code})
                    async with b.ws() as restored:
                        await restored.recv()
                        self.assertTrue(b.call(base)["players"][0]["answered"])
                asyncio.run(reconnect())
                self.error(409,answer,a,0,key)
            else:
                answer(a,turn,key)
            players=(b,c) if turn==0 else (b,c,d)
            with concurrent.futures.ThreadPoolExecutor() as worker:
                list(worker.map(lambda p:answer(p,turn,(key+1)%3),players))
            if turn==0:
                before=w.call(base)
                self.assertTrue(all(p["score"]==0 for p in before["players"]))
                self.assertNotIn("key",before["card"])
                self.s.expire(code)
            self.assertEqual(w.call(base)["status"],"reveal")
            self.s.expire(code)
        end=w.call(base)
        self.assertEqual(end["status"],"done")
        self.assertFalse(end["member"])
        self.assertEqual([p["outcome"] for p in end["players"]],["win","loss","loss","loss"])
        self.assertEqual(a.call("history")["items"][0]["score"],600)
        self.assertEqual(len(a.call("history")["items"][0]["opponents"]),3)
        self.assertIsNone(a.call("arena")["active"])
        self.assertEqual(len(self.s.sql("SELECT * FROM rounds WHERE code=?",(code,))),20)
        found=a.call("history?q=arenab&result=win&sort=score&size=1&page=1")
        self.assertEqual((found["count"],found["items"][0]["code"]),(1,code))
        self.assertEqual(a.call("history?result=loss")["count"],0)

