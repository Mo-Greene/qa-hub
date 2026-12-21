# QA Hub — 사내 웹서비스 QA 통합 플랫폼

기존 구글 시트 중심의 수동 QA 관리를 대체하여 **프로젝트·배포 단위 QA 이슈 관리, 직군(팀)별 표준 QA 체크리스트 및 검수 사인오프(Sign-off), Jira 스타일 하위 결함 트래킹, URL 자동화 QA 진단, AI QA 어시스턴트**를 한곳에서 운영하는 사내 QA 웹사이트입니다.

---

## 1. 전체 시스템 아키텍처

```mermaid
flowchart LR
    User["사내 QA 참여자 (UI/UX · 개발 · DA · DE · 사업관리)"] --> App["Next.js App Router (QA Hub)"]

    subgraph Core["프론트엔드 & 통합 데이터 계층"]
        App --> MW["Auth Middleware (Google OAuth · 도메인 검증)"]
        App --> Ctx["QaContext 통합 저장소"]
    end

    Ctx -- "클라우드 모드 (.env.local 설정 시)" --> Supa["Supabase (PostgreSQL · Storage · Auth)"]
    Ctx -- "로컬 데모 모드 (미설정 시 자동)" --> Demo["Browser localStorage (샘플 시드 자동 로드)"]

    App --> AutoAPI["자동화 QA API (/api/automation/run)"]
    AutoAPI --> Light["고속 웹 스캐너 (HTTP · 보안 · SEO · GA/GTM · 링크)"]
    AutoAPI --> PW["Playwright 심층 진단 (옵션: 콘솔 · 반응형 캡처 · dataLayer)"]
    Light --> Target["QA 대상 웹서비스 URL"]
    PW --> Target

    App --> AiAPI["AI QA API (/api/ai/*)"]
    AiAPI --> Gemini["Gemini API 어댑터 (키 미설정 시 기본 폴백)"]
```

---

## 2. 실무 QA 업무 흐름 (QA 이슈 중심)

```mermaid
flowchart TD
    S1["1. 웹서비스 프로젝트 등록 (/projects)"] --> S2["2. 새 QA 이슈 생성 (배포 단위 / 프로젝트 단위, QA-101 등)"]
    S2 --> S3["3. 선택한 팀의 표준 체크리스트 자동 세팅 (/templates 기반)"]

    S3 --> P1["팀별 수동 QA 실행 (인라인 PASS / FAIL / 증적 메모)"]
    S3 --> P2["URL 자동화 QA 실행 (보안 · SEO · alt · 트래커 · Playwright)"]
    S3 --> P3["AI 어시스턴트 (기획서 기반 팀별 체크리스트 추가 생성)"]

    P2 -- "원클릭 자동 반영" --> P1
    P3 -- "사이클에 추가" --> P1

    P1 -- "FAIL 항목 발견" --> B1["4. 원클릭 하위 결함/버그 등록 (SHOP-1, Jira 칸반·스크린샷·댓글)"]
    P2 -- "진단 실패 항목" --> B1
    B1 -- "수정 완료 및 재검증" --> P1

    P1 --> S5["5. 직군(팀)별 검수 완료 (Sign-off) 전환"]
    S5 --> S6["6. AI 릴리즈 QA 리포트 생성 (Go / No-Go) 및 QA 이슈 완료"]
```

---

## 3. 데이터 모델 (ERD)

```mermaid
erDiagram
    TEAMS ||--o{ PROFILES : belongs_to
    TEAMS ||--o{ CHECKLIST_TEMPLATES : owns
    TEAMS ||--o{ QA_CHECKLIST_ITEMS : checks
    TEAMS ||--o{ ISSUES : assigned_to

    PROJECTS ||--o{ QA_CYCLES : has_qa_issues
    PROJECTS ||--o{ ISSUES : tracks_bugs

    QA_CYCLES ||--o{ QA_CHECKLIST_ITEMS : contains
    QA_CYCLES ||--o{ ISSUES : discovers
    QA_CYCLES ||--o{ AUTOMATION_RUNS : executes

    CHECKLIST_TEMPLATES ||--o{ QA_CHECKLIST_ITEMS : instantiates
    QA_CHECKLIST_ITEMS ||--o{ ISSUES : spawns_bug

    ISSUES ||--o{ ISSUE_ATTACHMENTS : has_screenshots
    ISSUES ||--o{ ISSUE_COMMENTS : has_comments
```

