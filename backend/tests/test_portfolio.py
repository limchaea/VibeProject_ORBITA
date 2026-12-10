"""Private portfolio link checks using an isolated SQLite database."""
import sqlite3
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi import HTTPException, Request
from backend import store
from backend.accounts import COOKIE, digest
from backend.portfolio import (
    create_portfolio, delete_portfolio, initialize_portfolio, list_portfolio, update_portfolio,
)
from backend.records import save_record
from backend.workspace import delete_record
def session(token=None):
    headers = [(b'cookie', f'{COOKIE}={token}'.encode())] if token else []
    return Request({'type': 'http', 'headers': headers})
class PortfolioTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        db_path = patch.object(store, 'DB_PATH', str(Path(temp.name) / 'portfolio.db'))
        db_path.start()
        self.addCleanup(db_path.stop)
        store.initialize()
        initialize_portfolio()
        initialize_portfolio()  # Repeated application startups are additive.
        with store.storage() as db:
            for owner in ('owner-a', 'owner-b'):
                db.execute('INSERT INTO workspaces(id,is_demo,profile,created_at) VALUES(?,0,?,?)', (owner, '{}', store.utc()))
                db.execute('INSERT INTO workspace_sessions VALUES(?,?,?)', (digest(owner), owner, int(time.time()) + 300))
            self.experience = save_record(db, 'owner-a', dict(kind='experience', title='내 프로젝트', data={}))
            self.foreign = save_record(db, 'owner-b', dict(kind='experience', title='다른 계정 프로젝트', data={}))
            self.other_kind = save_record(db, 'owner-a', dict(kind='activity', title='내 활동', data={}))
        self.a = session('owner-a')
        self.b = session('owner-b')
    def assert_http_error(self, status, method, *args):
        with self.assertRaises(HTTPException) as error:
            method(*args)
        self.assertEqual(error.exception.status_code, status)
    def body(self, **overrides):
        return {'title': '프로젝트 정리', 'url': 'https://example.com/doc?mode=view#result', 'experienceId': None, **overrides}
    def test_add_update_list_and_delete(self):
        independent = create_portfolio(self.body(), self.a)
        self.assertIsNone(independent['experienceId'])
        self.assertEqual(list_portfolio(self.a, self.experience), [])
        changed = update_portfolio(self.body(title='정리한 결과', experienceId=self.experience), self.a, independent['id'])
        self.assertEqual(changed['created_at'], independent['created_at'])
        self.assertEqual(list_portfolio(self.a, self.experience), [changed])
        self.assertEqual(changed['url'], 'https://example.com/doc?mode=view#result')
        self.assertEqual(changed['title'], '정리한 결과')
        self.assertNotIn('owner_id', changed)
        self.assertEqual(delete_portfolio(self.a, independent['id']), {'ok': True})
        self.assertEqual(list_portfolio(self.a, None), [])
        self.assert_http_error(404, delete_portfolio, self.a, independent['id'])
    def test_owner_isolation_and_scope_of_duplicate_check(self):
        entry = create_portfolio(self.body(experienceId=self.experience), self.a)
        self.assertEqual(list_portfolio(self.b, None), [])
        self.assertEqual(list_portfolio(self.b, self.experience), [])
        self.assert_http_error(404, update_portfolio, self.body(title='변경'), self.b, entry['id'])
        self.assert_http_error(404, delete_portfolio, self.b, entry['id'])
        self.assertEqual(list_portfolio(self.a, None), [entry])
        copied = create_portfolio(self.body(), self.b)
        self.assertNotEqual(entry['id'], copied['id'])
        self.assertEqual(list_portfolio(self.b, None), [copied])
    def test_no_session_is_denied(self):
        unauthenticated = session()
        self.assert_http_error(401, list_portfolio, unauthenticated, None)
        self.assert_http_error(401, create_portfolio, self.body(), unauthenticated)
        self.assert_http_error(401, update_portfolio, self.body(), unauthenticated, 1)
        self.assert_http_error(401, delete_portfolio, unauthenticated, 1)
    def test_invalid_urls_and_fields_are_rejected(self):
        urls = ('', None, 42, 'javascript:noop()', 'ftp://example.com', 'https:///doc', 'https://',
                'https://user:pw@example.com', 'https://example.com:65536', 'https://bad host/path',
                'https://example.com\\path', 'https://exa\nmple.com', 'https://[::1]broken/',
                'https://example.com/' + 'a' * 2048)
        for url in urls:
            with self.subTest(url=str(url)[:80]):
                self.assert_http_error(422, create_portfolio, self.body(url=url), self.a)
        self.assert_http_error(422, create_portfolio, self.body(title='   '), self.a)
        self.assertEqual(list_portfolio(self.a, None), [])
        valid = create_portfolio(self.body(url=' HTTP://EXAMPLE.com:80/doc '), self.a)
        self.assertEqual(valid['url'], 'http://example.com/doc')
        self.assert_http_error(422, update_portfolio, self.body(url='https://'), self.a, valid['id'])
        self.assertEqual(list_portfolio(self.a, None), [valid])
    def test_duplicate_retry_and_conflicting_edit(self):
        initial = create_portfolio(self.body(url='https://Example.COM:443'), self.a)
        retry = create_portfolio(self.body(url='https://example.com/'), self.a)
        self.assertEqual(retry, initial)
        self.assert_http_error(409, create_portfolio, self.body(title='다른 이름', url=initial['url']), self.a)
        another = create_portfolio(self.body(url='https://example.com/other'), self.a)
        self.assert_http_error(409, update_portfolio, self.body(url=initial['url']), self.a, another['id'])
        self.assertEqual(list_portfolio(self.a, None), [another, initial])
    def test_experience_validation_at_create_update_and_storage(self):
        initial = create_portfolio(self.body(), self.a)
        for target in (self.foreign, self.other_kind, 123456, True, str(self.experience), 2**80):
            with self.subTest(target=target):
                self.assert_http_error(422, create_portfolio, self.body(experienceId=target), self.a)
                self.assert_http_error(422, update_portfolio, self.body(experienceId=target), self.a, initial['id'])
        with self.assertRaises(sqlite3.IntegrityError), store.storage() as db:
            db.execute('UPDATE portfolio_links SET experience_id=? WHERE id=?', (self.foreign, initial['id']))
        self.assertEqual(list_portfolio(self.a, None), [initial])
    def test_experience_delete_unlinks_owner_delete_cascades(self):
        entry = create_portfolio(self.body(experienceId=self.experience), self.a)
        other = create_portfolio(self.body(experienceId=self.foreign), self.b)
        delete_record(self.experience, self.a)
        self.assertEqual(list_portfolio(self.a, self.experience), [])
        after, = list_portfolio(self.a, None)
        self.assertEqual(after, {**entry, 'experienceId': None})
        self.assert_http_error(422, update_portfolio, self.body(experienceId=self.experience), self.b, other['id'])
        with store.storage() as db:
            exp = save_record(db, 'owner-a', dict(kind='experience', title='새 프로젝트', data={}))
        update_portfolio(self.body(experienceId=exp), self.a, entry['id'])
        with store.storage() as db:
            db.execute('DELETE FROM workspaces WHERE id=?', ('owner-a',))
            self.assertEqual(db.execute('SELECT id FROM portfolio_links ORDER BY id').fetchone()['id'], other['id'])
            self.assertEqual(db.execute('SELECT count(*) FROM portfolio_links').fetchone()[0], 1)
        self.assert_http_error(401, list_portfolio, self.a, None)
        self.assertEqual(list_portfolio(self.b, self.foreign), [other])
