"""Offline migration utility only. Requires Python 3.9+; no third-party packages."""
import datetime as dt
import json
import pathlib
import sqlite3
import sys
from contextlib import closing
def require(value, message):
    if not value:
        raise ValueError(message)
def flag(value):
    require(value in (0, 1), 'Expected SQLite boolean (0 or 1)')
    return bool(value)
def timestamp(value):
    t = dt.datetime.fromisoformat(str(value).replace('Z', '+00:00'))
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    return t.astimezone(dt.timezone.utc).isoformat(timespec='microseconds')
def export(source, output):
    source = pathlib.Path(source).resolve(strict=True)
    folder = pathlib.Path(output).resolve()
    folder.mkdir(mode=0o700, parents=True, exist_ok=False)
    backup = folder / 'original.sqlite3'
    with closing(sqlite3.connect(source.as_uri()+'?mode=ro', uri=True)) as src, closing(sqlite3.connect(backup)) as conn:
        src.backup(conn)
    print('Backup:', backup)
    with closing(sqlite3.connect(backup.as_uri()+'?mode=ro',uri=True)) as conn:
        conn.row_factory = sqlite3.Row
        require(conn.execute('PRAGMA integrity_check').fetchone()[0]=='ok', 'Backup integrity check failed')
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}
        for name in tables - {'cards','answers','settings'}:
            quoted = '"' + name.replace('"','""') + '"'
            require(not conn.execute('SELECT 1 FROM '+quoted+' LIMIT 1').fetchone(), 'Manual mapping needed for nonempty table: '+name)
        def read(table, columns, order):
            if table not in tables:
                return []
            cols = {r[1] for r in conn.execute('PRAGMA table_info('+table+')')}
            require(set(columns) <= cols and not (cols - set(columns) - {'id'}), 'Manual column mapping needed: '+table)
            return list(conn.execute('SELECT '+','.join(columns)+' FROM '+table+' ORDER BY '+('id' if 'id' in cols else order)))
        cards = [dict(r) for r in read('cards', ['id','category','front','back'],'rowid')]
        columns = {r[1] for r in conn.execute('PRAGMA table_info(answers)')}
        fields = ['cardId','known','at'] if 'cardId' in columns else ['card_id','known','answered_at']
        answers = [dict(cardId=r[0],known=flag(r[1]),at=timestamp(r[2])) for r in read('answers',fields,'rowid')]
        rows = read('settings',['dark','shuffle'],'rowid')
        require(len(rows)<=1,'Multiple profiles need manual mapping')
        settings = dict(dark=flag(rows[0][0]),shuffle=flag(rows[0][1])) if rows else dict(dark=False,shuffle=True)
        require(cards or not (answers or rows), 'No source cards: inspect backup before importing')
        if not cards:
            print('No records to migrate. Start Spring normally to seed cards.')
            return
        require({a['cardId'] for a in answers} <= {c['id'] for c in cards}, 'Orphaned answer: review backup')
        with (folder/'snapshot.json').open('x',encoding='utf-8') as f:
            json.dump(dict(cards=cards,answers=answers,settings=settings),f,ensure_ascii=False)
        print('Exported',len(cards),'cards and',len(answers),'answers.')
if __name__ == '__main__':
    if len(sys.argv)!=3:
        sys.exit('Usage: export_sqlite.py SOURCE.sqlite NEW_PRIVATE_DIRECTORY')
    export(*sys.argv[1:])
