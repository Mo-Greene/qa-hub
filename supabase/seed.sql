-- ============================================================================
-- QA Hub - 기본 직군(팀) 및 웹서비스 표준 QA 체크리스트 템플릿 시드
-- ============================================================================

insert into public.teams (code, name, color, description, sort_order) values
  ('UI_UX', 'UI/UX', '#8B5CF6', '크로스브라우징, 반응형 레이아웃, 디자인 시스템 일치, 접근성 및 인터랙션 QA', 1),
  ('DEV', '개발팀', '#2563EB', '콘솔/네트워크 에러, 보안 헤더, 인증/권한, 성능 및 SEO 메타태그 기술 QA', 2),
  ('DA', '데이터분석', '#10B981', 'GA4/GTM 태그, 페이지뷰·전환 이벤트(dataLayer), UTM 유지 및 퍼널 지표 정합성 QA', 3),
  ('DE', '데이터엔지니어링', '#F59E0B', 'API 스키마, 수집 로그 적재, 대용량 조회 타임아웃, 개인정보 마스킹 QA', 4),
  ('PM', '사업관리', '#EC4899', '핵심 사용자 시나리오(E2E), 약관/카피 오탈자, 결제·문의 플로우, 배포 Go/No-Go', 5)
on conflict (code) do update set
  name = excluded.name,
  color = excluded.color,
  description = excluded.description,
  sort_order = excluded.sort_order;

