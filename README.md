# ORBITA · Find your own orbit.

> **Build Your Own Career Story.**
>
> 자신만의 방향과 속도로 커리어를 만들어 가는 개인 맞춤형 커리어 워크스페이스.

ORBITA는 개인의 경험과 역량을 체계적으로 기록하고, 다양한 커리어 목표와 연결할 수 있도록 돕는 플랫폼입니다.

학력, 경력, 프로젝트, 활동, 역량 등 흩어져 있는 커리어 정보를 한곳에 모으고, 이를 채용공고 분석과 지원 관리에 활용할 수 있습니다.

단순히 지원 현황을 기록하는 데 그치지 않고, 지금까지 쌓아온 경험을 이해하고 다음 커리어 방향을 찾아갈 수 있도록 설계했습니다.

---

# 1. Project Overview

## 1-1. 기획 배경

커리어를 준비하는 과정에서는 다양한 정보가 여러 곳에 흩어지기 쉽습니다.

이력서에 작성한 경력, 프로젝트에서 수행한 역할, 활동을 통해 얻은 역량, 지원했던 기업과 채용공고 등이 각각 분리되어 관리되면서 필요한 정보를 다시 정리해야 하는 번거로움이 발생합니다.

또한 여러 직무에 지원하거나 새로운 커리어 목표를 설정할 때마다 기존 경험을 다시 선별하고 정리해야 합니다.

ORBITA는 이러한 문제에서 출발했습니다.

개인의 경험을 일회성 지원서에 사용하는 정보가 아니라, 지속적으로 축적하고 재활용할 수 있는 개인의 커리어 자산으로 바라봅니다.

## 1-2. 프로젝트 정보

| 항목           | 내용                                               |
| -------------- | -------------------------------------------------- |
| Project Name   | ORBITA                                             |
| Project Type   | Personal Project                                   |
| Service        | Personal Career Workspace                          |
| Concept        | 개인 맞춤형 커리어 관리 및 성장 플랫폼             |
| Target Users   | 취업 준비생, 대학생, 재직자, 이직 준비자, 프리랜서 |
| Development    | React, TypeScript, Vite, FastAPI, Firebase         |
| AI Integration | Groq API                                           |
| Status         | Development & Testing                              |

## 1-3. 프로젝트 목표

| Goal                  | Description                                            |
| --------------------- | ------------------------------------------------------ |
| Career Archive        | 학력, 경력, 경험, 프로젝트, 활동 및 역량을 한곳에 기록 |
| Career Planning       | 여러 희망 직무와 목표를 설정하고 우선순위 관리         |
| Experience Connection | 경험과 역량을 연결해 개인의 강점과 성과를 구조화       |
| Job Fit Analysis      | 채용공고의 요구사항과 개인의 경험 및 역량 비교         |
| Integrated Management | 지원 현황, 할 일, 일정 및 개인 메모 통합 관리          |
| Personal Ownership    | 개인의 커리어 데이터를 직접 소유하고 관리              |

## 1-4. 주요 사용자

- **취업 준비생**: 경험 정리, 직무 탐색, 지원 현황 관리
- **대학생**: 프로젝트 및 대외활동 기록, 역량 축적
- **재직자**: 경력 관리, 업무 성과 기록, 다음 목표 설정
- **이직 준비자**: 직무별 경험 재구성, 채용공고 비교
- **프리랜서**: 프로젝트 및 작업 이력 관리

## 1-5. 핵심 가치

| Value       | Description                                       |
| ----------- | ------------------------------------------------- |
| Ownership   | 개인이 자신의 커리어 데이터를 직접 소유하고 관리  |
| Continuity  | 경험과 성과를 지속적으로 축적                     |
| Flexibility | 여러 직무와 목표에 맞춰 기존 경험을 재구성        |
| Insight     | 경험과 역량을 연결해 자신의 강점과 성장 방향 파악 |
| Privacy     | 개인 데이터의 독립적인 저장과 접근 권한 관리      |

## 1-6. 설계 원칙

- 개인별 워크스페이스를 기반으로 데이터 분리
- 한 번 기록한 경험을 여러 직무와 지원 건에 재사용
- 경험과 역량의 연결 관계를 통해 커리어 데이터의 활용도 향상
- 분석 결과에 확인 가능한 데이터 근거 제공
- 원문에 없는 정보나 확인되지 않은 성과를 임의로 생성하지 않음
- 자동화보다 사용자의 확인과 선택을 우선
- 개인 정보와 커리어 데이터의 비공개 원칙 유지

---

# 2. Information Architecture

ORBITA는 개인의 커리어 정보를 중심으로 지원 관리, 일정 관리, 개인 기록 및 소규모 커뮤니티를 연결하는 구조입니다.

