"""Conservative extraction from a single public posting; no data or network writes."""
import json
import re
from datetime import date, datetime, timedelta, timezone
from html import unescape
from urllib.parse import urldefrag, urljoin
from .posting_html import JobHTML
LIMITS = {'title': 120, 'company': 100, 'role': 80, 'deadline': 10}
DATE = r'(\d{4})\s*(?:[-./]|년)\s*(\d{1,2})\s*(?:[-./]|월)\s*(\d{1,2})(?!\d)'
NON_JOB = re.compile(r'access denied|just a moment|not found|forbidden|captcha|로그인[ ]*[|–-]|접근이 제한|페이지를 찾을 수 없', re.I)
KST = timezone(timedelta(hours=9))
def clean(value):
    if not isinstance(value, str):
        return ''
    value = unescape(value[:8000])
    return ' '.join(re.sub(r'<[^<>]{1,200}>', ' ', value).split())
def day(value, period=False):
    value = clean(value)
    if not value or any(word in value for word in ('상시', '채용시', '채용 시', '충원 시')):
        return ''
    if 'T' in value:
        try:
            dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
            return (dt.astimezone(KST) if dt.tzinfo else dt).date().isoformat()
        except (ValueError, OverflowError):
            return ''
    matches = re.findall(DATE, value)
    if len(matches) != (2 if period else 1):
        return ''
    try:
        return date(*map(int, matches[-1])).isoformat()
    except ValueError:
        return ''
def objects(value):
    todo = [value]
    while todo:
        node = todo.pop()
        if isinstance(node, list):
            todo.extend(node)
        if isinstance(node, dict):
            yield node
            todo.extend(item for item in node.values() if isinstance(item, (dict, list)))
def is_type(node, wanted):
    types = node.get('@type', '')
    types = types if isinstance(types, list) else [types]
    return any(isinstance(s, str) and s.rstrip('/').rsplit('/', 1)[-1].split(':')[-1] == wanted for s in types)
def org_name(value, by_id):
    if isinstance(value, list):
        names = {org_name(v, by_id) for v in value if not isinstance(v, list)} - {''}
        return names.pop() if len(names) == 1 else ''
    if isinstance(value, dict):
        ref = value.get('@id')
        if not value.get('name') and isinstance(ref, str):
            value = by_id.get(ref, value)
        return clean(value.get('name') or value.get('legalName'))
    return clean(value)
def extract_posting(html: str, url: str) -> dict[str, str]:
    doc = JobHTML(url)
    try:
        doc.feed(html)
        doc.close()
    except (ValueError, AssertionError, RecursionError):
        return {}
    if NON_JOB.search(doc.value('page')) or NON_JOB.search(doc.value('og')):
        return {}
    postings, by_id = [], {}
    for script in doc.scripts:
        try:
            raw = json.loads(script.strip().lstrip('\ufeff'))
        except (ValueError, RecursionError):
            continue
        for obj in objects(raw):
            if isinstance(obj.get('@id'), str) and (obj.get('name') or obj.get('legalName')):
                by_id[obj['@id']] = obj
            if is_type(obj, 'JobPosting'):
                postings.append(obj)
    if len(postings) > 1:
        target = urldefrag(url).url
        postings = [p for p in postings if isinstance(p.get('url'), str) and urldefrag(urljoin(url, p['url'])).url == target]
        if len(postings) != 1:
            return {}
    post = postings[0] if postings else {}
    role = clean(post.get('title')) or doc.value('role')
    title = clean(post.get('title')) or doc.value('title')
    company = org_name(post.get('hiringOrganization'), by_id) or doc.value('company')
    deadline = day(post.get('validThrough')) or day(doc.value('deadline')) or day(doc.value('period'), period=True)
    if not postings and doc.job_scopes > 1:
        return {}
    if doc.site and not title:
        label = doc.value('og') or doc.value('page')
        label = re.sub(r'\s*[-|–]\s*(?:사람인|잡코리아)\s*$', '', label).strip()
        if label and label not in ('사람인', '잡코리아', '로그인', '채용정보', '채용공고'):
            title = label
            # Only interpret the publisher's explicit recruiting-company/title pairs.
            pair = re.fullmatch(r'\[([^\[\]]{1,100})\]\s+(.+)', label) if doc.site == 'saramin' else re.fullmatch(r'(.{1,100}?)\s+채용\s*[-–]\s*(.+)', label)
            if pair:
                if not company and pair[1] not in ('신입', '경력', '정규직', '인턴', '신입/경력'):
                    company = pair[1]
                title = pair[2]
    if not (title or company or role):
        return {}
    fields = dict(title=title or role, company=company, role=role, deadline=deadline)
    fields = {key: clean(value)[:LIMITS[key]] for key, value in fields.items() if clean(value)}
    # Only labelled requirements, never the job title, marketing copy or a guessed skill list.
    def requirements(value):
        parts = value if isinstance(value, list) else [value]
        result = []
        for part in parts:
            if isinstance(part, dict):
                part = part.get('name')
            if isinstance(part, str):
                for line in re.split(r'(?:<br\s*/?>|</li>|</p>|\n)', part[:16000], flags=re.I):
                    line = clean(line)
                    if line and line not in result:
                        result.append(line)
        return '\n'.join(result)[:4000]
    required = []
    for key in ('skills', 'qualifications', 'experienceRequirements', 'educationRequirements'):
        value = requirements(post.get(key))
        if value:
            required.extend(value.splitlines())
    required = '\n'.join(dict.fromkeys(required + [doc.value('requiredSkills')])).strip()[:4000]
    if required:
        fields['requiredSkills'] = required
    preferred = requirements(doc.value('preferredSkills'))
    if preferred:
        fields['preferredSkills'] = preferred
    return fields
