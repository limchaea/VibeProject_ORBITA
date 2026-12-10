"""Read job-specific metadata and a few public, labelled HTML fields. Never execute scripts."""
import re
from collections import defaultdict
from html.parser import HTMLParser
from urllib.parse import urlsplit
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
LABELS = {'기업명': 'company', '회사명': 'company', '모집직무': 'role', '채용직무': 'role', '모집분야': 'role',
          '직무': 'role', '마감일': 'deadline', '접수마감일': 'deadline', '접수기간': 'period',
          '필수역량':'requiredSkills','자격요건':'requiredSkills','필수요건':'requiredSkills',
          '우대사항':'preferredSkills','우대역량':'preferredSkills'}
META = {'job:title': 'role', 'job:company': 'company', 'job:company_name': 'company',
        'job:valid_through': 'deadline', 'job:deadline': 'deadline'}
def source_type(url):
    parts = urlsplit(url)
    host, path = parts.hostname or '', parts.path.lower()
    if (host == 'saramin.co.kr' or host.endswith('.saramin.co.kr')) and (
        '/recruit/view' in path or '/jobs/relay/view' in path
    ):
        return 'saramin'
    if (host == 'jobkorea.co.kr' or host.endswith('.jobkorea.co.kr')) and ('/recruit/giread' in path or '/recruit/read' in path):
        return 'jobkorea'
    return ''
class JobHTML(HTMLParser):
    def __init__(self, url):
        super().__init__(convert_charrefs=True)
        self.site = source_type(url)
        self.values = defaultdict(set)
        self.scripts = []
        self.stack = []
        self.last_label = ''
        self.job_scopes = 0
    def value(self, key):
        values = self.values[key]
        return next(iter(values)) if len(values) == 1 else ''
    def handle_starttag(self, tag, attrs):
        a = {key: val or '' for key, val in attrs}
        prop = a.get('itemprop', '').lower()
        tp = a.get('itemtype', '').rstrip('/').lower()
        job = tp.endswith('/jobposting') or (self.stack and self.stack[-1]['job'])
        org = prop == 'hiringorganization' or (self.stack and self.stack[-1]['org'])
        if tp.endswith('/jobposting'):
            self.job_scopes += 1
        classes = a.get('class', '').split()
        key = ''
        if tag == 'meta':
            name = (a.get('property') or a.get('name', '')).lower()
            key = META.get(name, 'og' if name == 'og:title' else '')
        if tag == 'script' and a.get('type', '').split(';')[0].strip().lower() == 'application/ld+json':
            key = 'json'
        elif tag == 'title':
            key = 'page'
        elif job and prop:
            if prop == 'title':
                key = 'role'
            elif prop == 'name' and org:
                key = 'company'
            elif prop == 'validthrough':
                key = 'deadline'
            elif prop in ('skills','qualifications'):
                key = 'requiredSkills'
        if self.site:
            if tag in ('dt', 'th'):
                key = 'label'
            elif tag in ('dd', 'td') and self.last_label:
                key = self.last_label
                self.last_label = ''
            elif self.site == 'saramin' and 'company_name' in classes:
                key = 'company'
            elif self.site == 'saramin' and 'tit_job' in classes:
                key = 'title'
            elif self.site == 'jobkorea' and 'coName' in classes:
                key = 'company'
        if key and key not in ('json', 'label') and (a.get('content') or a.get('datetime')):
            self.values[key].add((a.get('content') or a['datetime']).strip())
            key = ''
        if tag not in VOID:
            if len(self.stack) >= 120:
                raise ValueError('HTML nesting limit')
            self.stack.append(dict(tag=tag, job=bool(job), org=bool(org), key=key, parts=[]))
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)
    def handle_data(self, data):
        if self.stack and self.stack[-1]['key'] == 'json':
            self.stack[-1]['parts'].append(data)
        elif not self.stack or self.stack[-1]['tag'] not in ('style', 'script'):
            for node in reversed(self.stack):
                if node['key']:
                    node['parts'].append(data)
                    break
    def handle_endtag(self, tag):
        if tag in VOID:
            return
        index = next((i for i in range(len(self.stack)-1, -1, -1) if self.stack[i]['tag'] == tag), None)
        if index is None:
            return
        for node in reversed(self.stack[index:]):
            key = node['key']
            if key == 'json':
                self.scripts.append(''.join(node['parts']))
            elif key:
                value = re.sub(r'\s+', ' ', ' '.join(node['parts'])).strip()
                if key == 'label':
                    self.last_label = LABELS.get(value.replace(' ', '').rstrip(':'), '')
                elif value:
                    self.values[key].add(value)
        del self.stack[index:]
        if tag in ('dl', 'tr'):
            self.last_label = ''
