"""Single user-initiated lookup. Never creates an application or a calendar event."""
import threading
import time
from collections import deque
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Request

from .posting_fetch import PostingFetchError, fetch_posting
from .posting_parser import extract_posting
from .validation import link

router = APIRouter(prefix='/api/applications')
_slots = threading.BoundedSemaphore(6)
_lock = threading.Lock()
_attempts = deque(maxlen=2048)


def check_frequency(owner):
    now = time.monotonic()
    with _lock:
        while _attempts and _attempts[0][0] <= now - 60:
            _attempts.popleft()
        if sum(key == owner for _, key in _attempts) >= 12:
            raise HTTPException(429, '여러 공고를 연속으로 요청했어요. 1분 뒤 다시 시도해 주세요.')
        _attempts.append((now, owner))


@router.post('/import-link')
def import_link(body: dict, request: Request):
    url = link(body.get('url', ''))
    if not url or set(body) != {'url'}:
        raise HTTPException(422, '조회할 공고 링크를 입력해 주세요.')
    # This endpoint reads only a public job URL; it does not access workspace data.
    # Limit by client address because the app's accounts no longer use SQLite sessions.
    client = request.client.host if request.client else 'unknown'
    check_frequency(client)
    if not _slots.acquire(blocking=False):
        raise HTTPException(429, '공고를 불러오는 중인 사용자가 많아요. 잠시 후 다시 시도해 주세요.')
    try:
        html, source = fetch_posting(url)
        fields = extract_posting(html, source)
        if not fields:
            raise HTTPException(422, '이 페이지에서 공고 정보를 찾지 못했어요. 개별 공고 링크인지 확인해 주세요.')
        return {'fields': fields, 'sourceHost': urlsplit(source).hostname}
    except PostingFetchError as exc:
        raise HTTPException(exc.status, str(exc)) from None
    finally:
        _slots.release()
