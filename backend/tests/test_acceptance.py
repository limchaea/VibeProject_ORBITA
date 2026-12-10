"""Phase 1 acceptance checks. Runs on an isolated temporary SQLite database only."""
import http.cookiejar
import json
import socket
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import urllib.error
import urllib.request
from pathlib import Path
import uvicorn
from fastapi import FastAPI
from backend import store
from backend.accounts import router as accounts
from backend.workspace import router as workspace
from backend.posting_import import router as posting_import
from backend.posting_batch import router as posting_batch
from backend.fit_source import router as fit_source
class Client:
    def __init__(self, base):
        self.base = base
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def call(self, path, method='GET', data=None, headers=None, expected=200):
        req = urllib.request.Request(self.base + '/api/' + path, method=method,
                                     data=json.dumps(data).encode() if data is not None else None,
                                     headers={'Content-Type':'application/json', **(headers or {})})
        try:
            with self.opener.open(req, timeout=10) as res:
                status, result = res.status, json.load(res)
        except urllib.error.HTTPError as e:
            with e:
                status, result = e.code, json.load(e)
        assert status == expected, f'{method} {path}: expected {expected}, got {status} {result}'
        return result
    def add(self, kind, title, **data):
        return self.call('records','POST',dict(kind=kind,title=title,data=data),expected=201)['id']
class Acceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.original = store.DB_PATH
        store.DB_PATH = str(Path(cls.tmp.name)/'acceptance.db')
        store.initialize()
        app = FastAPI()
        app.include_router(accounts)
        app.include_router(workspace)
        app.include_router(posting_import)
        app.include_router(posting_batch)
        app.include_router(fit_source)
        cls.sock = socket.socket()
        cls.sock.bind(('127.0.0.1',0))
        cls.base = 'http://127.0.0.1:' + str(cls.sock.getsockname()[1])
        cls.server = uvicorn.Server(uvicorn.Config(app,log_level='error',lifespan='off'))
        cls.thread = threading.Thread(target=cls.server.run,kwargs={'sockets':[cls.sock]},daemon=True)
        cls.thread.start()
        for _ in range(100):
            if cls.server.started: break
            time.sleep(.02)
    @classmethod
    def tearDownClass(cls):
        cls.server.should_exit=True
        cls.thread.join(4)
        store.DB_PATH=cls.original
        cls.tmp.cleanup()
    def setUp(self):
        self.a=Client(self.base)
        self.b=Client(self.base)
        self.aw=self.a.call('workspace')
        self.bw=self.b.call('workspace')
    def test_01_private_guest_sessions(self):
        self.assertTrue(self.aw['profile']['isDemo'])
        self.assertEqual(self.aw,self.a.call('workspace'))
        self.assertFalse({r['id'] for r in self.aw['records']} & {r['id'] for r in self.bw['records']})
    def test_02_owner_scoped_reads_writes_deletes(self):
        rid=self.a.add('todo','내 일정',due='2026-12-11')
        self.b.call(f'records/{rid}',expected=404)
        self.b.call(f'records/{rid}','PUT',dict(kind='todo',title='변경',data={}),expected=404)
        self.b.call(f'records/{rid}','DELETE',expected=404)
        self.assertEqual(self.a.call(f'records/{rid}')['title'],'내 일정')
    def test_03_cross_owner_links(self):
        for source,target,field in [('experience','skill','skillIds'),('strength','experience','experienceIds'),('todo','application','applicationId')]:
            foreign=next(r['id'] for r in self.bw['records'] if r['kind']==target)
            value=foreign if source=='todo' else [foreign]
            self.a.call('records','POST',dict(kind=source,title='연결 확인',data={field:value}),expected=422)
    def test_04_roles_are_independent_of_records(self):
        self.a.call('profile','PATCH',{'roles':['회계','연구'],'education':'경영학 전공','career':'신입'})
        changed=self.a.call('workspace')
        self.assertEqual(changed['profile']['roles'],['회계','연구'])
        self.assertEqual(changed['records'],self.aw['records'])
        self.a.call('profile','PATCH',{'roles':[]})
        self.assertEqual(self.a.call('workspace')['records'],self.aw['records'])
    def test_05_many_to_many_skill_connections(self):
        ids=[self.a.add('skill',name,level='숙련',category='공통') for name in ['조율','관찰']]
        exps=[self.a.add('experience',name,skillIds=ids) for name in ['경험 A','경험 B']]
        self.a.call(f'records/{ids[0]}','DELETE')
        for rid in exps:
            self.assertEqual(self.a.call(f'records/{rid}')['data']['skillIds'],ids[1:])
    def test_06_strength_and_activity_crud(self):
        exp=self.a.add('experience','근거 경험',result='결과')
        for kind,data in [('strength',{'experienceIds':[exp],'description':'근거'}),('activity',{'date':'2026-12-10','category':'교육','description':'활동'})]:
            rid=self.a.add(kind,'첫 기록',**data)
            self.a.call(f'records/{rid}','PUT',dict(kind=kind,title='수정한 기록',data=data))
            row=self.a.call(f'records/{rid}')
            self.assertEqual(row['title'],'수정한 기록')
            self.assertEqual(row['data'],data)
            self.a.call(f'records/{rid}','DELETE')
            self.a.call(f'records/{rid}',expected=404)
    def test_07_application_history_and_calendar_source(self):
        events_before=[r for r in self.aw['records'] if r['kind']=='event']
        rid=self.a.add('application','지원 확인',company='연습 기업',deadline='2027-01-03',stage='관심 공고')
        data=dict(company='연습 기업',deadline='2027-01-05',stage='면접 예정',interview='2027-01-07T09:30')
        for _ in range(2):
            self.a.call(f'records/{rid}','PUT',dict(kind='application',title='지원 확인',data=data))
        row=self.a.call(f'records/{rid}')
        self.assertEqual([r['stage'] for r in row['data']['history']],['관심 공고','면접 예정'])
        self.assertEqual(row['data']['interview'],data['interview'])
        self.assertEqual([r for r in self.a.call('workspace')['records'] if r['kind']=='event'],events_before)
        todo=self.a.add('todo','지원 준비',applicationId=rid)
        self.a.call(f'records/{rid}','DELETE')
        self.assertIsNone(self.a.call(f'records/{todo}')['data']['applicationId'])
    def test_08_idempotent_create_and_validation(self):
        body=dict(kind='todo',title='한 번만 생성',data={'due':'2026-12-09'})
        key={'Idempotency-Key':'repeat-test'}
        first=self.a.call('records','POST',body,key,201)
        self.assertEqual(self.a.call('records','POST',body,key,201),first)
        self.assertEqual(len(self.a.call('workspace')['records']),len(self.aw['records'])+1)
        self.a.call('records','POST',{**body,'title':'다른 요청'},key,409)
        self.a.call('records','POST',{**body,'title':'   '},expected=422)
        self.a.call('records','POST',{**body,'data':{'due':'2026-02-31'}},expected=422)
        self.a.call('profile','PATCH',{'isDemo':False},expected=422)
    def test_09_register_relogin_recover(self):
        user=dict(name='검증 계정',email='acceptance@example.test',password='private-test-1234',roles=['연구','기획'],purpose='커리어 기록')
        response=self.a.call('auth/register','POST',user)
        fresh=self.a.call('workspace')
        self.assertFalse(fresh['profile']['isDemo'])
        self.assertEqual(fresh['records'],[])
        rid=self.a.add('event','개인 일정',date='2026-12-12',time='10:00',category='개인')
        self.b.call(f'records/{rid}',expected=404)
        self.a.call('auth/logout','POST')
        self.a.call('auth/login','POST',{'email':user['email'],'password':user['password']})
        self.assertEqual(self.a.call(f'records/{rid}')['title'],'개인 일정')
        new={'email':user['email'],'code':response['recoveryCode'],'password':'new-secret-1234'}
        self.b.call('auth/recover','POST',new)
        self.a.call(f'records/{rid}',expected=401)
        self.b.call('auth/recover','POST',new,expected=403)
        self.a.call('auth/login','POST',{'email':user['email'],'password':new['password']})
        self.assertEqual(self.a.call(f'records/{rid}')['title'],'개인 일정')
    def test_10_server_derived_statistics_inputs(self):
        todos=[r for r in self.aw['records'] if r['kind']=='todo']
        undone=next(r for r in todos if not r['data']['done'])
        before=sum(bool(r['data']['done']) for r in todos)
        self.a.call('records/'+str(undone['id']),'PUT',{**undone,'data':{**undone['data'],'done':True}})
        after=sum(bool(r['data'].get('done')) for r in self.a.call('workspace')['records'] if r['kind']=='todo')
        self.assertEqual(after,before+1)
    def test_11_two_registered_members_are_isolated(self):
        for client, name in [(self.a,'member-a'),(self.b,'member-b')]:
            client.call('auth/register','POST',dict(
                name=name,email=name+'@example.test',password='private-test-1234',roles=['연구']))
        own=self.a.add('skill','관찰 연구',level='활용 가능')
        other=self.b.add('skill','자료 해석',level='숙련')
        self.assertEqual([r['id'] for r in self.a.call('workspace')['records']],[own])
        self.assertEqual([r['id'] for r in self.b.call('workspace')['records']],[other])
        self.b.call('records/'+str(own),expected=404)
        self.a.call('records/'+str(other),'DELETE',expected=404)
        self.b.call('records','POST',dict(kind='experience',title='연결 검증',data={'skillIds':[own]}),expected=422)
    def test_12_import_draft_then_confirm(self):
        url = 'https://jobs.example.test/job/301'
        doc = {'@context':'https://schema.org','@type':'JobPosting','title':'Researcher',
               'hiringOrganization':{'@type':'Organization','name':'Test Lab'},'validThrough':'2027-02-03'}
        html = '<script type="application/ld+json">' + json.dumps(doc) + '</script>'
        with patch('backend.posting_import.fetch_posting', return_value=(html, url)):
            result = self.a.call('applications/import-link','POST',{'url':url})
            Client(self.base).call('applications/import-link','POST',{'url':url},expected=401)
        self.assertEqual(result['fields']['company'], 'Test Lab')
        self.assertEqual(result['fields']['deadline'], '2027-02-03')
        self.assertEqual(self.a.call('workspace'), self.aw)
        fields = dict(result['fields'])
        rid = self.a.add('application', fields.pop('title'), url=url, **fields)
        self.assertEqual(self.a.call(f'records/{rid}')['data']['deadline'], '2027-02-03')
        self.b.call(f'records/{rid}', expected=404)
    def test_13_unreadable_draft_never_persists(self):
        with patch('backend.posting_import.fetch_posting', return_value=('<html></html>','https://example.test')):
            self.a.call('applications/import-link','POST',{'url':'https://example.test'},expected=422)
        self.a.call('applications/import-link','POST',{'url':'bad'},expected=422)
        self.assertEqual(self.a.call('workspace'),self.aw)
    def test_14_scrap_deduplication_is_member_scoped(self):
        base = 'https://jobs.example.test/view?id=201'
        original = self.a.add('application', '기존 공고', url=base, stage='지원 완료', memo='보호할 메모')
        rows = [{'url':base+'&utm_source=share','title':'변경하지 말 것'},
                {'url':base.replace('201','202'),'company':'Test Lab','deadline':'2027-02-03'}]
        result = self.a.call('applications/import-batch','POST',{'items':rows})
        self.assertEqual(result, {'added':1,'skipped':1})
        self.assertEqual(self.a.call('applications/import-batch','POST',{'items':rows})['added'],0)
        before = self.a.call(f'records/{original}')
        self.assertEqual((before['title'],before['data']['stage'],before['data']['memo']),('기존 공고','지원 완료','보호할 메모'))
        self.assertEqual(self.b.call('applications/import-batch','POST',{'items':rows})['added'],2)
        apps = self.a.call('workspace')['records']
        new = next(r for r in apps if r['data'].get('url')==rows[1]['url'])
        self.assertEqual(new['data']['stage'],'관심 공고')
        self.assertEqual(new['data']['deadline'],'2027-02-03')
    def test_15_batch_rolls_back_and_requires_session(self):
        rows = [{'url':'https://jobs.example.test/1'}, {'url':'bad'}]
        self.a.call('applications/import-batch','POST',{'items':rows},expected=422)
        Client(self.base).call('applications/import-batch','POST',{'items':rows[:1]},expected=401)
        self.a.call('applications/import-batch','POST',{'items':rows*6},expected=422)
        self.assertEqual(self.a.call('workspace'),self.aw)
    def test_project_fields_keep_original_skill_and_star_data(self):
        skill=self.a.add('skill','문서 개선',level='활용 가능')
        data={'skillIds':[skill],'task':'기존 과제','result':'기존 결과'}
        rid=self.a.add('experience','원래 기록',**data)
        self.a.call(f'records/{rid}','PUT',{'kind':'experience','title':'원래 기록',
                    'data':{**data,'projectRole':'진행 담당','tools':'Excel','result':'수정한 결과'}})
        row=self.a.call(f'records/{rid}')['data']
        self.assertEqual((row['projectRole'],row['tools'],row['result']),('진행 담당','Excel','수정한 결과'))
        self.assertEqual((row['task'],row['skillIds']),('기존 과제',[skill]))
        self.b.call(f'records/{rid}',expected=404)
    def test_imported_requirements_persist_in_private_application(self):
        item={'url':'https://example.test/research','requiredSkills':'자료 해석','preferredSkills':'연구 기획'}
        self.a.call('applications/import-batch','POST',{'items':[item]})
        r=next(r for r in self.a.call('workspace')['records'] if r['data'].get('url')==item['url'])
        self.assertEqual((r['data']['requiredSkills'],r['data']['preferredSkills']),('자료 해석','연구 기획'))
        self.b.call(f'records/{r["id"]}',expected=404)
    def test_fit_source_is_private_cached_and_never_changes_application(self):
        url='https://jobs.example.test/archived/1'
        rid=self.a.add('application','기존 스크랩',url=url,stage='관심 공고',memo='내 메모',deadline='2027-02-02')
        before=self.a.call(f'records/{rid}')
        job={'@type':'JobPosting','title':'기획자','skills':['사용자 리서치','데이터 분석']}
        html='<script type="application/ld+json">'+json.dumps(job)+'</script>'
        route=f'applications/{rid}/fit-source'
        with patch('backend.posting_import.fetch_posting',return_value=(html,url)) as fetch:
            self.b.call(route,'POST',expected=404)
            first=self.a.call(route,'POST')
            self.assertEqual(self.a.call(route,'POST'),first)
            self.assertEqual(fetch.call_count,1)
        row=self.a.call(f'records/{rid}')
        self.assertEqual(row['data'],before['data'])
        self.assertEqual(row['fitSource']['requiredSkills'],'사용자 리서치\n데이터 분석')
        self.a.call(f'records/{rid}','PUT',{**before,'data':{**before['data'],'url':url+'/changed'}})
        self.assertNotIn('fitSource',self.a.call(f'records/{rid}'))
if __name__=='__main__':
    unittest.main()
