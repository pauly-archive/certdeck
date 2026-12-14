import os
import sqlite3
from fastapi import FastAPI
from pydantic import BaseModel
DB_PATH = "/workspace/data/app.db"
def get_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn
def init_db():
    with get_db() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
app = FastAPI()
init_db()
@app.get("/api/health")
def health():
    return {"ok": True}
# your /api CRUD routes here — open a connection per request via get_db()

from datetime import datetime, timezone
from pathlib import Path
import json
from fastapi import HTTPException

with get_db() as db:
    db.executescript('''
        CREATE TABLE IF NOT EXISTS cards(id INTEGER PRIMARY KEY, category TEXT NOT NULL, front TEXT NOT NULL, back TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS answers(id INTEGER PRIMARY KEY AUTOINCREMENT, cardId INTEGER NOT NULL, known INTEGER NOT NULL, at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, dark INTEGER NOT NULL, shuffle INTEGER NOT NULL);
        INSERT OR IGNORE INTO settings VALUES(1,0,1);
    ''')
    if db.execute('SELECT count(*) FROM cards').fetchone()[0] == 0:
        seed = json.loads((Path(__file__).resolve().parents[1] / 'cards.json').read_text())
        db.executemany('INSERT INTO cards VALUES(:id,:category,:front,:back)', seed)

class ResponseIn(BaseModel):
    cardId: int
    known: bool

class SettingsIn(BaseModel):
    dark: bool
    shuffle: bool

@app.get('/api/state')
def state():
    with get_db() as db:
        cards = [dict(r) for r in db.execute('SELECT * FROM cards ORDER BY id')]
        answers = [dict(cardId=r['cardId'], known=bool(r['known']), at=r['at']) for r in db.execute('SELECT * FROM answers ORDER BY id')]
        prefs = db.execute('SELECT * FROM settings WHERE id=1').fetchone()
        return dict(cards=cards, answers=answers, settings=dict(dark=bool(prefs['dark']), shuffle=bool(prefs['shuffle'])))

@app.post('/api/answers')
def record(body: ResponseIn):
    with get_db() as db:
        if not db.execute('SELECT 1 FROM cards WHERE id=?', (body.cardId,)).fetchone():
            raise HTTPException(404, '카드를 찾을 수 없어요.')
        at = datetime.now(timezone.utc).isoformat()
        db.execute('INSERT INTO answers(cardId,known,at) VALUES(?,?,?)', (body.cardId,body.known,at))
        return dict(cardId=body.cardId,known=body.known,at=at)

@app.put('/api/settings')
def settings(body: SettingsIn):
    with get_db() as db:
        db.execute('UPDATE settings SET dark=?,shuffle=? WHERE id=1',(body.dark,body.shuffle))
    return body

@app.delete('/api/answers')
def reset():
    with get_db() as db:
        db.execute('DELETE FROM answers')
    return {'ok': True}
