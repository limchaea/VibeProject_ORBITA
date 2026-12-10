import hashlib
import hmac
import json
import re
import secrets
import time
import uuid
from fastapi import APIRouter, HTTPException, Request, Response
from .store import storage, utc
from .validation import fail, profile_patch, text
from .demo import EMPTY_PROFILE

router = APIRouter(prefix='/api/auth')
COOKIE = 'roleory_workspace_session'
TTL = 60 * 60 * 24 * 30


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 600000)
    return salt + ':' + hashed.hex()


def credentials(body, new=False):
    email = text(body.get('email',''),254,True).lower()
    pw = body.get('password','')
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email):
        fail('올바른 이메일 주소를 입력해 주세요.')
    if not isinstance(pw,str) or len(pw)>128 or not pw or (new and len(pw)<8):
        fail('비밀번호는 8자 이상, 128자 이하로 입력해 주세요.')
    return email,pw


def session_owner(db, request, required=True):
    token = request.cookies.get(COOKIE,'')
    row = db.execute('SELECT owner_id FROM workspace_sessions WHERE token_hash=? AND expires_at>?',
                     (digest(token),int(time.time()))).fetchone() if token else None
    if row:
        return row['owner_id']
    if required:
        raise HTTPException(401,'세션이 만료됐어요. 다시 로그인해 주세요.')
    return None


def start_session(db, owner, request, response):
    token=secrets.token_urlsafe(40)
    old=request.cookies.get(COOKIE,'')
    db.execute('DELETE FROM workspace_sessions WHERE token_hash=? OR expires_at<=?',(digest(old),int(time.time())))
    db.execute('INSERT INTO workspace_sessions VALUES(?,?,?)',(digest(token),owner,int(time.time())+TTL))
    secure = request.url.scheme=='https' or request.headers.get('x-forwarded-proto','').split(',')[0]=='https'
    response.set_cookie(COOKIE, token, max_age=TTL, httponly=True, secure=secure, samesite='lax', path='/')
    response.headers['Cache-Control']='no-store'


def throttle(request, email):
    now=int(time.time())
    client=request.client.host if request.client else 'local'
    key=digest(f'{client}:{email}')
    with storage() as db:
        db.execute('DELETE FROM login_attempts WHERE started_at<?',(now-900,))
        db.execute('INSERT INTO login_attempts VALUES(?,?,1) ON CONFLICT(attempt_key) DO UPDATE SET attempts=attempts+1',
                   (key,now))
        attempts=db.execute('SELECT attempts FROM login_attempts WHERE attempt_key=?',(key,)).fetchone()[0]
    if attempts>25:
        raise HTTPException(429,'시도 횟수가 많아요. 15분 후 다시 시도해 주세요.')


@router.post('/register')
def register(body:dict, request:Request,response:Response):
    email,pw=credentials(body,True)
    throttle(request,email)
    profile=profile_patch({k:body[k] for k in ('name','roles','purpose') if k in body})
    if not profile.get('name'):
        fail('이름 또는 닉네임을 입력해 주세요.')
    hashed=password_hash(pw)
    owner=str(uuid.uuid4())
    code=secrets.token_hex(12).upper()
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        if db.execute('SELECT 1 FROM workspaces WHERE email=?',(email,)).fetchone():
            raise HTTPException(409,'이메일을 사용할 수 없어요. 로그인하거나 다른 이메일을 사용해 주세요.')
        db.execute('INSERT INTO workspaces VALUES(?,?,?,?,0,?,?)',
                   (owner,email,hashed,digest(code),json.dumps({**EMPTY_PROFILE,**profile}),utc()))
        start_session(db,owner,request,response)
    return {'ok':True,'recoveryCode':code}


@router.post('/login')
def login(body:dict,request:Request,response:Response):
    email,pw=credentials(body)
    throttle(request,email)
    with storage() as db:
        row=db.execute('SELECT id,credential FROM workspaces WHERE email=? AND is_demo=0',(email,)).fetchone()
        stored=row['credential'] if row else ('00'*16+':'+'00'*32)
        if not hmac.compare_digest(password_hash(pw,stored.split(':')[0]),stored) or not row:
            raise HTTPException(401,'이메일 또는 비밀번호를 확인해 주세요.')
        start_session(db,row['id'],request,response)
    return {'ok':True}


@router.post('/logout')
def logout(request:Request,response:Response):
    with storage() as db:
        db.execute('DELETE FROM workspace_sessions WHERE token_hash=?',(digest(request.cookies.get(COOKIE,'')),))
    response.delete_cookie(COOKIE,path='/')
    return {'ok':True}


@router.post('/recover')
def recover(body:dict,request:Request):
    email,pw=credentials(body,True)
    throttle(request,email)
    code=text(body.get('code',''),100,True).upper()
    replacement=secrets.token_hex(12).upper()
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        row=db.execute('SELECT id,recovery_hash FROM workspaces WHERE email=? AND is_demo=0',(email,)).fetchone()
        if not row or not hmac.compare_digest(digest(code),row['recovery_hash']):
            raise HTTPException(403,'이메일과 복구 코드를 확인해 주세요.')
        db.execute('UPDATE workspaces SET credential=?,recovery_hash=? WHERE id=?',
                   (password_hash(pw),digest(replacement),row['id']))
        db.execute('DELETE FROM workspace_sessions WHERE owner_id=?',(row['id'],))
    return {'ok':True,'recoveryCode':replacement}