| Category         | Main Features                                    |
| ---------------- | ------------------------------------------------ |
| Home             | 커리어 목표, 준비 현황, 할 일, 통합 캘린더       |
| Career           | 프로필, 희망 직무, STAR 경험, 역량, 강점, 활동   |
| Applications     | 관심 공고, 지원 관리, 칸반, 리스트, Job Fit 분석 |
| Tasks & Calendar | 할 일, 일정, 우선순위, 지원 연결                 |
| Personal Notes   | 개인 메모 및 기록                                |
| Portfolio        | 프로젝트 및 포트폴리오 자료 링크                 |
| OUR ORBIT        | 친구, 스터디 그룹, 공유 일정                     |

---

# 3. System Architecture

ORBITA는 React 기반 프런트엔드, Firebase 기반 인증 및 데이터 저장소, FastAPI 백엔드, Groq AI API로 구성됩니다.

각 계층의 역할을 분리해 사용자 인터페이스, 회원 데이터 관리, 외부 API 통신 및 AI 분석을 처리합니다.

## 3-1. Architecture Overview

```mermaid
flowchart TB
    USER["User"]

    subgraph FRONTEND["Frontend · React + TypeScript + Vite"]
        UI["User Interface"]
        WORKSPACE["Workspace Management"]
        CAREER["Career & Application Management"]
        ORBIT["OUR ORBIT"]
        API_CLIENT["API Client"]
    end

    subgraph FIREBASE["Firebase"]
        AUTH["Firebase Authentication"]
        FIRESTORE["Cloud Firestore"]
        RULES["Firestore Security Rules"]
    end

    subgraph BACKEND["Backend · FastAPI"]
        API["REST API"]
        TOKEN["Firebase ID Token Verification"]
        SELECT["Member Data Selection"]
        PARSER["Job Posting Parser"]
        ANALYSIS["Job Fit Analysis"]
    end

    GROQ["Groq API"]

    USER --> UI
    UI --> WORKSPACE
    UI --> CAREER
    UI --> ORBIT

    WORKSPACE --> AUTH
    CAREER --> FIRESTORE
    ORBIT --> FIRESTORE
    FIRESTORE --> RULES

    API_CLIENT --> API
    API --> TOKEN
    TOKEN --> SELECT
    SELECT --> FIRESTORE
    API --> PARSER
    API --> ANALYSIS
    ANALYSIS --> GROQ
    GROQ --> ANALYSIS
    ANALYSIS --> API
    PARSER --> API
    API --> API_CLIENT
    API_CLIENT --> UI
```

## 3-2. Technology Stack

| Layer          | Technology               | Responsibility                    |
| -------------- | ------------------------ | --------------------------------- |
| Frontend       | React                    | 사용자 인터페이스 및 화면 구성    |
| Language       | TypeScript               | 정적 타입 및 데이터 계약 관리     |
| Build Tool     | Vite                     | 개발 서버 및 프런트엔드 빌드      |
| Authentication | Firebase Authentication  | 이메일·비밀번호 회원 인증         |
| Database       | Cloud Firestore          | 회원별 커리어 및 그룹 데이터 저장 |
| Access Control | Firestore Security Rules | 데이터 소유권 및 접근 권한 검증   |
| Backend        | Python · FastAPI         | REST API 및 서버 측 처리          |
| AI Integration | Groq API                 | 채용공고 및 경험 비교 설명 생성   |
| AI Model       | `openai/gpt-oss-120b`    | AI 분석 모델                      |
| Job Parsing    | FastAPI Parser           | 공개 채용공고 원문 조회 및 파싱   |

## 3-3. Workspace Data Architecture

ORBITA는 체험 워크스페이스와 회원 워크스페이스를 분리합니다.

```mermaid
flowchart TB
    APP["ORBITA"]

    APP --> DEMO["Demo Workspace"]
    APP --> MEMBER["Personal Workspace"]

    DEMO --> LOCAL["Browser Storage"]
    LOCAL --> SAMPLE["Example Records"]

    MEMBER --> AUTH["Firebase Authentication"]
    AUTH --> UID["User UID"]
    UID --> DB["Cloud Firestore"]
    DB --> USERDATA["users/{uid}"]

    USERDATA --> PROFILE["Profile & Career"]
    USERDATA --> EXPERIENCE["Experiences & Skills"]
    USERDATA --> APPLICATIONS["Applications & Job Fit"]
    USERDATA --> TASKS["Tasks & Calendar"]
    USERDATA --> NOTES["Personal Notes"]
    USERDATA --> PORTFOLIO["Portfolio Links"]
```

**Demo Workspace**

- 설명용 초기 기록 제공
- 브라우저 저장소에 체험 데이터 보관
- Firebase 회원 데이터와 분리

