import sqlite3
import os
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
_PROJECT_DATA_DIR = Path(__file__).resolve().parents[1] / 'data'
_DEFAULT_DATA_DIR = _PROJECT_DATA_DIR if os.name == 'nt' else Path('/workspace/data')
DB_PATH = os.getenv('ORBITA_DB_PATH', str(_DEFAULT_DATA_DIR / 'app.db'))
def utc():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')
@contextmanager
def storage():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys=ON')
    try:
        with conn:
            yield conn
    finally:
        conn.close()
def initialize():
    with storage() as db:
        db.executescript('''
          CREATE TABLE IF NOT EXISTS workspaces (
            id TEXT PRIMARY KEY, email TEXT UNIQUE COLLATE NOCASE,
            credential TEXT, recovery_hash TEXT, is_demo INTEGER NOT NULL DEFAULT 1,
            profile TEXT NOT NULL, created_at TEXT NOT NULL);
          CREATE TABLE IF NOT EXISTS workspace_sessions (
            token_hash TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS career_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            kind TEXT NOT NULL CHECK(kind IN ('todo','event','application','experience','skill','strength','activity')),
            title TEXT NOT NULL CHECK(length(trim(title))>0), data TEXT NOT NULL,
            created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
            UNIQUE(owner_id,id));
          CREATE INDEX IF NOT EXISTS records_owner_kind ON career_records(owner_id,kind);
          CREATE UNIQUE INDEX IF NOT EXISTS skills_unique ON career_records(owner_id,lower(title)) WHERE kind='skill';
          CREATE TABLE IF NOT EXISTS career_links (
            owner_id TEXT NOT NULL, source_id INTEGER NOT NULL, target_id INTEGER NOT NULL,
            PRIMARY KEY(owner_id,source_id,target_id),
            FOREIGN KEY(owner_id,source_id) REFERENCES career_records(owner_id,id) ON DELETE CASCADE,
            FOREIGN KEY(owner_id,target_id) REFERENCES career_records(owner_id,id) ON DELETE CASCADE);
          CREATE TABLE IF NOT EXISTS career_stage_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,owner_id TEXT NOT NULL,application_id INTEGER NOT NULL,
            stage TEXT NOT NULL,created_at TEXT NOT NULL,
            FOREIGN KEY(owner_id,application_id) REFERENCES career_records(owner_id,id) ON DELETE CASCADE);
          CREATE TABLE IF NOT EXISTS career_requests (
            owner_id TEXT NOT NULL,request_key TEXT NOT NULL,fingerprint TEXT NOT NULL,record_id INTEGER NOT NULL,
            PRIMARY KEY(owner_id,request_key),
            FOREIGN KEY(owner_id,record_id) REFERENCES career_records(owner_id,id) ON DELETE CASCADE);
          CREATE TABLE IF NOT EXISTS login_attempts (
            attempt_key TEXT PRIMARY KEY,started_at INTEGER NOT NULL,attempts INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS posting_fit_sources (
            owner_id TEXT NOT NULL, record_id INTEGER NOT NULL, url TEXT NOT NULL,
            analysis_input TEXT NOT NULL, checked_at TEXT NOT NULL, PRIMARY KEY(owner_id,record_id),
            FOREIGN KEY(owner_id,record_id) REFERENCES career_records(owner_id,id) ON DELETE CASCADE);
        ''')
