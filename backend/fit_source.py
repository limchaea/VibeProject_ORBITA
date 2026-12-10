"""Read missing requirements for older bookmarks without editing the application itself."""
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit
import json
from fastapi import APIRouter, HTTPException, Request
from .accounts import session_owner
from .posting_import import import_link
from .store import storage, utc

router = APIRouter(prefix='/api/applications')

@router.post('/{rid}/fit-source')
def fit_source(rid: int, request: Request):
    with storage() as db:
        owner = session_owner(db, request)
        row = db.execute("SELECT data FROM career_records WHERE id=? AND owner_id=? AND kind='application'",
                         (rid, owner)).fetchone()
        if not row:
            raise HTTPException(404, '관심 공고가 없어요.')
        data = json.loads(row['data'])
        url = data.get('url', '')
        if data.get('stage') != '관심 공고' or not url:
            raise HTTPException(422, '원문 링크가 있는 관심 공고만 조회할 수 있어요.')
        cached = db.execute('SELECT * FROM posting_fit_sources WHERE owner_id=? AND record_id=? AND url=?',
                            (owner,rid,url)).fetchone()
        if cached and datetime.fromisoformat(cached['checked_at']) > datetime.now(timezone.utc) - timedelta(days=1):
            return json.loads(cached['analysis_input'])
    # Reuse the user-initiated import's address, size, access-policy and frequency limits.
    try:
        result = import_link({'url':url},request)
        fields = result['fields']
        source = {'requiredSkills':fields.get('requiredSkills',''), 'preferredSkills':fields.get('preferredSkills',''),
                  'sourceHost':result['sourceHost'], 'message':'', 'checkedAt':utc()}
        if not (source['requiredSkills'] or source['preferredSkills']):
            source['message'] = '원문에 구분된 요건이 없어요. 공고 요건을 직접 입력할 수 있어요.'
    except HTTPException as exc:
        if exc.status_code in (401,429) or exc.status_code >= 500:
            raise
        source = {'requiredSkills':'','preferredSkills':'','sourceHost':urlsplit(url).hostname or '',
                  'message':str(exc.detail),'checkedAt':utc()}
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        if session_owner(db,request) != owner:
            raise HTTPException(401, '워크스페이스가 변경됐어요. 다시 열어 주세요.')
        current = db.execute('SELECT data FROM career_records WHERE owner_id=? AND id=?', (owner,rid)).fetchone()
        if not current or json.loads(current['data']).get('url') != url:
            raise HTTPException(409,'공고 링크가 변경됐어요. 목록을 새로고침해 주세요.')
        db.execute('''INSERT INTO posting_fit_sources (owner_id,record_id,url,analysis_input,checked_at)
            VALUES(?,?,?,?,?) ON CONFLICT(owner_id,record_id) DO UPDATE SET
            url=excluded.url,analysis_input=excluded.analysis_input,checked_at=excluded.checked_at''',
            (owner,rid,url,json.dumps(source,ensure_ascii=False),source['checkedAt']))
    return source