**Personal Workspace**

- Firebase Authentication으로 회원 인증
- 사용자 UID를 기준으로 데이터 소유권 관리
- Cloud Firestore에 회원별 기록 저장
- 다른 회원의 데이터 접근 제한

## 3-4. AI Job Fit Analysis Architecture

AI 분석은 프런트엔드에서 Groq API를 직접 호출하지 않고 FastAPI 서버를 통해 처리합니다.

```mermaid
sequenceDiagram
    actor User
    participant Frontend
    participant Firebase
    participant Backend as FastAPI
    participant Firestore
    participant Groq

    User->>Frontend: Job Fit Analysis 요청
    Frontend->>Firebase: ID Token 확인
    Firebase-->>Frontend: Firebase ID Token
    Frontend->>Backend: 분석 요청 + ID Token
    Backend->>Firebase: ID Token 검증
    Firebase-->>Backend: 인증된 UID
    Backend->>Firestore: 동일 회원의 관련 기록 조회
    Firestore-->>Backend: 경험·역량·프로젝트 데이터
    Backend->>Backend: 분석 자료 선별 및 구성
    Backend->>Groq: 통합 분석 요청
    Groq-->>Backend: 구조화된 분석 결과
    Backend->>Firestore: 분석 이력 저장
    Firestore-->>Backend: 저장 결과
    Backend-->>Frontend: 분석 결과 반환
    Frontend-->>User: 분석 결과 표시
```

**Analysis Process**

1. 사용자가 관심 공고의 AI 분석을 직접 요청합니다.
2. 프런트엔드가 Firebase ID Token을 전달합니다.
3. FastAPI 서버가 토큰을 검증하고 회원 UID를 확인합니다.
4. 해당 UID의 Firestore 기록에서 분석에 필요한 경험, 역량, 프로젝트 정보를 선별합니다.
5. Groq API에 채용공고와 관련 자료를 전달해 통합 분석을 수행합니다.
6. 분석 결과를 `users/{uid}/jobFitAnalyses`에 저장합니다.
7. 프런트엔드에 분석 결과를 반환합니다.

**Analysis Policy**

- AI 분석은 사용자 요청 시에만 실행
- 기존 규칙 기반 적합도 점수 유지
- AI는 채용공고 구조화 및 경험 비교 설명 담당
- 원문에 없는 정보는 생성하지 않음
- 이름, 이메일, 전화번호, 주소 등 개인 식별 정보 제외
- Firebase ID Token 검증 후 회원별 데이터 접근

## 3-5. Data Architecture

회원 데이터는 Firebase UID를 기준으로 관리합니다.

```text
Firestore
│
├── users/
│   └── {uid}/
│       ├── profile
│       ├── career
│       ├── experiences
│       ├── skills
│       ├── activities
│       ├── applications
│       ├── tasks
│       ├── calendarEvents
│       ├── notes
│       ├── portfolioLinks
│       └── jobFitAnalyses
│
├── orbitProfiles/
├── friendRequests/
├── friendships/
└── studyGroups/
```

※ 위 트리는 개념적인 데이터 영역을 나타냅니다. 실제 문서 및 하위 컬렉션 경로는 프로젝트의 Firestore 구현과 `firestore.rules`를 기준으로 합니다.

**Data Ownership**

- 개인 커리어 데이터: `users/{uid}` 아래 회원별 관리
- 친구 및 공개 프로필: `orbitProfiles`
- 친구 요청: `friendRequests`
- 친구 관계: `friendships`
- 스터디 그룹: `studyGroups`
- 공유 데이터: 그룹 멤버십과 Firestore Security Rules를 통해 접근 제어

## 3-6. Backend API & Development Environment

**Local Development Flow**

```text
Browser
   │
   ▼
Vite Dev Server
   │
   ├── Frontend Assets
   │
   └── /api/*
          │
          ▼
     FastAPI :8000
          │
          ├── Job Posting Parser
          │
          ├── Firebase ID Token Verification
          │
          └── Groq Job Fit Analysis
```

- 프런트엔드 개발 서버: Vite
- 백엔드 서버: FastAPI
- 로컬 API 주소: `http://127.0.0.1:8000`
- Vite `/api/` 프록시를 통해 FastAPI 요청 전달
- 운영 환경에서는 FastAPI 배포 및 `/api` 연결을 별도로 구성해야 함

## 3-7. Security & Environment Management

| Area                  | Policy                            |
| --------------------- | --------------------------------- |
| Authentication        | Firebase Authentication           |
| User Identification   | Firebase UID                      |
| Database Access       | Firestore Security Rules          |
| Server Authentication | Firebase ID Token Verification    |
| AI API Key            | FastAPI 서버 환경변수             |
| Firebase Project      | `FIREBASE_PROJECT_ID`             |
| Secret Management     | `.env` 및 Git 제외 설정           |
| Personal Data         | AI 분석에 불필요한 식별 정보 제외 |

