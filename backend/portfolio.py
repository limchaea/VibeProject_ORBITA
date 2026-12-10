"""Private shared-link records. URLs are stored as text, never fetched."""
import ipaddress
import re
import unicodedata
from typing import Optional
from urllib.parse import urlsplit, urlunsplit
from fastapi import APIRouter, HTTPException, Path, Query, Request
from .accounts import session_owner
from .store import storage, utc
router = APIRouter(prefix='/api')
MAX_ID = 2**53 - 1
URL_ERROR = '사용자 이름이나 비밀번호가 없는 올바른 http:// 또는 https:// 주소를 입력해 주세요.'
LINK_MISSING = '포트폴리오 링크를 찾을 수 없어요.'
EXPERIENCE_ERROR = '내 워크스페이스에 있는 경험만 연결할 수 있어요.'
DUPLICATE = '이미 등록한 공유 링크예요. 기존 항목을 편집해 주세요.'
COLUMNS = 'id, title, url, experience_id AS experienceId, created_at, updated_at'
def initialize_portfolio():
    with storage() as db:
        db.executescript('''
            CREATE TABLE IF NOT EXISTS portfolio_links (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              owner_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
              title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 150),
              url TEXT NOT NULL CHECK(length(url) BETWEEN 1 AND 2048),
              experience_id INTEGER REFERENCES career_records(id) ON DELETE SET NULL,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              UNIQUE(owner_id,url));
            CREATE INDEX IF NOT EXISTS portfolio_experience ON portfolio_links(experience_id);
            CREATE TRIGGER IF NOT EXISTS portfolio_experience_insert BEFORE INSERT ON portfolio_links
            WHEN NEW.experience_id IS NOT NULL AND NOT EXISTS (
              SELECT 1 FROM career_records WHERE id=NEW.experience_id AND owner_id=NEW.owner_id AND kind='experience'
            ) BEGIN SELECT RAISE(ABORT,'Invalid portfolio experience'); END;
            CREATE TRIGGER IF NOT EXISTS portfolio_experience_update BEFORE UPDATE OF experience_id,owner_id ON portfolio_links
            WHEN NEW.experience_id IS NOT NULL AND NOT EXISTS (
              SELECT 1 FROM career_records WHERE id=NEW.experience_id AND owner_id=NEW.owner_id AND kind='experience'
            ) BEGIN SELECT RAISE(ABORT,'Invalid portfolio experience'); END;
        ''')
def normalized_url(value):
    if not isinstance(value, str):
        raise HTTPException(422, URL_ERROR)
    url = value.strip()
    if (not 1 <= len(url) <= 2048 or not re.match(r'https?://', url, re.I)
            or '\\' in url or any(c.isspace() or unicodedata.category(c) in ('Cc', 'Cf', 'Cs') for c in url)):
        raise HTTPException(422, URL_ERROR)
    try:
        parts = urlsplit(url)
        if not parts.hostname or '@' in parts.netloc:
            raise ValueError
        port = parts.port
        if parts.netloc.startswith('['):
            if not re.fullmatch(r'\[[0-9a-fA-F:.]+\](?::[0-9]+)?', parts.netloc):
                raise ValueError
            host = f'[{ipaddress.IPv6Address(parts.hostname).compressed}]'
        else:
            host = parts.hostname.encode('idna').decode('ascii').lower()
            if len(host) > 254 or not all(re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', label)
                                           for label in host.removesuffix('.').split('.')):
                raise ValueError
        if port is not None and port != (443 if parts.scheme == 'https' else 80):
            host = f'{host}:{port}'
        normalized = urlunsplit((parts.scheme, host, parts.path or '/', parts.query, parts.fragment))
        if len(normalized) > 2048:
            raise ValueError
        return normalized
    except (ValueError, UnicodeError):
        raise HTTPException(422, URL_ERROR) from None
def link_values(db, owner, body):
    title = body.get('title')
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 150 or any(
        unicodedata.category(c) in ('Cc', 'Cs') for c in title.strip()
    ):
        raise HTTPException(422, '자료 이름을 1~150자로 입력해 주세요.')
    url = normalized_url(body.get('url'))
    experience = body.get('experienceId')
    if experience is not None and (type(experience) is not int or not 1 <= experience <= MAX_ID or not db.execute(
        "SELECT 1 FROM career_records WHERE owner_id=? AND id=? AND kind='experience'", (owner, experience)
    ).fetchone()):
        raise HTTPException(422, EXPERIENCE_ERROR)
    return title.strip(), url, experience
def find_link(db, owner, link_id):
    return db.execute(f'SELECT {COLUMNS} FROM portfolio_links WHERE owner_id=? AND id=?', (owner, link_id)).fetchone()
@router.get('/portfolio')
def list_portfolio(request: Request, experienceId: Optional[int] = Query(None, ge=1, le=MAX_ID)):
    with storage() as db:
        owner = session_owner(db, request)
        condition = 'owner_id=?' if experienceId is None else 'owner_id=? AND experience_id=?'
        args = (owner,) if experienceId is None else (owner, experienceId)
        return [dict(row) for row in db.execute(f'SELECT {COLUMNS} FROM portfolio_links WHERE {condition} ORDER BY id DESC', args)]
@router.post('/portfolio', status_code=201)
def create_portfolio(body: dict, request: Request):
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner = session_owner(db, request)
        title, url, experience = link_values(db, owner, body)
        existing = db.execute(f'SELECT {COLUMNS} FROM portfolio_links WHERE owner_id=? AND url=?', (owner, url)).fetchone()
        if existing:
            if existing['title'] == title and existing['experienceId'] == experience:
                return dict(existing)  # A repeat after a lost response does not create another link.
            raise HTTPException(409, DUPLICATE)
        now = utc()
        link_id = db.execute('''INSERT INTO portfolio_links(owner_id,title,url,experience_id,created_at,updated_at)
                                VALUES(?,?,?,?,?,?)''', (owner, title, url, experience, now, now)).lastrowid
        return dict(find_link(db, owner, link_id))
@router.put('/portfolio/{link_id}')
def update_portfolio(body: dict, request: Request, link_id: int = Path(..., ge=1, le=MAX_ID)):
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner = session_owner(db, request)
        existing = find_link(db, owner, link_id)
        if not existing:
            raise HTTPException(404, LINK_MISSING)
        title, url, experience = link_values(db, owner, body)
        if (title, url, experience) != (existing['title'], existing['url'], existing['experienceId']):
            if db.execute('SELECT 1 FROM portfolio_links WHERE owner_id=? AND url=? AND id<>?', (owner, url, link_id)).fetchone():
                raise HTTPException(409, DUPLICATE)
            db.execute('UPDATE portfolio_links SET title=?,url=?,experience_id=?,updated_at=? WHERE owner_id=? AND id=?',
                       (title, url, experience, utc(), owner, link_id))
            return dict(find_link(db, owner, link_id))
        return dict(existing)
@router.delete('/portfolio/{link_id}')
def delete_portfolio(request: Request, link_id: int = Path(..., ge=1, le=MAX_ID)):
    with storage() as db:
        owner = session_owner(db, request)
        if not db.execute('DELETE FROM portfolio_links WHERE owner_id=? AND id=?', (owner, link_id)).rowcount:
            raise HTTPException(404, LINK_MISSING)
        return {'ok': True}
