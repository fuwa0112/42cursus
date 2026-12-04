"""Record only completed games replayed using a server-issued seed."""
import json
import secrets
import subprocess
import time
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from . import auth
from .storage import db

router = APIRouter(prefix="/api/ace")
replay = Path(__file__).resolve().parents[1] / "tools" / "replay.cjs"

class StartOptions(BaseModel):
    model_config = ConfigDict(extra="forbid")
    campus: Literal["42 Tokyo"] | None = None
    rules_version: Literal[1, 2] = 1

class Choices(BaseModel):
    model_config = ConfigDict(extra="forbid")
    choices: list[str | None] = Field(min_length=1, max_length=160)

@router.post("/start")
def start(req: Request, body: StartOptions | None = None):
    campus = body.campus if body else None
    version = body.rules_version if body else 1
    with db(True) as con:
        user = auth.identify(con, req.cookies.get(auth.COOKIE))
        if user is None:
            return None
        auth.limited(("ace-start", user["id"]), 30, 60)
        seed = secrets.randbits(32)
        rid = con.execute("INSERT INTO ace_runs(uid,seed,created,campus,rules_version) VALUES(?,?,?,?,?)",
                          (user["id"],seed,int(time.time()),campus,version)).lastrowid
        return {"id":rid,"seed":seed,"campus":campus,"rules_version":version}

@router.post("/{rid}/finish")
def finish(rid: int, body: Choices, req: Request):
    with db() as con:
        uid = auth.account(con,req)["id"]
        row = con.execute("SELECT seed,ending,campus,rules_version FROM ace_runs WHERE id=? AND uid=?",(rid,uid)).fetchone()
    if row is None:
        raise HTTPException(404,"このアカウントの挑戦が見つかりません")
    if row["ending"] is not None:
        return {"ok":True}
    auth.limited(("ace-record",uid),20,60)
    if any(isinstance(x,str) and len(x)>80 for x in body.choices):
        raise HTTPException(422,"選択肢が無効です")
    try:
        result = subprocess.run(["node",str(replay)],input=json.dumps({"seed":row["seed"],"campus":row["campus"],"choices":body.choices,"rules_version":row["rules_version"]}),
                                capture_output=True,text=True,timeout=3,check=True)
        record = json.loads(result.stdout)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        raise HTTPException(422,"完了したプレイの選択履歴が必要です")
    with db(True) as con:
        con.execute("UPDATE ace_runs SET ending=?,score=?,campus=? WHERE id=? AND uid=? AND ending IS NULL",
                    (record["ending"],record["score"],record["campus"],rid,uid))
    return {"ok":True}