Groq API Key는 서버에서만 사용하며 프런트엔드에 노출하지 않습니다.

Firebase Admin SDK와 클라이언트 SDK의 권한 적용 방식은 구분하며, 서버에서도 회원 UID 검증과 데이터 소유권 검사를 수행합니다.

---

# 4. 이번 구현

## 4-1. Home · 커리어 대시보드

- 회원 프로필과 목표
- 실제 기록 기반의 준비 현황
- 할 일 및 통합 캘린더
- 다가오는 일정
- 규칙 기반 다음 행동 제안

## 4-2. Career · 커리어 아카이브

- 학력 및 경력 소개 관리
- 여러 희망 직무와 우선순위 설정
- STAR 방식의 경험 기록
- 역량 등록 및 경험과의 다대다 연결
- 경험 근거가 있는 핵심 강점 관리
- 대외활동 및 기타 활동 기록
- 프로젝트별 역할, 기술, 결과 관리

## 4-3. Applications · 지원 관리

- 9단계 칸반 및 리스트 뷰
- 검색 및 지원 단계 필터
- 마감일과 면접 일정 관리
- 지원 정보 원본 편집
- 서버에서 생성하는 단계 변경 이력
- 관심 공고 및 지원 현황 통합 관리

## 4-4. Tasks & Calendar · 할 일 및 일정

- 할 일과 일정 생성, 수정, 삭제
- 우선순위 및 지원 건 연결
- 완료 상태 관리
- 모바일 스와이프 삭제 확인
- 기존 일정 데이터를 기반으로 한 통합 캘린더

캘린더에는 별도 사본을 저장하지 않고 원본 일정 데이터를 사용합니다.

## 4-5. Personal Notes · 개인 메모

- 개인 메모 작성 및 조회
- 메모 수정 및 삭제
- 저장 실패 시 입력 내용 유지
- 중복 저장 방지

사이드바의 개인 메모에서 관리하며 하단 고정 입력창은 제공하지 않습니다.

## 4-6. Portfolio · 프로젝트 및 포트폴리오

- 경험과 프로젝트 정보 연결
- 프로젝트 역할, 사용 기술, 결과 기록
- 외부 공유 링크 기반 포트폴리오 자료 관리
- 개인 경험과 포트폴리오 자료 연결

직접 파일을 업로드하는 방식이 아닌 외부 공유 링크를 저장합니다.

경험 삭제 시 연결만 해제되며 원본 파일의 권한이나 내용은 변경하지 않습니다.

## 4-7. Job Fit Analysis · 직무 적합도 분석

저장한 채용공고의 요구사항과 회원이 기록한 역량, 경험, 프로젝트 정보를 비교합니다.

**분석 항목**

- 채용공고의 주요 요건
- 등록된 역량의 수준
- 요구 역량과 연결된 경험
- 경험에서 확인할 수 있는 실행 및 성과
- 프로젝트에서 사용한 기술
- 확인되지 않은 조건 및 보완이 필요한 부분

**분석 방식**

- 적합도 점수와 근거는 규칙 기반으로 계산
- 원문에서 확인되지 않는 정보는 임의로 생성하지 않음
- Groq AI 분석은 사용자가 직접 요청할 때만 실행
- AI는 채용공고 구조화 및 경험 비교 설명에 활용
- 기존 적합도 점수와 AI 분석 설명을 구분

회원의 이름, 이메일, 전화번호, 주소는 AI 분석에 포함하지 않습니다.

---

# 5. Posting Import · 채용공고 등록 및 스크랩

## 5-1. 공고 링크 등록

`지원 관리 → 지원 건 추가`

- 공개 채용공고 URL 입력
- 원문에서 확인한 공고명, 회사, 직무, 마감일 자동 반영
- 사용자가 이미 입력한 값은 보호
- 가져온 원문 값은 별도 확인 후 선택적으로 변경
- 저장 전에는 기존 지원 데이터에 변경 사항을 반영하지 않음

## 5-2. 스크랩 가져오기

`지원 관리 → 스크랩 가져오기`

- 개인 스크랩 목록 복사 및 붙여넣기
- 개별 공고 링크 최대 10개 입력
- 서식 있는 복사 내용에서 알려진 개별 채용공고 주소만 추출
- 조회 결과 확인 후 선택한 항목 일괄 등록
- 조회 실패 건은 사용자가 명시적으로 선택한 경우에만 링크로 등록
- 회원별 중복 링크 등록 방지