- **`qa_cycles` (마스터 QA 이슈)**: 프로젝트 단위(`project`) 또는 배포 단위(`release`) QA 건을 표현하며, 고유 번호(`qa_key`: `QA-101` 등)와 팀별 검수 상태(`team_signoffs` JSONB)를 관리합니다.
- **`issues` (하위 결함/버그)**: QA 진행 중 발견된 개별 버그 티켓으로, DB 트리거(`assign_issue_key`)가 프로젝트별 번호(`SHOP-1`, `PORTAL-1`)를 자동 채번합니다.

---

## 4. 구현된 화면 및 API 구성

### 페이지 라우트

| 경로 | 화면명 | 핵심 역할 |
| :--- | :--- | :--- |
| `/` | **QA 대시보드** | 진행 중인 QA 이슈, 직군별 통과율, Blocker/Critical 미해결 결함, 완료된 QA 히스토리 요약 |
| `/projects` | **QA 이슈 보드 (프로젝트·배포)** | 웹서비스 등록, 배포/프로젝트 단위 새 QA 이슈 생성, 팀별 검수 상태 요약 |
| `/projects/[projectId]/cycles/[cycleId]` | **QA 이슈 통합 워크스페이스** | 2개 핵심 탭(`팀별 체크리스트` + 팀 검수 Sign-off / `결함 보드`) + 상단 `자동화 점검` · `AI 도우미` 모달 |
| `/templates` | **팀별 표준 템플릿 관리** | 5개 기본 팀(UI/UX·개발·DA·DE·사업관리) 및 신규 팀의 표준 QA 체크리스트와 자동화 규칙 매핑 관리 |
| `/login` | **로그인 화면** | Supabase Google OAuth 사내 계정 로그인 및 로컬 데모 모드 체험 진입 |

### 백엔드 API 라우트

| 경로 | 메서드 | 기능 |
| :--- | :--- | :--- |
| `/auth/callback` | `GET` | Google OAuth 코드 교환, 사내 이메일 도메인(`ALLOWED_EMAIL_DOMAIN`) 검증, `profiles` 자동 동기화 |
| `/api/automation/run` | `POST` | URL 고속 웹 스캐너(HTTP/TTFB·보안 헤더·SEO/OG·`alt`·GA4/GTM 트래커·깨진 링크) 및 Playwright 심층 진단 실행 |
| `/api/ai/generate-checklist` | `POST` | 대상 URL과 기획/변경 텍스트를 분석해 직군별 맞춤형 QA 체크리스트 생성 |
| `/api/ai/analyze-issue` | `POST` | 자유로운 버그 메모/에러 로그를 Jira 형식(재현 경로·기대/실제 결과·심각도·추천 팀)으로 자동 구조화 |
| `/api/ai/cycle-report` | `POST` | 팀별 통과율·자동화 점수·미해결 결함을 집계해 배포 Go/No-Go 마크다운 리포트 생성 |

---

## 5. 디렉토리 구조

