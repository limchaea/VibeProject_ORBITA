from datetime import datetime,timedelta,timezone
from .records import save_record
EMPTY_PROFILE=dict(name='',roles=[],purpose='',education='',career='',bio='',link='',goal='')
DEMO_PROFILE={**EMPTY_PROFILE,'name':'김지우','roles':['프로덕트 디자이너','UX 리서처'],'purpose':'이직 준비 중',
              'education':'시각디자인 전공 · 학사','career':'디지털 서비스 디자인 2년',
              'bio':'사용자의 일상을 더 편리하게 만드는 경험을 디자인합니다.','goal':'프로젝트 경험 1개를 STAR로 정리하기'}
def populate(db,owner):
    '''Illustrative records for isolated demo workspaces only. No external jobs or generated analysis.'''
    now=datetime.now(timezone(timedelta(hours=9))).date()
    def dt(delta=0):
        return (now+timedelta(days=delta)).isoformat()
    def add(kind,title,**data):
        return save_record(db,owner,dict(kind=kind,title=title,data=data))
    skills=[add('skill',name,category=cat,level=level) for name,cat,level in [
        ('사용자 리서치','리서치','활용 가능'),('Figma','디자인 도구','숙련'),
        ('협업 커뮤니케이션','공통 역량','활용 가능'),('데이터 분석','분석','학습 중'),('프로토타이핑','디자인','학습 중')]]
    exp=add('experience','서비스 온보딩 경험 개선',date=dt(-28),situation='첫 방문 이용자가 다음 단계를 찾기 어려워했어요.',
            task='시작 화면의 정보 구조와 안내를 개선하는 역할을 맡았어요.',action='사용자 인터뷰를 진행하고 새로운 시작 화면을 테스트했어요.',
            result='테스트에서 이용자가 도움 없이 첫 작업을 마칠 수 있었어요.',skillIds=skills[:2])
    add('experience','디자인 시스템 협업 가이드 정리',date=dt(-14),situation='팀마다 사용하는 컴포넌트 이름이 달랐어요.',
        task='디자인·개발 간 공통 언어를 만들기로 했어요.',action='팀원과 함께 컴포넌트 사용 원칙을 문서화했어요.',
        result='리뷰에서 같은 용어로 개선 방향을 논의할 수 있었어요.',skillIds=skills[1:3])
    add('experience','모바일 탐색 화면 리디자인',date=dt(-3),situation='메뉴를 찾기 어렵다는 의견이 반복됐어요.',
        task='탐색 동선을 단순화하는 시안을 만들었어요.',action='핵심 경로를 중심으로 화면을 재구성했어요.',result='',skillIds=[skills[1]])
    add('strength','문제 해결',description='사용자 인터뷰로 불편의 원인을 찾고 개선안을 검증해요.',experienceIds=[exp])
    add('strength','협업 커뮤니케이션',description='서로 다른 관점을 듣고 팀의 공통 언어를 정리해요.',experienceIds=[])
    add('activity','사용자 리서치 워크숍',category='교육',date=dt(-10),description='인터뷰 질문 구성과 관찰 내용 정리를 연습했어요.')
    add('activity','디자인 독서 모임',category='스터디',date=dt(-5),description='읽은 내용을 실제 프로젝트에 적용하는 방법을 나누었어요.')
    app=add('application','프로덕트 디자이너 채용',company='모노랩',role='프로덕트 디자이너',stage='면접 예정',applied=dt(-8),interview=dt(1)+'T14:00',memo='체험용 지원 기록입니다. 자기소개와 프로젝트 사례를 준비해요.')
    add('application','서비스 디자인 팀 지원',company='온유스튜디오',role='서비스 디자이너',stage='서류 준비 중',deadline=dt(3),memo='체험용 지원 기록입니다.')
    add('application','UX 리서처 지원',company='라운드웍스',role='UX 리서처',stage='지원 완료',applied=dt(-3),memo='체험용 지원 기록입니다.')
    add('application','사용자 경험 디자이너',company='스텝하우스',role='UX 디자이너',stage='서류 합격',applied=dt(-10),memo='체험용 지원 기록입니다.')
    # New demo spaces only; never insert sample interests into an existing user's records.
    add('application','디자인 시스템 디자이너',company='모노랩 · 예시',role='프로덕트 디자이너',
        stage='관심 공고',requiredSkills='Figma\n사용자 리서치',preferredSkills='데이터 분석',
        memo='분석 방식을 살펴보기 위한 예시 공고이며 실제 채용 공고가 아닙니다.')
    add('todo','포트폴리오 프로젝트 소개 정리',priority='높음',due=dt())
    add('todo','면접 예상 질문 리스트 작성',priority='높음',due=dt(),applicationId=app)
    add('todo','UX 리서치 강의 1강 수강',priority='보통',due=dt())
    add('todo','커리어 프로필 업데이트',priority='낮음',done=True,due=dt())
    add('event','UX 리서치 스터디',date=dt(2),time='19:30',category='학습',memo='리서치 사례 함께 읽기')
    add('event','이번 주 커리어 돌아보기',date=dt(5),time='18:00',category='개인',memo='한 주의 경험과 배움 정리')
