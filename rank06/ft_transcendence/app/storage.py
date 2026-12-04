import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
 password TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', avatar BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS friends(low INTEGER REFERENCES users, high INTEGER REFERENCES users,
 sender INTEGER NOT NULL REFERENCES users, accepted INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(low, high), CHECK(low < high));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, sender INTEGER NOT NULL REFERENCES users,
 recipient INTEGER NOT NULL REFERENCES users, body TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS conversation ON messages(sender,recipient,id);
CREATE TABLE IF NOT EXISTS ace_runs(id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users, seed INTEGER NOT NULL,
 created INTEGER NOT NULL, ending TEXT, score INTEGER, campus TEXT, rules_version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, host INTEGER NOT NULL REFERENCES users,
 status TEXT NOT NULL, state TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS seats(code TEXT REFERENCES rooms ON DELETE CASCADE, uid INTEGER REFERENCES users,
 score INTEGER NOT NULL DEFAULT 0, choice INTEGER, outcome TEXT, PRIMARY KEY(code,uid));
CREATE TABLE IF NOT EXISTS rounds(code TEXT REFERENCES rooms ON DELETE CASCADE, turn INTEGER NOT NULL,
 uid INTEGER REFERENCES users, choice INTEGER, correct INTEGER NOT NULL, PRIMARY KEY(code,turn,uid));
CREATE INDEX IF NOT EXISTS participation ON seats(uid,outcome);
"""

@contextmanager
def db(write=False):
    path = Path(os.getenv("DB_FILE", "var/game.sqlite3"))
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path, timeout=8)
    con.row_factory = sqlite3.Row
    try:
        con.execute("PRAGMA foreign_keys=ON")
        if write:
            con.execute("BEGIN IMMEDIATE")
        yield con
        con.commit()
    finally:
        con.close()

def initialize():
    with db() as con:
        con.execute("PRAGMA journal_mode=WAL")
        con.executescript(SCHEMA)
        if "rules_version" not in [r["name"] for r in con.execute("PRAGMA table_info(ace_runs)")]:
            con.execute("ALTER TABLE ace_runs ADD COLUMN rules_version INTEGER NOT NULL DEFAULT 1")
        if "points" not in [r["name"] for r in con.execute("PRAGMA table_info(rounds)")]:
            con.execute("ALTER TABLE rounds ADD COLUMN points INTEGER NOT NULL DEFAULT 0")
            con.execute("UPDATE rounds SET points=100*correct")