```text
qa-hub/
├── supabase/
│   ├── schema.sql                  # PostgreSQL 테이블, 이슈 키 채번 트리거, RLS, Storage 버킷
│   └── seed.sql                    # 기본 5개 직군 및 웹서비스 표준 QA 템플릿 18종 시드
└── src/
    ├── middleware.ts               # Supabase 세션 갱신 및 사내 도메인 접근 제어
    ├── types/qa.ts                 # 전체 도메인 TypeScript 타입 정의
    ├── app/
    │   ├── layout.tsx              # 전역 QaProvider + AppShell 레이아웃
    │   ├── page.tsx                # QA 대시보드
    │   ├── login/page.tsx          # Google OAuth / 데모 로그인
    │   ├── projects/               # QA 이슈 보드 및 QA 이슈 상세 워크스페이스
    │   ├── templates/page.tsx      # 팀별 표준 QA 템플릿 관리
    │   ├── auth/callback/route.ts  # Google OAuth 콜백
    │   └── api/
    │       ├── automation/run/     # 자동화 QA 스캐너 API
    │       └── ai/                 # AI 체크리스트 · 버그 구조화 · QA 리포트 API
    ├── components/
    │   ├── layout/AppShell.tsx     # 사이드바 네비게이션 · 모드 배지 · 데모 담당자 전환
    │   ├── qa/                     # ChecklistBoard · AutomationPanel · AiAssistantPanel
    │   └── issues/                 # IssueBoard (칸반/리스트) · IssueDrawer (상세/첨부/댓글)
    └── lib/
        ├── data/                   # QaContext (Supabase/데모 통합 저장소) · seedData
        ├── supabase/               # config · browser client · server client
        ├── automation/             # scanner (고속 웹 스캐너) · browserScanner (Playwright)
        ├── ai/provider.ts          # Gemini API 어댑터
        ├── utils/                  # format (상태/통계) · image (초고속 압축) · useViewMode (보기 저장)
        └── __tests__/qa-core.test.ts # Vitest 단위 테스트 (스캐너·도메인·통계)
```

---

## 6. 빠른 시작 (로컬 실행)

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`에 접속하면 `.env.local`이 없더라도 **로컬 데모 모드**로 모든 화면과 자동화 웹 스캐너를 즉시 체험할 수 있습니다.

### 테스트 및 빌드 명령어

```bash
npx tsc --noEmit   # TypeScript 정적 타입 체크
npm test           # Vitest 핵심 로직 단위 테스트
npm run lint       # ESLint 코드 품질 점검
npm run build      # Next.js 프로덕션 빌드
```

---

## 7. Supabase · Google OAuth · Gemini AI 실서비스 연동

1. `.env.example`을 복사해 `.env.local`을 생성합니다.
2. **Supabase 데이터베이스 초기화**:
   - Supabase Dashboard → **SQL Editor**에서 아래 순서대로 실행합니다.
     1. `supabase/schema.sql`
     2. `supabase/seed.sql`
3. **Google OAuth 로그인 설정**:
   - Supabase Dashboard → **Authentication → Providers → Google** 활성화
   - Google Cloud Console 리디렉션 URI에 `https://<your-project>.supabase.co/auth/v1/callback` 등록
   - Supabase Authentication → URL Configuration → Redirect URLs에 `http://localhost:3000/auth/callback` (및 운영 도메인) 추가
   - 특정 사내 도메인만 허용하려면 `.env.local`에 `ALLOWED_EMAIL_DOMAIN=yourcompany.com` 입력
4. **Gemini AI 키 설정**:
   - `.env.local`에 `GEMINI_API_KEY` 입력 시 체크리스트 생성, 버그 구조화, QA 리포트가 Gemini 모델로 동작합니다.
5. **Playwright 심층 브라우저 진단 활성화 (선택)**:
   ```bash
   npm install -D playwright
   npx playwright install chromium
   ```

---

## 8. 추후 확장 로드맵 (설계 완료 · 구현 보류)

- **QA 변경 사항 추적(Audit Log)**: 체크리스트 상태 변경, 하위 결함 생성/수정, 팀별 Sign-off 전환 이력을 `Before → After` 타임라인으로 기록
- **사내 플로우(Flow) 웹훅 알림 API**: QA 이슈 생성, 체크리스트 `FAIL`, Blocker/Critical 결함 등록, 팀별 검수 완료 시 사내 플로우 프로젝트/채팅방으로 자동 알림 발송
