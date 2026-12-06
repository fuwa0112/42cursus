import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from fastapi import HTTPException

COOKIE = "orbit_session"
buckets = defaultdict(deque)

def limited(key, maximum=30, window=60):
    now = time.monotonic()
    attempts = buckets[key]
    while attempts and attempts[0] <= now-window:
        attempts.popleft()
    if len(attempts) >= maximum:
        raise HTTPException(429, "少し待ってから再試行してください")
    attempts.append(now)
    if len(buckets) > 2000:
        for k in list(buckets):
            if not buckets[k] or buckets[k][-1] < now-3600:
                del buckets[k]

def derive(password,salt):
    return hashlib.scrypt(password.encode(),salt=salt,n=32768,r=8,p=1,maxmem=64*1024*1024).hex()

def password_hash(password):
    salt = secrets.token_hex(16)
    return salt + "." + derive(password, bytes.fromhex(salt))

def matches(password, stored):
    salt, expected = stored.split(".")
    return hmac.compare_digest(derive(password,bytes.fromhex(salt)),expected)

def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()

def identify(con, token):
    if not token:
        return None
    return con.execute("SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE s.token=? AND expires>?",(digest(token),time.time())).fetchone()

def account(con, req):
    user = identify(con,req.cookies.get(COOKIE))
    if user is None:
        raise HTTPException(401,"ログインしてください")
    return user

def login(con,response,uid):
    token = secrets.token_urlsafe(32)
    con.execute("DELETE FROM sessions WHERE expires<=?",(time.time(),))
    con.execute("INSERT INTO sessions VALUES(?,?,?)",(digest(token),uid,int(time.time())+604800))
    response.set_cookie(COOKIE,token,secure=True,httponly=True,samesite="strict",max_age=604800)