**제한 사항**

- 채용사이트 계정 로그인 및 비공개 스크랩 조회 미지원
- 주기적인 자동 동기화 미지원
- 사이트 접근 정책과 공개 정보에 따라 자동 입력 범위가 달라질 수 있음

상세 내용: `docs/POSTING_IMPORT.md`

---

# 6. OUR ORBIT · Social Career Space

OUR ORBIT는 개인의 커리어 워크스페이스를 확장하는 소규모 비공개 커뮤니티입니다.

친구나 스터디 그룹 구성원과 함께 학습 목표와 일정을 공유하고, 서로의 진행 상황을 확인할 수 있도록 기획했습니다.

## 6-1. 기본 방향

- 친구 간 상호 수락 기반 연결
- 초대 중심의 비공개 스터디 그룹
- 그룹 구성원 간 공유 일정 관리
- 개인 커리어 데이터와 그룹 공유 데이터 분리

## 6-2. Privacy Policy

- 개인 경력, 경험, 지원서 및 포트폴리오 정보는 기본 비공개
- 친구 관계만으로 개인 데이터가 자동 공개되지 않음
- 그룹 참여 여부에 따라 공유 데이터 접근 범위 제한
- 비공개 초대 및 멤버십 기반 접근 제어

상세 데이터 구조 및 사용 안내: `docs/OUR_ORBIT.md`

---

# 7. Workspace & Data Policy

## 7-1. 체험 워크스페이스

기본 화면은 체험 워크스페이스입니다.

- 초기 기록은 기능 안내를 위한 예시 데이터
- 외부에서 수집한 채용 정보나 개인 정보가 아님
- 브라우저에 체험 기록 저장
- 회원가입 전 서비스 기능 확인 가능

## 7-2. 개인 워크스페이스

`워크스페이스 설정 → 내 워크스페이스 만들기`

- Firebase Authentication 계정 생성
- 체험 데이터와 회원 데이터 분리
- 회원 UID에 귀속되는 개인 데이터 저장
- Cloud Firestore를 통한 기록 관리

체험 데이터가 회원 데이터로 자동 이전되지는 않습니다.

## 7-3. Data Privacy

- 개인 데이터는 회원 UID를 기준으로 관리
- 외부 AI 분석은 사용자가 직접 요청할 때만 실행
- AI 분석에 불필요한 개인 식별 정보 제외
- API 키는 서버 환경변수로 관리
- Firestore 접근 권한은 사용자 소유권을 기준으로 제한

---

# 8. Project Documentation

프로젝트의 기획, 데이터 구조, 개발 범위 및 검증 기준은 문서로 분리해 관리합니다.

| Document                 | Description                                      |
| ------------------------ | ------------------------------------------------ |
| `docs/PHASE1.md`         | 전체 IA, 사용자 흐름, 개발 범위 및 컴포넌트 구조 |
| `docs/VERIFICATION.md`   | 승인 체크리스트 및 검증 결과                     |
| `docs/OUR_ORBIT.md`      | 친구 및 스터디 그룹 데이터 구조와 사용 안내      |
| `docs/POSTING_IMPORT.md` | 채용공고 URL 등록 및 스크랩 가져오기             |
| `docs/GROQ_JOB_FIT.md`   | Groq API 연동 및 Job Fit 분석 구조               |
| `src/lib/types.ts`       | 공통 데이터 타입 및 계약                         |
| `supabase/phase1.sql`    | 이전 데이터베이스 설계 자료                      |
| `supabase/README.md`     | 이전 설계의 RLS 및 비공개 저장 정책              |

## 8-1. Design & Data Planning

1. 전체 IA 및 사용자 흐름: `docs/PHASE1.md` §1
2. 단계별 개발 범위: §2
3. ERD 및 데이터 소유권: §3
4. 컬럼 및 제약 조건: §4
5. 운영 RLS 및 비공개 저장 정책: §5
6. 공통 데이터 계약: `src/lib/types.ts`
7. 컴포넌트 구조: `docs/PHASE1.md` §7
8. API, 날짜 및 저장 기준: §8
9. 승인 체크리스트 및 검증 결과: §9 및 `docs/VERIFICATION.md`

※ `supabase/phase1.sql`과 `backend/store.py`는 이전 설계 및 미리보기 자료입니다. 현재 활성 데이터 저장 경로는 Firebase이며, 해당 파일들은 Firebase 데이터 경로로 사용하지 않습니다.

---

# 9. Environment Setup

## 9-1. Requirements

- Node.js
- Python
- Firebase 프로젝트
- Groq API Key (AI 분석 기능 사용 시)

## 9-2. Repository Clone

```bash
git clone <repository-url>
cd <project-directory>
```

