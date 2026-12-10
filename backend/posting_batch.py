"""Register the user's reviewed scrapbook, without updating existing applications."""
import json
from urllib.parse import parse_qsl, urlsplit, urlencode, urlunsplit
from fastapi import APIRouter, HTTPException, Request
from .accounts import session_owner
from .records import save_record
from .store import storage
from .validation import link, text, day
router = APIRouter(prefix='/api/applications')
def comparable(url):
    # Keep meaningful posting IDs, including hash routes, but not marketing parameters.
    try:
        parsed = urlsplit(url)
        params = [(k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=True)
                  if not k.lower().startswith('utm_') and k.lower() not in {'gclid', 'fbclid'}]
        port = parsed.port
        host = (parsed.hostname or '').lower()
        if ':' in host:
            host = '[' + host + ']'
        if port and (parsed.scheme, port) not in {('http', 80), ('https', 443)}:
            host += ':' + str(port)
        fragment = parsed.fragment if parsed.fragment.startswith(('/', '!/')) else ''
        return urlunsplit((parsed.scheme.lower(), host, parsed.path or '/', urlencode(sorted(params)), fragment))
    except ValueError:
        return url
@router.post('/import-batch')
def import_batch(body: dict, request: Request):
    items = body.get('items')
    if not isinstance(items, list) or not 1 <= len(items) <= 10:
        raise HTTPException(422, '한 번에 공고 1~10개를 선택해 주세요.')
    added = 0
    with storage() as db:
        db.execute('BEGIN IMMEDIATE')
        owner = session_owner(db, request)
        known = {comparable(json.loads(row[0]).get('url', '')) for row in db.execute(
            "SELECT data FROM career_records WHERE owner_id=? AND kind='application'", (owner,))}
        for item in items:
            if not isinstance(item, dict):
                raise HTTPException(422, '공고 링크를 확인해 주세요.')
            url = link(item.get('url', ''))
            if not url:
                raise HTTPException(422, '공고 링크가 비어 있어요.')
            key = comparable(url)
            if key in known:
                continue
            title = text(item.get('title', ''), 120) or (urlsplit(url).hostname + ' 공고')[:120]
            data = dict(company=text(item.get('company', ''), 100), role=text(item.get('role', ''), 80),
                        deadline=day(item.get('deadline', '')), stage='관심 공고', url=url,
                        requiredSkills=text(item.get('requiredSkills','')), preferredSkills=text(item.get('preferredSkills','')))
            save_record(db, owner, {'kind': 'application', 'title': title, 'data': data})
            known.add(key)
            added += 1
    return {'added': added, 'skipped': len(items) - added}