-- 팀별 표준 웹서비스 QA 체크리스트 템플릿 (중복 방지용 삭제 후 삽입 아님, 없는 항목만 삽입)
with team_map as (
  select id, code from public.teams
),
seed_templates(team_code, category, title, description, check_method, priority, is_automatable, automation_rule_key, sort_order) as (
  values
  -- UI/UX
  ('UI_UX', '반응형/뷰포트', '모바일(390px)·태블릿·PC(1440px) 레이아웃 깨짐 없음', '주요 페이지에서 가로 스크롤 발생, 텍스트 잘림, 버튼 겹침 여부를 확인합니다.', '뷰포트별 화면 확인 또는 Playwright 반응형 캡처 점검', 'high', true, 'responsive_viewport', 1),
  ('UI_UX', '크로스브라우징', 'Chrome / Safari / Edge 주요 브라우저 정상 렌더링', 'CSS Grid/Flex, 폰트, 날짜 입력, 모달 스크롤 동작이 브라우저별로 동일한지 점검합니다.', '주요 브라우저 실기기/에뮬레이터 확인', 'high', false, null, 2),
  ('UI_UX', '상태 UI', '로딩·빈 상태(Empty)·에러 상태 화면 제공', '데이터가 없거나 API 실패 시 깨진 화면 대신 적절한 안내 UI와 재시도 버튼이 표시되는지 확인합니다.', '네트워크 차단/빈 결과 조건으로 화면 확인', 'medium', false, null, 3),
  ('UI_UX', '접근성', '주요 이미지 대체 텍스트(alt) 및 키보드 포커스 이동', '시각적 이미지의 alt 속성 누락 여부와 Tab 키 포커스 순서를 점검합니다.', '자동 스캐너 이미지 alt 검사 및 키보드 탐색', 'medium', true, 'image_alt_accessibility', 4),

  -- 개발팀
  ('DEV', 'HTTP/가용성', '대상 페이지 정상 응답(2xx) 및 응답 시간(TTFB) 기준 충족', '초기 페이지 로드 시 4xx/5xx 에러가 없고 TTFB가 1.5초 이내로 응답하는지 확인합니다.', '자동 스캐너 HTTP 상태 및 응답 시간 측정', 'critical', true, 'http_status_speed', 1),
  ('DEV', '보안 헤더', '필수 보안 헤더(CSP, HSTS, X-Content-Type-Options 등) 적용', 'XSS, 클릭재킹, MIME 스니핑 방어를 위한 기본 HTTP 보안 헤더 설정을 점검합니다.', '자동 스캐너 보안 헤더 검사', 'high', true, 'security_headers', 2),
  ('DEV', 'SEO/메타태그', 'title, description, Open Graph(og:title/og:image) 설정', '검색엔진 노출 및 링크 공유 시 썸네일/제목이 정상 표시되는지 확인합니다.', '자동 스캐너 SEO/OG 메타태그 검사', 'medium', true, 'seo_meta_tags', 3),
  ('DEV', '런타임 에러', '브라우저 콘솔 에러 및 네트워크 4xx/5xx 실패 요청 0건', '핵심 동선 이동 중 JS Uncaught Error나 깨진 API/리소스 요청이 없는지 확인합니다.', '개발자도구 또는 Playwright 브라우저 심층 진단', 'critical', true, 'console_network_errors', 4),
  ('DEV', '링크 무결성', '페이지 내 깨진 링크(404/500) 및 잘못된 리다이렉트 없음', '헤더/푸터/주요 CTA 링크 클릭 시 404 페이지로 이동하지 않는지 점검합니다.', '자동 스캐너 내부 링크 상태 샘플링 검사', 'medium', true, 'broken_links', 5),

  -- 데이터분석
  ('DA', '트래킹 설치', 'GA4(gtag) / GTM 컨테이너 스크립트 정상 로드', '페이지 소스에 분석 도구 스크립트가 중복 없이 정상 삽입되었는지 확인합니다.', '자동 스캐너 트래커(GA4/GTM/Pixel) 탐지', 'critical', true, 'analytics_trackers', 1),
  ('DA', '이벤트 수집', '핵심 CTA 클릭 및 전환 이벤트(dataLayer) 트리거 확인', '회원가입, 신청, 결제 등 핵심 전환 이벤트가 정의된 파라미터와 함께 발화되는지 확인합니다.', 'GTM Preview 또는 Playwright dataLayer 스냅샷 확인', 'high', true, 'datalayer_events', 2),
  ('DA', '유입 속성', 'UTM 파라미터 유입 후 페이지 이동 시 세션/속성 유지', '광고/캠페인 랜딩 URL의 utm_source, utm_campaign 값이 전환 시점까지 유실되지 않는지 확인합니다.', 'UTM 쿼리 포함 접속 후 주요 동선 이동 테스트', 'high', false, null, 3),

  -- 데이터엔지니어링
  ('DE', '파이프라인 정합성', '사용자 행동/비즈니스 이벤트 로그 적재 및 스키마 일치', '프론트/백엔드에서 발송한 이벤트가 데이터 웨어하우스(BigQuery/Snowflake 등)에 누락 없이 적재되는지 확인합니다.', '스테이징 로그 테이블 최근 적재 레코드 조회', 'critical', false, null, 1),
  ('DE', '보안/개인정보', 'API 응답 및 로그 내 개인정보(PII) 마스킹 처리', '이메일, 전화번호, 주민번호 등 민감정보가 평문 로그나 불필요한 API 필드로 노출되지 않는지 점검합니다.', '네트워크 페이로드 및 수집 로그 샘플 검증', 'critical', false, null, 2),
  ('DE', '성능/안정성', '대용량 목록/통계 조회 API 타임아웃 및 페이지네이션 동작', '대량 데이터 조건에서도 조회 타임아웃이나 메모리 과부하 없이 응답하는지 확인합니다.', '대용량 테스트 계정/기간 조건 조회', 'high', false, null, 3),

  -- 사업관리
  ('PM', '핵심 시나리오', '주요 비즈니스 E2E 사용자 여정(가입→탐색→전환) 통과', '실제 고객 관점에서 핵심 기능이 기획 의도대로 막힘없이 동작하는지 끝까지 검증합니다.', '핵심 시나리오 실사용 리허설', 'critical', false, null, 1),
  ('PM', '카피/법적 고지', '오탈자, 가격/정책 문구, 약관 및 개인정보처리방침 최신화', '노출 문구, 요금, 이벤트 기간, 사업자 정보 및 필수 법적 고지가 정확한지 검수합니다.', '화면 전체 텍스트 및 푸터/약관 링크 검수', 'high', false, null, 2),
  ('PM', '릴리즈 승인', 'Blocker/Critical 이슈 0건 확인 및 최종 배포 Go/No-Go 승인', '모든 직군 체크리스트 완료 및 치명적 결함 해소 여부를 확인 후 배포 승인합니다.', 'AI 릴리즈 QA 리포트 검토 및 최종 승인', 'critical', false, null, 3)
)
insert into public.checklist_templates (
  team_id, category, title, description, check_method, priority, is_automatable, automation_rule_key, sort_order
)
select
  tm.id,
  st.category,
  st.title,
  st.description,
  st.check_method,
  st.priority,
  st.is_automatable,
  st.automation_rule_key,
  st.sort_order
from seed_templates st
join team_map tm on tm.code = st.team_code
where not exists (
  select 1 from public.checklist_templates ct
  where ct.team_id = tm.id and ct.title = st.title
);

-- 전사이트 장애일지 기본 플랫폼 시드 (플랫폼 장애 일지 시트 기준)
insert into public.incident_platforms (name, service_url, sort_order) values
  ('신한카드 소비플랫폼', 'https://databada.whitescan.com/', 1),
  ('경기도 문화관광 솔루션', 'https://ggct.whitescan.com/', 2),
  ('경기도 인파', 'https://gg.whitescan.com/', 3),
  ('용산구 스마트맵', 'https://bigdata.yongsan.go.kr/smartmap', 4),
  ('서울시 LLM', 'https://seoul.whitellm.ai/', 5),
  ('서울시 실시간 도시데이터', 'https://data.seoul.go.kr/SeoulRtd/', 6),
  ('행안부 다중운집', 'https://crowd.ndms.go.kr/', 7)
on conflict (name) do update set
  service_url = excluded.service_url,
  sort_order = excluded.sort_order;