## 9-3. Install Dependencies

Windows PowerShell에서 Python 가상환경과 의존성을 준비합니다.

```powershell
python --version
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

프런트엔드 의존성은 다음 명령으로 설치합니다.

```bash
npm install
```

## 9-4. Environment Variables

프로젝트 루트에 `.env` 파일을 생성하고 필요한 값을 입력합니다.

```env
# Firebase Web Configuration
# 실제 프로젝트의 .env.example 항목을 기준으로 입력

# Groq API
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b

# Firebase Admin / Backend
FIREBASE_PROJECT_ID=
```

Firebase 웹 설정은 루트 `.env`에서 읽습니다.

- `.env`: 실제 환경 설정
- `.env.example`: 환경변수 입력 항목 안내
- `.env*`: Git에서 제외

`GROQ_API_KEY`는 FastAPI 전용이며 `VITE_` 접두사를 붙이지 않습니다.

`GROQ_MODEL`은 사용 가능한 Groq 모델 ID, `FIREBASE_PROJECT_ID`는 웹 앱이 연결된 Firebase 프로젝트 ID입니다.

API 키나 서비스 계정 비밀 키를 README, 소스 코드, 로그에 복사하지 않습니다.

## 9-5. Firebase Configuration

Firebase Console에서 다음 설정을 확인합니다.

1. Authentication → Sign-in method → Email/Password 활성화
2. Firestore Database 생성 및 설정
3. Firestore Rules 및 Indexes 배포

프로젝트 루트에서 실행합니다.

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

## 9-6. Run Development Server

터미널 두 개에서 백엔드와 프런트엔드를 실행합니다.

**Terminal 1 · FastAPI**

```powershell
# 프로젝트 루트에서 .venv 활성화 후
python -m uvicorn backend.main:app --port 8000
```

**Terminal 2 · Vite**

```powershell
# 프로젝트 루트에서
npm run dev
```

Vite 개발 서버는 `/api/` 요청을 `http://127.0.0.1:8000`으로 프록시합니다.

개발 서버에서 공고·AI 요청을 검증하려면 FastAPI도 실행 중이어야 합니다.

이 설정은 개발 프록시이며, 별도 운영 호스팅에 FastAPI 경로가 자동 배포되는 설정은 아닙니다.

---

# 10. OUR ORBIT 및 Firebase 설정

- Authentication에서 이메일/비밀번호 로그인을 활성화합니다.
- Firestore Database를 만들고 현재 `firestore.rules`와 `firestore.indexes.json`을 배포합니다.
- 규칙·인덱스 배포 명령: `firebase deploy --only firestore:rules,firestore:indexes`.
- 친구 프로필·요청·연결·스터디 그룹은 `orbitProfiles`, `friendRequests`, `friendships`, `studyGroups` 컬렉션을 사용합니다.
- 회원의 커리어 기록은 `users/{uid}` 아래에 저장합니다.
- 공개 프로필의 닉네임은 계정 프로필 이름을 기본값으로 사용합니다.
- 예전 `ORBITA 회원` 기본 닉네임은 해당 사용자가 업데이트된 앱에서 OUR ORBIT을 열면 계정 프로필 이름이 있는 경우에만 보정됩니다.
- 이름이 비어 있거나 기본값이면 공개 프로필에서 원하는 닉네임을 직접 저장합니다.

---

# 11. AI Integration · Groq Job Fit

ORBITA는 Groq API를 활용해 채용공고와 개인 커리어 기록을 비교하는 AI 분석 기능을 제공합니다.

## 11-1. Analysis Flow

1. 사용자가 관심 공고 분석을 직접 요청
2. 프런트엔드에서 Firebase ID Token 전달
3. FastAPI 서버에서 토큰 검증
4. 인증된 회원의 Firestore 기록 조회
5. 채용공고 요건과 관련된 경험 및 역량 선별
6. Groq API에 분석 요청
7. 분석 결과를 기존 Firestore 이력 경로에 저장

## 11-2. Analysis Policy

- AI 분석은 사용자 요청 시에만 실행
- 한 번의 사용자 요청에서 통합 분석 수행
- 기존 규칙 기반 적합도 점수 유지
- AI는 공고 구조화 및 경험 비교 설명에 활용
- 확인되지 않은 경력이나 성과를 생성하지 않음
- 이름, 이메일, 전화번호, 주소는 분석에 포함하지 않음
- 분석 이력은 `users/{uid}/jobFitAnalyses`에 저장

상세 설정 및 분석 구조: `docs/GROQ_JOB_FIT.md`

---

# 12. Testing & Verification

## 12-1. Verification Commands

```bash
python -m unittest discover -s backend/tests -v
node --test tests/*.test.mjs
npx tsc --noEmit
npm run build
```

