import json
import unittest
from backend.posting_parser import extract_posting
def markup(data):
    return '<script type="application/ld+json">' + json.dumps(data) + '</script>'
class PostingParserTests(unittest.TestCase):
    def test_explicit_skills_without_guessing(self):
        job = {'@type':'JobPosting','title':'개발자','skills':['기획','자료 해석'],
               'qualifications':'<p>회계 실무 경험</p><p>학사 학위</p>'}
        result = extract_posting(markup(job),'https://jobs.example.test/10')
        self.assertEqual(result['requiredSkills'],'기획\n자료 해석\n회계 실무 경험\n학사 학위')
        self.assertNotIn('preferredSkills',result)
    def test_separately_labelled_preferences(self):
        html = '<h1 class="tit_job">연구원</h1><dl><dt>필수역량</dt><dd>분석</dd><dt>우대사항</dt><dd>기획</dd></dl>'
        result = extract_posting(html,'https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx=81')
        self.assertEqual((result['requiredSkills'],result['preferredSkills']),('분석','기획'))
    def test_schema_graph_and_timezone(self):
        job = {'@type':['JobPosting'],'title':'R&amp;D 연구원','hiringOrganization':{'@id':'#company'},
               'validThrough':'2027-04-01T23:00:00Z'}
        org = {'@type':'Organization','@id':'#company','name':'테스트 연구소'}
        self.assertEqual(extract_posting(markup({'@graph':[org,job]}), 'https://jobs.example.test/1'),
                         {'title':'R&D 연구원','role':'R&D 연구원','company':'테스트 연구소','deadline':'2027-04-02'})
    def test_missing_is_not_inferred(self):
        page = '<meta property="og:site_name" content="플랫폼"><title>이번 주 모집</title>'
        job = {'@type':'JobPosting','title':'회계 담당자','datePosted':'2026-04-10','validThrough':'상시 채용'}
        self.assertEqual(extract_posting(page+markup(job),'https://example.test/1'),{'title':'회계 담당자','role':'회계 담당자'})
        self.assertFalse(extract_posting(page, 'https://example.test/'))
    def test_jobkorea_explicit_fields(self):
        html = '<meta property="og:title" content="예시기업 채용 - 제품 기획자 | 잡코리아">'
        html += '<dl><dt>모집 직무</dt><dd>제품 기획</dd><dt>접수기간</dt><dd>2027. 2. 1 ~ 2027. 2. 15</dd></dl>'
        self.assertEqual(extract_posting(html,'https://www.jobkorea.co.kr/Recruit/GIRead/12'),
                         {'title':'제품 기획자','company':'예시기업','role':'제품 기획','deadline':'2027-02-15'})
    def test_saramin_and_broken_deadline(self):
        html = '<div class="company_name"><a>시험 회사</a></div><h1 class="tit_job">회계팀 채용</h1>'
        html += '<dl><dt>마감일</dt><dd>2027.02.31</dd></dl>'
        self.assertEqual(extract_posting(html,'https://www.saramin.co.kr/zf_user/jobs/relay/recruit/view?rec_idx=123'),
                         {'title':'회계팀 채용','company':'시험 회사'})
    def test_microdata(self):
        html = '''<div itemscope itemtype="https://schema.org/JobPosting"><h1 itemprop="title">연구원</h1>
                  <section itemprop="hiringOrganization"><b itemprop="name">검증 기업</b></section>
                  <meta itemprop="validThrough" content="2027-04-12"></div>'''
        self.assertEqual(extract_posting(html,'https://example.test/1'),
                         {'title':'연구원','role':'연구원','company':'검증 기업','deadline':'2027-04-12'})
    def test_ambiguous_listing_and_restricted_page(self):
        jobs = [{'@type':'JobPosting','title':str(n),'url':'https://example.test/'+str(n)} for n in (1,2)]
        self.assertFalse(extract_posting(markup(jobs),'https://example.test/'))
        self.assertEqual(extract_posting(markup(jobs),'https://example.test/2')['role'],'2')
        self.assertFalse(extract_posting('<title>Access denied</title>'+markup(jobs[0]),'https://example.test/1'))
        self.assertFalse(extract_posting('<script type="application/ld+json">{</script>','https://example.test/'))
