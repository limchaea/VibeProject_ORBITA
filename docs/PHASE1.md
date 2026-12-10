# ROLEORY · Phase 1 설계 기준

## 1. IA · 사용자 흐름
홈(대시보드 / 할 일 / 통합 캘린더) → 내 커리어(프로필·학력·경력 / 희망 직무와 순위 / 경험 보관함 / 역량 매트릭스 / 핵심 강점 / 활동 기록) → 지원 관리(칸반 / 목록) → 설정(계정 / 연결 상태). 개인용 체험 공간에는 명시적으로 예시 데이터를 제공한다. 신규 계정은 빈 데이터로 시작한다. 탐색 → 기록 추가 → 원본 편집 → 홈 집계 확인. 희망 직무 수정은 프로필만 변경한다.

## 2. 단계별 범위
|단계|범위|현재 범위 밖|
|---|---|---|
|1 Foundation|독립 워크스페이스, 프로필·학력·경력, 복수 직무, 경험, 역량, 강점, 활동, 할 일, 일정, 지원 보드|외부 서비스 연결 전 실제 연동으로 표시 금지|
|2 Jobs|공고 소스, 채용 탐색, 적합도와 기업 정보|데모 공고를 실제 공고로 표시 금지|
|3 AI|동의 기반 서버 호출, 출처 있는 분석, 제안 승인|현재 AI 응답이나 점수 생성 안 함|
|4 Growth|프로젝트 상세, 포트폴리오, 문서 버전, 학습과 분석|Phase 1 UI에서 제공한 것으로 표시 금지|
|5 Automation|서버 스케줄러, 알림, 백업과 복원|현재 자동 발송 안 함|

## 3. ERD 및 소유권
```text
운영 auth.users ─1:1─ profiles
  ├─1:N─ records [experience / skill / strength / activity / application / todo / event]
  ├─1:N─ experience_skills (experience × skill)
  └─1:N─ application_stage_history
profiles.roles = 순서 있는 사용자 정의 직무 배열 (첫 번째가 1순위)
strength → experience (본인 기록만)
todo → application (본인 기록만)
calendar view ← todo.due + application.deadline + application.interview + event.date
```
직무는 경험의 부모가 아니다. 경험·역량·활동·지원은 회원이 직접 소유한다. 직무 변경은 이들 레코드를 삭제하지 않는다. 원본 삭제 시 연결만 정리한다.

## 4. 컬럼·제약조건
운영 원본 인증은 `auth.users`만 사용한다. 인증 테이블을 복제하지 않는다. `profiles.owner_id`는 PK이며 auth.users FK이다. name, roles(중복 없는 배열), purpose, education, career, bio, link, goal, timezone을 보관한다. 이메일·인증정보는 인증 영역에만 둔다.

`records`: id, owner_id NOT NULL, kind, title(공백 불가), data, created_at, updated_at. (owner_id,id) UNIQUE. 종류별 data 필드는 공통 타입과 API에서 검증한다.
- experience: situation,task,action,result,date,skillIds (연결 뷰)
- skill: level(학습 중/활용 가능/숙련),category
- strength: description,experienceIds
- activity: category,date,description
- application: company,role,stage,applied,deadline,interview,url,memo,history
- todo: done,priority,due,applicationId
- event: date,time,category,memo

`experience_skills(owner_id,experience_id,skill_id)` 복합 PK와 양쪽 소유자 FK로 교차 연결 금지. `application_stage_history(id,owner_id,application_id,stage,created_at)`은 단계 변경 시 추가한다.

## 5. 보안·삭제
운영 SQL은 `supabase/phase1.sql`에 둔다. 전체 회원 데이터에서 RLS와 본인 SELECT/INSERT/UPDATE/DELETE 정책을 사용한다. USING과 WITH CHECK 모두 `auth.uid() = owner_id`. 비공개 Storage 경로 첫 구성요소는 회원 UUID이며 접근자와 일치해야 한다. Service Role Key는 클라이언트로 전달하지 않는다. 운영 탈퇴는 재인증·명시적 확인 후 저장 파일 삭제, 연결 테이블과 개인 기록의 CASCADE 삭제, 세션 폐기를 거친다. 백업 보존 기간은 운영 전에 정책으로 고지한다. 현재 외부 파일 저장이나 이메일 발송은 연결하지 않는다.

## 6. 공통 타입
`src/lib/types.ts`를 프론트엔드 계약으로 사용한다. RecordInput / RecordItem / Kind / Profile / WorkspaceProps. owner_id는 입력으로 받지 않고 서버 세션에서 정한다. 역할·역량 이름은 사용자 입력이며 업종 고정 enum을 사용하지 않는다.

## 7. 화면 컴포넌트
App → WorkspaceShell(Sidebar,Topbar) → Dashboard(GreetingTile,ProgressRings,TodoList,Calendar,UpcomingSchedule,NextStep), CareerPage, ApplicationsPage, ExtraRecords, Settings. 공통 Modal, Icon, TaskEditor, EventEditor, 날짜 투영 유틸리티. 모바일은 접히는 내비게이션과 한 열 카드, 가로 스크롤 가능한 칸반으로 구성한다.

## 8. 데이터 접근 계약과 실행 환경
제공된 실행 환경: React/TypeScript + FastAPI + SQLite. 미리보기는 격리된 체험 세션·로컬 계정 저장소를 이용하며 Supabase 계정으로 표시하지 않는다. 운영 Supabase 전환 시 auth.users를 유일한 인증 원본으로 사용한다. 운영 설치용 SQL을 준비하되 실제 서비스에 마이그레이션을 적용했다고 표시하지 않는다.

GET /api/workspace: 본인 프로필·기록; PATCH /api/profile: 본인 정보만 수정. POST /api/records, PUT·DELETE /api/records/:id: 소유자 검증·검증 실패 시 4xx. 인증 경로 auth/register,login,logout,recover. 모든 SQL에 소유자 조건을 포함. 중복 제출 방지를 위해 저장 중 버튼 잠금과 서버 유일성 검증을 사용한다. 오류 시 폼 내용을 보존한다. 변경 완료 후 원본을 재조회해 모든 뷰를 갱신한다.

날짜는 Asia/Seoul의 달력 날짜(YYYY-MM-DD), 일정 시각은 KST HH:mm, 생성·수정 이력은 UTC로 저장한다. 캘린더 키는 kind:id:필드이다. 파생 일정 편집은 원본으로 이동하며 별도 이벤트를 생성하지 않는다.

## 9. 승인 체크리스트 (실행 전 기준)
- [ ] A/B 계정의 조회·수정·삭제 격리와 교차 연결 거절
- [ ] 재접속 후 데이터 보존, 신규 계정에 예시 데이터 없음
- [ ] 직무 순위 변경·삭제 후 기존 기록 보존
- [ ] 경험↔역량 다대다 저장 및 편집
- [ ] 강점·활동 생성/조회/수정/삭제
- [ ] 지원 단계 이력·칸반·리스트 동기화
- [ ] 할 일/지원/개인 일정의 수정·삭제가 캘린더에 반영
- [ ] 실제 분자/분모로 준비 진행률 산출, 분모 0인 경우 미설정
- [ ] 중복 제출 방지, 오류 표시와 재시도, 키보드 모달·모바일 폼
- [ ] 운영 Supabase 인증·RLS·Storage 통합 시험 (연결 후 별도 진행)