## 12-2. Verification Principles

- Python 백엔드 단위 테스트
- Node.js 테스트
- TypeScript 타입 검사
- 프런트엔드 빌드 검사
- Firebase 인증 및 데이터 접근 검증
- 회원별 데이터 소유권 검증
- Groq API 통합 분석 검증

통합 시험은 임시 데이터베이스에서 실행하며 현재 워크스페이스 기록을 변경하지 않습니다.

운영 Supabase 정책 시험은 별도의 폐기 가능한 Supabase 환경에서만 실행합니다.

테스트 결과와 미검증 항목은 `docs/VERIFICATION.md`에 기록합니다.

---

# 13. Current Limitations

현재 제공 범위와 제한 사항을 명확하게 구분합니다.

- 채용공고는 사용자가 직접 입력하거나 공개 URL을 통해 등록
- 채용사이트 계정 연동 및 비공개 스크랩 자동 조회 미지원
- 주기적인 채용공고 자동 수집 미지원
- 직접 연결된 파일 업로드 미지원
- 포트폴리오 자료는 외부 공유 링크로 관리
- 예약 알림 미지원
- Groq 분석은 사용자가 직접 요청할 때만 실행
- AI 분석은 원문 및 등록된 개인 기록을 기반으로 수행

---

# 14. Troubleshooting

## 14-1. Firestore `Missing or insufficient permissions`

로그인은 성공해도 친구·스터디 기능은 Firestore 규칙 배포가 필요합니다.

Friends 화면의 친구/요청 조회가 스터디 목록 조회와 한 번에 묶여 있으면 스터디 쿼리 권한 오류가 친구 요청 표시까지 막을 수 있어, 앱은 Friends 데이터를 먼저 읽고 스터디 탭에서 그룹을 읽도록 분리했습니다.

Study Groups와 Shared Calendar에서 같은 권한 오류가 발생한 원인은 `studyGroups` 목록 규칙이었습니다.

이전에는 멤버십 하위 문서를 조건으로 확인하면서 동시에 `memberIds` 배열 쿼리로 그룹 목록을 읽으려 해 Firestore가 목록 전체를 거부할 수 있었습니다. Firestore 규칙은 쿼리 결과를 사후 필터링하지 않습니다.

현재 앱은 소유자 그룹은 `ownerId` 쿼리로, 참여 그룹은 `members` 컬렉션 그룹에서 본인의 `uid`와 `active`/`invited` 상태를 조회한 뒤 루트 문서를 개별로 읽도록 변경했습니다. 규칙도 그룹 목록은 소유자만 읽고, 컬렉션 그룹 조회는 현재 사용자의 멤버십 문서만 반환하도록 제한했습니다. 루트 문서와 작업·일정 데이터는 기존 멤버 자격을 계속 확인합니다. 초대만 받은 사용자는 초대 카드만 보고, 공동 TODO와 일정은 수락 후 활성 멤버가 되어야 읽습니다. `firestore.indexes.json`에 컬렉션 그룹 인덱스도 추가했습니다.

**수정한 규칙과 인덱스는 아직 Firebase에 배포되지 않았으므로 배포 후 실제 계정으로 다시 확인해야 합니다.**

## 14-2. 친구 요청 수락 후 연결 권한 오류

친구 연결 문서 ID는 두 UID를 정렬해서 만들지만 이전 데이터 본문은 UID 순서가 요청 방향에 따라 달랐습니다.

규칙은 본문의 UID 순서로 수락된 요청 문서를 찾아 검증하므로 둘이 다르면 연결 쓰기가 거부될 수 있었습니다.

현재 앱은 연결 문서의 `uids`도 같은 정렬 순서로 기록합니다.

프런트엔드 배포 후 새 수락을 확인해야 합니다.

## 14-3. 공개 닉네임이 `ORBITA 회원`으로 보임

기존 공개 프로필이 있으면 예전 기본 닉네임을 유지하던 동작을 확인했습니다.

현재 앱은 닉네임이 비어 있거나 기본값이고 계정 프로필 이름이 있는 경우에만 공개 닉네임을 보정합니다.

이미 연결된 상대의 이름도 상대 계정에 새 앱이 적용되고 OUR ORBIT 프로필을 불러와야 보정됩니다.

계정 이름이 없는 경우에는 공개 프로필에서 사용자가 닉네임을 직접 입력합니다.

## 14-4. JobKorea 공고 자동 입력 실패

화면의 `공고 응답을 읽지 못했어요` 문구는 프런트엔드가 서버 응답을 JSON으로 읽지 못했을 때 표시됩니다.

즉 공고 페이지 파싱 실패와는 다른 단계입니다.

