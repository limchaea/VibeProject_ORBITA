"""Personal memo API checks. Runs on an isolated temporary SQLite database only."""
import http.cookiejar
import json
import socket
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
import uvicorn
from fastapi import FastAPI
from backend import store
from backend.accounts import router as accounts
from backend.workspace import router as workspace
from backend.notes import router as notes, initialize_notes


class Client:
    def __init__(self, base):
        self.base = base
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(self, path, method='GET', data=None, headers=None, expected=200):
        req = urllib.request.Request(self.base + '/api/' + path, method=method,
                                     data=json.dumps(data).encode() if data is not None else None,
                                     headers={'Content-Type': 'application/json', **(headers or {})})
        try:
            with self.opener.open(req, timeout=10) as res:
                status, result = res.status, json.load(res)
        except urllib.error.HTTPError as e:
            with e:
                status, result = e.code, json.load(e)
        assert status == expected, f'{method} {path}: expected {expected}, got {status} {result}'
        return result

    def note(self, body, **kw):
        return self.call('notes', 'POST', {'body': body}, expected=201, **kw)


class Notes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.original = store.DB_PATH
        store.DB_PATH = str(Path(cls.tmp.name) / 'notes.db')
        store.initialize()
        initialize_notes()
        initialize_notes()  # additive and repeatable
        app = FastAPI()
        app.include_router(accounts)
        app.include_router(workspace)
        app.include_router(notes)
        cls.sock = socket.socket()
        cls.sock.bind(('127.0.0.1', 0))
        cls.base = 'http://127.0.0.1:' + str(cls.sock.getsockname()[1])
        cls.server = uvicorn.Server(uvicorn.Config(app, log_level='error', lifespan='off'))
        cls.thread = threading.Thread(target=cls.server.run, kwargs={'sockets': [cls.sock]}, daemon=True)
        cls.thread.start()
        for _ in range(100):
            if cls.server.started:
                break
            time.sleep(.02)

    @classmethod
    def tearDownClass(cls):
        cls.server.should_exit = True
        cls.thread.join(4)
        store.DB_PATH = cls.original
        cls.tmp.cleanup()

    def setUp(self):
        self.a = Client(self.base)
        self.b = Client(self.base)
        self.a.call('workspace')
        self.b.call('workspace')

    def test_01_create_and_list_newest_first(self):
        first = self.a.note('  첫 메모  ')
        second = self.a.note('두 번째 메모')
        self.assertEqual(first['body'], '첫 메모')
        for key in ('id', 'createdAt', 'updatedAt'):
            self.assertIn(key, first)
        self.assertEqual([n['id'] for n in self.a.call('notes')], [second['id'], first['id']])

    def test_02_idempotent_retry(self):
        headers = {'Idempotency-Key': 'memo-retry-1'}
        one = self.a.note('재시도 메모', headers=headers)
        two = self.a.note('재시도 메모', headers=headers)
        self.assertEqual(one['id'], two['id'])
        self.assertEqual(sum(n['body'] == '재시도 메모' for n in self.a.call('notes')), 1)
        self.a.call('notes', 'POST', {'body': '다른 내용'}, headers=headers, expected=409)
        other = self.b.note('재시도 메모', headers=headers)
        self.assertNotEqual(other['id'], one['id'])

    def test_03_validation(self):
        for payload in [{'body': ''}, {'body': '   '}, {'body': '가' * 4001}, {'body': 12}, {}, {'body': '메모', 'owner': 'x'}]:
            self.a.call('notes', 'POST', payload, expected=422)
        longest = self.a.note('가' * 4000)
        self.assertEqual(len(longest['body']), 4000)
        self.a.call(f"notes/{longest['id']}", 'PUT', {'body': '  '}, expected=422)
        self.a.call(f"notes/{longest['id']}", 'PUT', {'body': '가' * 4001}, expected=422)

    def test_04_owner_scope(self):
        note = self.a.note('나만 보는 메모')
        self.assertNotIn(note['id'], [n['id'] for n in self.b.call('notes')])
        self.b.call(f"notes/{note['id']}", 'PUT', {'body': '변경'}, expected=404)
        self.b.call(f"notes/{note['id']}", 'DELETE', expected=404)
        kept = next(n for n in self.a.call('notes') if n['id'] == note['id'])
        self.assertEqual(kept['body'], '나만 보는 메모')

    def test_05_update_and_delete(self):
        note = self.a.note('수정 전')
        updated = self.a.call(f"notes/{note['id']}", 'PUT', {'body': '수정 후'})
        self.assertEqual(updated['body'], '수정 후')
        self.assertEqual(updated['createdAt'], note['createdAt'])
        self.assertGreaterEqual(updated['updatedAt'], note['createdAt'])
        self.a.call(f"notes/{note['id']}", 'DELETE')
        self.a.call(f"notes/{note['id']}", 'DELETE', expected=404)
        self.a.call(f"notes/{note['id']}", 'PUT', {'body': '복구'}, expected=404)
        self.assertNotIn(note['id'], [n['id'] for n in self.a.call('notes')])

    def test_06_requires_session(self):
        anon = Client(self.base)
        anon.call('notes', expected=401)
        anon.call('notes', 'POST', {'body': '메모'}, expected=401)

    def test_07_workspace_delete_cascades(self):
        note = self.a.note('탈퇴 시 삭제', headers={'Idempotency-Key': 'cascade-key'})
        with store.storage() as db:
            owner = db.execute('SELECT owner_id FROM personal_notes WHERE id=?', (note['id'],)).fetchone()[0]
            db.execute('DELETE FROM workspaces WHERE id=?', (owner,))
            self.assertEqual(db.execute('SELECT count(*) FROM personal_notes WHERE owner_id=?', (owner,)).fetchone()[0], 0)
            self.assertEqual(db.execute('SELECT count(*) FROM personal_note_requests WHERE owner_id=?', (owner,)).fetchone()[0], 0)


if __name__ == '__main__':
    unittest.main()
