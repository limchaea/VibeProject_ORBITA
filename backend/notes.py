"""Personal quick memos, scoped to the signed-in workspace and stored apart from application memos."""
import hashlib
from fastapi import APIRouter, HTTPException, Request
from .store import storage, utc
from .accounts import session_owner
from .validation import fail, text

router = APIRouter(prefix='/api')
LIMIT = 4000


def initialize_notes():
    """Additive schema: safe to run on every start, never touches existing tables."""
    with storage() as db:
        db.executescript('''
          CREATE TABLE IF NOT EXISTS personal_notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            body TEXT NOT NULL CHECK(length(trim(body))>0),
            created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
            UNIQUE(owner_id,id));
          CREATE INDEX IF NOT EXISTS personal_notes_owner ON personal_notes(owner_id,id);
          CREATE TABLE IF NOT EXISTS personal_note_requests (
            owner_id TEXT NOT NULL, request_key TEXT NOT NULL, fingerprint TEXT NOT NULL, note_id INTEGER NOT NULL,
            PRIMARY KEY(owner_id,request_key),
            FOREIGN KEY(owner_id,note_id) REFERENCES personal_notes(owner_id,id) ON DELETE CASCADE);
        ''')


def note_body(body):
    if not isinstance(body, dict) or set(body) - {'body'}:
        fail('메모 내용을 확인해 주세요.')
    value = body.get('body')
    if not isinstance(value, str):
        fail('메모 내용을 입력해 주세요.')
    if len(value) > LIMIT:
        fail(f'메모는 {LIMIT}자 이하로 입력해 주세요.')
    value = value.strip()
    if not value:
        fail('메모 내용을 입력해 주세요.')
    return value


def serialize(row):
    return {'id': row['id'], 'body': row['body'], 'createdAt': row['created_at'], 'updatedAt': row['updated_at']}


def find(db, owner, nid):
    return db.execute('SELECT id,body,created_at,updated_at FROM personal_notes WHERE owner_id=? AND id=?',
                      (owner, nid)).fetchone()


@router.get('/notes')
def list_notes(request: Request):
    with storage() as db:
        owner = session_owner(db, request)
        rows = db.execute('SELECT id,body,created_at,updated_at FROM personal_notes WHERE owner_id=? ORDER BY id DESC',
                          (owner,)).fetchall()
        return [serialize(r) for r in rows]


@router.post('/notes', status_code=201)
def create_note(body: dict, request: Request):
    value = note_body(body)
    key = request.headers.get('idempotency-key')
    if key is not None:
        key = text(key, 120, True)
    fingerprint = hashlib.sha256(value.encode()).hexdigest()
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner = session_owner(db, request)
        if key:
            saved = db.execute('SELECT fingerprint,note_id FROM personal_note_requests WHERE owner_id=? AND request_key=?',
                               (owner, key)).fetchone()
            if saved:
                if saved['fingerprint'] != fingerprint:
                    raise HTTPException(409, '요청 내용이 변경됐어요. 다시 시도해 주세요.')
                row = find(db, owner, saved['note_id'])
                if row:
                    return serialize(row)
        now = utc()
        nid = db.execute('INSERT INTO personal_notes(owner_id,body,created_at,updated_at) VALUES(?,?,?,?)',
                         (owner, value, now, now)).lastrowid
        if key:
            db.execute('INSERT OR REPLACE INTO personal_note_requests VALUES(?,?,?,?)', (owner, key, fingerprint, nid))
        return serialize(find(db, owner, nid))


@router.put('/notes/{nid}')
def update_note(nid: int, body: dict, request: Request):
    value = note_body(body)
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner = session_owner(db, request)
        changed = db.execute('UPDATE personal_notes SET body=?,updated_at=? WHERE owner_id=? AND id=?',
                             (value, utc(), owner, nid)).rowcount
        if not changed:
            raise HTTPException(404, '해당 메모를 찾을 수 없어요.')
        return serialize(find(db, owner, nid))


@router.delete('/notes/{nid}')
def delete_note(nid: int, request: Request):
    with storage() as db:
        owner = session_owner(db, request)
        deleted = db.execute('DELETE FROM personal_notes WHERE owner_id=? AND id=?', (owner, nid)).rowcount
        if not deleted:
            raise HTTPException(404, '해당 메모를 찾을 수 없어요.')
    return {'ok': True}