문제의 공고 URL은 공개 페이지 응답을 확인했지만, 현재 개발 실행 환경에서 백엔드의 단일 조회 시도는 HTTP 요청 전에 DNS 조회 단계에서 실패해 안전한 502 오류로 변환됐습니다.

이 결과만으로 사용자 운영 환경의 DNS 문제나 JobKorea 차단을 확정할 수는 없습니다.

운영 앱에서 같은 문제가 계속되면 브라우저의 `/api/applications/import-link` 요청 상태 코드와 `Content-Type`, FastAPI 로그를 함께 확인합니다.

- HTML 또는 빈 응답이면 운영 호스팅의 `/api` 프록시와 FastAPI 배포 경로를 먼저 점검합니다.
- JSON 오류 응답이면 응답의 `detail`과 백엔드 DNS·robots.txt·HTTP 상태를 구분합니다.

개발 Vite 프록시는 로컬 FastAPI `127.0.0.1:8000`에만 연결됩니다.

아직 운영 환경을 통한 전체 공고 자동 입력 성공은 확인하지 않았습니다.

## 14-5. Groq 직접 호출은 성공하지만 전체 분석은 미검증

`openai/gpt-oss-120b`를 지정한 최소 직접 호출에서 실제 응답을 받았습니다.

이것은 FastAPI의 Firebase ID Token 확인, 회원 자료 조회, Groq 통합 분석, Firestore 저장·재조회, 프런트엔드 표시까지 성공했다는 뜻은 아닙니다.

전체 흐름은 실제 로그인 계정에서 별도로 검증합니다.

Groq 호출은 명시적인 사용자 동작에서만 실행하고 실패 시 기존 저장 분석을 유지합니다.

---

# 15. Next Steps

아래 항목은 완료 기능이 아니라 현재 남은 작업입니다.

이미지·파일 업로드는 사용자가 나중에 진행하기로 해 이번 우선순위에서는 제외합니다.

1. 수정한 Firestore 규칙을 Firebase에 배포한 뒤 Friends, 친구 수락, Study Groups, Shared Calendar를 실제 두 계정으로 확인합니다.
2. 공개 닉네임 보정과 친구 화면 반영을 실제 연결 계정으로 확인합니다.
3. 운영 환경에서 `/api`와 FastAPI 연결을 확인하고 JobKorea 공개 공고 링크 한 건으로 자동 입력 전체 흐름을 검증합니다. 실제 HTTP 상태와 본문이 확인되기 전에는 원인 해결로 기록하지 않습니다.
4. 실제 로그인 계정으로 FastAPI → Firebase 회원 자료 조회 → Groq 단일 통합 분석 → Firestore 저장·재조회 → 프런트엔드 표시까지 한 번 검증합니다. 규칙 기반 Job Fit 점수와 Firebase의 기존 기능이 유지되는지도 확인합니다.
5. 포트폴리오 파일·이미지 업로드는 별도 후속 작업으로 설계합니다. 저장소·파일 크기·권한 정책이 정해지기 전에는 구현된 것으로 간주하지 않습니다.

---

# 16. Current Verification Status

| Item                                     | Status                               |
| ---------------------------------------- | ------------------------------------ |
| Python 3.15.2 및 프로젝트 `.venv`        | 준비 완료                            |
| 백엔드 의존성                            | 준비 완료                            |
| Groq 직접 호출                           | `openai/gpt-oss-120b` 실제 응답 확인 |
| 프런트엔드 Production Build              | 성공                                 |
| TypeScript 검사                          | 최신 코드 기준 통과                  |
| `git diff --check`                       | 변경 파일 통과                       |
| Firebase 규칙 배포                       | 미검증                               |
| Friends 및 Study Groups 실제 데이터 흐름 | 미검증                               |
| Shared Calendar 실제 권한 검증           | 미검증                               |
| 운영 JobKorea 조회                       | 미검증                               |
| 전체 Groq 분석 및 Firestore 저장 흐름    | 미검증                               |

**Additional Notes**

- 프런트엔드 production build는 최신 OUR ORBIT·닉네임 변경을 포함해 성공했습니다.
- Vite가 대형 JavaScript 번들 경고를 출력하지만 빌드는 완료됩니다.
- `git diff --check`는 변경 파일 검사를 통과했으며 줄바꿈 변환 안내만 출력됩니다.
- Firebase CLI가 현재 개발 환경에서 확인되지 않아 Firestore 규칙·인덱스 배포 및 실제 데이터 흐름은 미검증입니다.
- 규칙 배포 후 친구·스터디 화면을 다시 확인해야 합니다.
- 운영 JobKorea 조회와 전체 Groq 분석 저장 흐름은 아직 검증되지 않았습니다.

---

**Find your own orbit.**
