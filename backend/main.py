import os
import sqlite3
from pathlib import Path
from fastapi import FastAPI
from pydantic import BaseModel
_PROJECT_DATA_DIR = Path(__file__).resolve().parents[1] / "data"
_DEFAULT_DATA_DIR = _PROJECT_DATA_DIR if os.name == "nt" else Path("/workspace/data")
DB_PATH = os.getenv("ORBITA_DB_PATH", str(_DEFAULT_DATA_DIR / "app.db"))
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
from backend.store import initialize
from backend.accounts import router as account_routes
from backend.workspace import router as workspace_routes
from fastapi import Request
from fastapi.responses import JSONResponse
initialize()
app.include_router(account_routes)
from backend.posting_import import router as posting_import_routes
app.include_router(workspace_routes)
from backend.posting_batch import router as posting_batch_routes
app.include_router(posting_import_routes)
app.include_router(posting_batch_routes)
from backend.notes import initialize_notes, router as notes_routes
from backend.portfolio import initialize_portfolio, router as portfolio_routes
initialize_notes()
initialize_portfolio()
app.include_router(notes_routes)
app.include_router(portfolio_routes)
from backend.fit_source import router as fit_source_routes
app.include_router(fit_source_routes)
from backend.groq_analysis import router as groq_analysis_routes
app.include_router(groq_analysis_routes)
@app.middleware('http')
async def private_api(request: Request, call_next):
    if request.method not in ('GET', 'HEAD', 'OPTIONS'):
        if request.headers.get('sec-fetch-site') == 'cross-site':
            return JSONResponse({'detail': '다른 사이트에서 변경할 수 없어요.'}, 403)
        try:
            length = int(request.headers.get('content-length', '0') or 0)
        except ValueError:
            return JSONResponse({'detail': '요청 형식을 확인해 주세요.'}, 400)
        if length > 160000:
            return JSONResponse({'detail': '입력 내용이 너무 길어요.'}, 413)
    response = await call_next(request)
    if request.url.path.startswith('/api/'):
        response.headers['Cache-Control'] = 'no-store, private'
        response.headers['X-Content-Type-Options'] = 'nosniff'
    return response
