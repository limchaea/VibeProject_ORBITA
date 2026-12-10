import json
import uuid
from fastapi import APIRouter, Request, Response, HTTPException
from .store import storage, utc
from .accounts import session_owner, start_session
from .demo import DEMO_PROFILE, populate
from .records import save_record, read_records
from .validation import profile_patch
router=APIRouter(prefix='/api')
@router.get('/workspace')
def workspace(request:Request,response:Response):
    response.headers['Cache-Control']='no-store, private'
    with storage() as db:
        owner=session_owner(db,request,False)
        if not owner:
            owner=str(uuid.uuid4())
            db.execute('INSERT INTO workspaces(id,is_demo,profile,created_at) VALUES(?,1,?,?)',
                       (owner,json.dumps(DEMO_PROFILE),utc()))
            populate(db,owner)
            start_session(db,owner,request,response)
        row=db.execute('SELECT is_demo,email,profile FROM workspaces WHERE id=?',(owner,)).fetchone()
        profile={**json.loads(row['profile']),'isDemo':bool(row['is_demo']),'email':row['email'] or ''}
        return {'workspaceId':owner,'profile':profile,'records':read_records(db,owner)}
@router.patch('/profile')
def update_profile(body:dict,request:Request):
    patch=profile_patch(body)
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner=session_owner(db,request)
        profile=json.loads(db.execute('SELECT profile FROM workspaces WHERE id=?',(owner,)).fetchone()[0])
        db.execute('UPDATE workspaces SET profile=? WHERE id=?',(json.dumps({**profile,**patch}),owner))
    return {'ok':True}
@router.post('/records',status_code=201)
def create_record(body:dict,request:Request):
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner=session_owner(db,request)
        rid=save_record(db,owner,body,request_key=request.headers.get('idempotency-key'))
    return {'id':rid}
@router.get('/records/{rid}')
def read_record(rid:int,request:Request):
    with storage() as db:
        owner=session_owner(db,request)
        result=next((r for r in read_records(db,owner) if r['id']==rid),None)
        if not result:
            raise HTTPException(404,'해당 기록을 찾을 수 없어요.')
        return result
@router.put('/records/{rid}')
def update_record(rid:int,body:dict,request:Request):
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner=session_owner(db,request)
        save_record(db,owner,body,rid)
    return {'id':rid}
@router.delete('/records/{rid}')
def delete_record(rid:int,request:Request):
    with storage() as db:
        owner=session_owner(db,request)
        deleted=db.execute('DELETE FROM career_records WHERE owner_id=? AND id=?',(owner,rid)).rowcount
        if not deleted:
            raise HTTPException(404,'해당 기록을 찾을 수 없어요.')
    return {'ok':True}
