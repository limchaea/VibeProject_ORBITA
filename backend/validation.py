from datetime import date, datetime, time
from urllib.parse import urlsplit
from fastapi import HTTPException
import re
STAGES = ['관심 공고', '지원 예정', '서류 준비 중', '지원 완료', '서류 합격', '면접 예정', '최종 합격', '불합격', '지원 취소']
KINDS = {'todo', 'event', 'experience', 'skill', 'application', 'strength', 'activity'}
def fail(message):
    raise HTTPException(422, message)
def text(value, limit=4000, required=False):
    if not isinstance(value, str) or len(value) > limit:
        fail(f'입력은 {limit}자 이하의 텍스트여야 해요.')
    result = value.strip()
    if required and not result:
        fail('필수 항목을 입력해 주세요.')
    return result
def day(value):
    value = text(value, 10)
    if value:
        try:
            if date.fromisoformat(value).isoformat() != value:
                raise ValueError
        except ValueError:
            fail('날짜를 연-월-일 형식으로 입력해 주세요.')
    return value
def clock(value):
    if not isinstance(value, str) or (value and not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d', value)):
        fail('시간을 올바르게 입력해 주세요.')
    return value
def choice(value, options):
    if value not in options:
        fail('목록에 있는 값을 선택해 주세요.')
    return value
def link(value):
    value = text(value, 2048)
    if value:
        try:
            u = urlsplit(value)
            if u.scheme not in ('https', 'http') or not u.hostname or u.username or u.password:
                raise ValueError
        except ValueError:
            fail('http 또는 https로 시작하는 주소를 입력해 주세요.')
    return value
def references(value):
    if not isinstance(value, list) or len(value) > 200 or any(type(n) is not int or n < 1 for n in value):
        fail('연결할 기록을 다시 선택해 주세요.')
    return list(dict.fromkeys(value))
def profile_patch(patch):
    limits = {'name':50, 'purpose':80, 'education':1800, 'career':1800, 'bio':1600, 'goal':140}
    out = {}
    if not isinstance(patch, dict) or set(patch)-set(limits)-{'roles','link'}:
        fail('수정할 수 없는 프로필 항목이에요.')
    for key, value in patch.items():
        if key == 'roles':
            if not isinstance(value, list) or len(value)>25:
                fail('희망 직무는 최대 25개까지 설정할 수 있어요.')
            out[key] = list(dict.fromkeys(text(role,80,True) for role in value))
        elif key == 'link':
            out[key] = link(value)
        else:
            out[key] = text(value, limits[key], key=='name')
    return out
def record_data(kind, d):
    if not isinstance(kind, str) or kind not in KINDS or not isinstance(d, dict):
        fail('등록할 수 없는 기록 유형이에요.')
    def val(k, default=''):
        return d.get(k, default)
    if kind == 'todo':
        done = val('done', False)
        if not isinstance(done, bool):
            fail('완료 여부를 확인해 주세요.')
        app = val('applicationId', None)
        if app is not None:
            references([app])
        return dict(done=done, priority=choice(val('priority','보통'),['높음','보통','낮음']),due=day(val('due')),applicationId=app)
    if kind == 'event':
        when = day(val('date'))
        if not when:
            fail('일정 날짜를 입력해 주세요.')
        return dict(date=when,time=clock(val('time')),category=choice(val('category','개인'),['개인','학습','면접','마감']),memo=text(val('memo')))
    if kind == 'experience':
        return dict(**{k:text(val(k)) for k in ['situation','task','action','result']},
                    projectRole=text(val('projectRole'),160), tools=text(val('tools'),600),
                    date=day(val('date')),skillIds=references(val('skillIds',[])))
    if kind == 'skill':
        return dict(level=choice(val('level','학습 중'),['학습 중','활용 가능','숙련']),category=text(val('category'),100))
    if kind == 'strength':
        return dict(description=text(val('description')),experienceIds=references(val('experienceIds',[])))
    if kind == 'activity':
        return dict(description=text(val('description')),date=day(val('date')),category=text(val('category','기타'),80,True))
    interview=text(val('interview'),16)
    if interview:
        day(interview[:10])
        if len(interview)>10:
            if len(interview)!=16 or interview[10]!='T':
                fail('면접 일시를 확인해 주세요.')
            clock(interview[11:])
    return dict(company=text(val('company'),120),role=text(val('role'),100),stage=choice(val('stage','관심 공고'), STAGES),
                applied=day(val('applied')), deadline=day(val('deadline')), interview=interview,
                url=link(val('url')), memo=text(val('memo')),
                requiredSkills=text(val('requiredSkills')), preferredSkills=text(val('preferredSkills')))
