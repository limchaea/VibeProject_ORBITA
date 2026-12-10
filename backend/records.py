import hashlib
import json
import sqlite3
from fastapi import HTTPException
from .store import utc
from .validation import text, record_data
LINKS={'experience':('skillIds','skill'), 'strength':('experienceIds','experience'), 'todo':('applicationId','application')}
def save_record(db, owner, body, rid=None, request_key=None):
    if len(json.dumps(body,ensure_ascii=False))>64000:
        raise HTTPException(413,'기록이 너무 길어요. 내용을 줄여 주세요.')
    kind=body.get('kind','')
    title=text(body.get('title',''),150,True)
    data=record_data(kind, body.get('data',{}))
    before=None
    if rid is not None:
        before=db.execute('SELECT kind,data FROM career_records WHERE owner_id=? AND id=?',(owner,rid)).fetchone()
        if not before:
            raise HTTPException(404,'해당 기록을 찾을 수 없어요.')
        if before['kind']!=kind:
            raise HTTPException(422,'기록 종류는 변경할 수 없어요.')
    else:
        fingerprint=hashlib.sha256(json.dumps([kind,title,data],sort_keys=True).encode()).hexdigest()
        if request_key:
            text(request_key,120,True)
            saved=db.execute('SELECT fingerprint,record_id FROM career_requests WHERE owner_id=? AND request_key=?',
                        (owner,request_key)).fetchone()
            if saved:
                if saved['fingerprint']!=fingerprint:
                    raise HTTPException(409,'요청 내용이 변경됐어요. 다시 시도해 주세요.')
                return saved['record_id']
    targets=[]
    if kind in LINKS:
        key, wanted=LINKS[kind]
        connected=data.pop(key)
        targets=connected if isinstance(connected,list) else ([connected] if connected else [])
        for target in targets:
            found=db.execute('SELECT 1 FROM career_records WHERE owner_id=? AND id=? AND kind=?',(owner,target,wanted)).fetchone()
            if not found:
                raise HTTPException(422,'내 워크스페이스에 있는 기록만 연결할 수 있어요.')
    now=utc()
    encoded=json.dumps(data,ensure_ascii=False)
    try:
        if rid is None:
            rid=db.execute('INSERT INTO career_records(owner_id,kind,title,data,created_at,updated_at) VALUES(?,?,?,?,?,?)',
                           (owner,kind,title,encoded,now,now)).lastrowid
            if request_key:
                db.execute('INSERT INTO career_requests VALUES(?,?,?,?)',(owner,request_key,fingerprint,rid))
        else:
            db.execute('UPDATE career_records SET title=?,data=?,updated_at=? WHERE id=? AND owner_id=?',
                       (title,encoded,now,rid,owner))
            db.execute('DELETE FROM career_links WHERE owner_id=? AND source_id=?',(owner,rid))
    except sqlite3.IntegrityError:
        raise HTTPException(409,'이미 같은 이름의 역량이 있어요. 다른 이름을 입력해 주세요.')
    db.executemany('INSERT INTO career_links VALUES(?,?,?)',[(owner,rid,t) for t in targets])
    if kind=='application' and (before is None or json.loads(before['data']).get('stage')!=data['stage']):
        db.execute('INSERT INTO career_stage_history(owner_id,application_id,stage,created_at) VALUES(?,?,?,?)',
                  (owner,rid,data['stage'],now))
    return rid
def read_records(db,owner):
    sources={r['record_id']:(r['url'],json.loads(r['analysis_input'])) for r in db.execute(
        'SELECT record_id,url,analysis_input FROM posting_fit_sources WHERE owner_id=?',(owner,))}
    links={}
    for row in db.execute('SELECT source_id,target_id FROM career_links WHERE owner_id=? ORDER BY target_id',(owner,)):
        links.setdefault(row['source_id'],[]).append(row['target_id'])
    history={}
    for row in db.execute('SELECT application_id,stage,created_at FROM career_stage_history WHERE owner_id=? ORDER BY id',(owner,)):
        history.setdefault(row['application_id'],[]).append(dict(stage=row['stage'],at=row['created_at']))
    result=[]
    for row in db.execute('SELECT id,kind,title,data,created_at,updated_at FROM career_records WHERE owner_id=? ORDER BY id',(owner,)):
        item=dict(row)
        d=json.loads(item['data'])
        if item['kind'] in LINKS:
            targets=links.get(item['id'],[])
            d[LINKS[item['kind']][0]]=(targets[0] if targets else None) if item['kind']=='todo' else targets
        if item['kind']=='application':
            d['history']=history.get(item['id'],[])
            cached=sources.get(item['id'])
            if cached and cached[0] == d.get('url'):
                item['fitSource']=cached[1]
        result.append({**item,'data':d})
    return result
