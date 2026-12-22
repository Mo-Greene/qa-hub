-- ============================================================================
-- QA Hub - 사내 웹서비스 QA 플랫폼 PostgreSQL / Supabase 스키마
-- Supabase Dashboard > SQL Editor 에서 실행 후 seed.sql 을 순서대로 실행하세요.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. 직군(팀) 마스터
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  color text not null default '#3B82F6',
  description text default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. 사용자 프로필 (Supabase Auth Google OAuth 연동)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  avatar_url text,
  team_code text references public.teams(code) on update cascade on delete set null,
  role text not null default 'member' check (role in ('admin', 'member', 'viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. QA 대상 웹서비스(프로젝트)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  target_url text not null,
  description text default '',
  issue_seq integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. 프로젝트 / 배포 단위 마스터 QA 이슈 (QA 사이클)
create table if not exists public.qa_cycles (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_team_id uuid references public.teams(id) on delete set null,
  qa_key text not null default '',
  scope text not null default 'release' check (scope in ('release', 'project')),
  title text not null,
  target_url text not null,
  release_version text not null default 'v1.0.0',
  status text not null default 'in_progress' check (status in ('planned', 'in_progress', 'completed', 'archived')),
  team_signoffs jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  ai_summary text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. 웹서비스 QA 표준 체크리스트 템플릿 (팀별 노하우 축적)
create table if not exists public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  category text not null default '일반',
  title text not null,
  description text default '',
  check_method text default '',
  priority text not null default 'medium' check (priority in ('critical', 'high', 'medium', 'low')),
  is_automatable boolean not null default false,
  automation_rule_key text,
  is_default boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. QA 사이클별 체크리스트 실행 항목
create table if not exists public.qa_checklist_items (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.qa_cycles(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  template_id uuid references public.checklist_templates(id) on delete set null,
  category text not null default '일반',
  title text not null,
  description text default '',
  check_method text default '',
  priority text not null default 'medium' check (priority in ('critical', 'high', 'medium', 'low')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'pass', 'fail', 'blocked', 'na')),
  assignee_name text default '',
  evidence_note text default '',
  evidence_images jsonb not null default '[]'::jsonb,
  automation_rule_key text,
  auto_result jsonb,
  ai_generated boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Jira 스타일 이슈 / 버그 트래커
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  cycle_id uuid references public.qa_cycles(id) on delete set null,
  checklist_item_id uuid references public.qa_checklist_items(id) on delete set null,
  issue_key text not null unique,
  team_id uuid not null references public.teams(id) on delete restrict,
  title text not null,
  description text default '',
  steps_to_reproduce text default '',
  expected_result text default '',
  actual_result text default '',
  severity text not null default 'major' check (severity in ('blocker', 'critical', 'major', 'minor')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'in_review', 'resolved', 'closed')),
  environment jsonb not null default '{}'::jsonb,
  assignee_name text default '',
  reporter_name text default '',
  ai_analysis jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. 이슈 스크린샷 / 첨부파일
create table if not exists public.issue_attachments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  file_path text not null,
  public_url text not null,
  file_name text not null,
  uploaded_by text default '',
  created_at timestamptz not null default now()
);

-- 9. 이슈 댓글
create table if not exists public.issue_comments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  author_name text not null,
  author_team text default '',
  content text not null,
  created_at timestamptz not null default now()
);

-- 10. 자동화 QA 실행 이력
create table if not exists public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.qa_cycles(id) on delete cascade,
  target_url text not null,
  engine text not null default 'light' check (engine in ('light', 'playwright')),
  status text not null default 'completed' check (status in ('running', 'completed', 'failed')),
  score integer not null default 0,
  summary jsonb not null default '{}'::jsonb,
  findings jsonb not null default '[]'::jsonb,
  screenshots jsonb not null default '[]'::jsonb,
  created_by text default '',
  created_at timestamptz not null default now()
);

-- 11. 전사이트 장애일지 플랫폼 마스터 (전 팀원 공용 열람/기록)
create table if not exists public.incident_platforms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  service_url text default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 12. 전사이트 장애일지 로그 (전 팀원 공용 열람/기록)
create table if not exists public.incident_logs (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.incident_platforms(id) on delete cascade,
  occurred_at text not null default '',
  detected_at text not null default '',
  detection_type text not null default '' check (detection_type in ('', 'external', 'internal')),
  detection_channel text not null default '',
  detector_name text not null default '',
  target_system text not null default '',
  symptom text not null,
  root_cause text not null default '',
  resolution_action text not null default '',
  resolver_name text not null default '',
  resolved_at text not null default '',
  status text not null default 'received' check (status in ('received', 'in_progress', 'resolved', 'monitoring')),
  prevention_action text not null default '',
  prevention_owner text not null default '',
  prevention_due_date text not null default '',
  prevention_status text not null default 'not_started' check (prevention_status in ('not_started', 'in_progress', 'completed')),
  notes text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 13. 변경 이력 추적 (Audit Log)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid references public.qa_cycles(id) on delete cascade,
  target_type text not null check (target_type in ('cycle', 'checklist', 'issue', 'signoff', 'incident')),
  target_id text not null,
  action text not null,
  before_value text,
  after_value text,
  actor_name text not null default '',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 인덱스 & 트리거
-- ============================================================================
create index if not exists idx_qa_cycles_project on public.qa_cycles(project_id);
create index if not exists idx_checklist_items_cycle on public.qa_checklist_items(cycle_id);
create index if not exists idx_checklist_items_team on public.qa_checklist_items(team_id);
create index if not exists idx_issues_project on public.issues(project_id);
create index if not exists idx_issues_cycle on public.issues(cycle_id);
create index if not exists idx_issues_status on public.issues(status);
create index if not exists idx_automation_runs_cycle on public.automation_runs(cycle_id);
create index if not exists idx_incident_logs_platform on public.incident_logs(platform_id);
create index if not exists idx_incident_logs_status on public.incident_logs(status);
create index if not exists idx_activity_logs_cycle on public.activity_logs(cycle_id);
create index if not exists idx_activity_logs_target on public.activity_logs(target_type, target_id);

-- updated_at 자동 갱신 함수
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at before update on public.projects
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_qa_cycles_updated_at on public.qa_cycles;
create trigger trg_qa_cycles_updated_at before update on public.qa_cycles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_checklist_items_updated_at on public.qa_checklist_items;
create trigger trg_checklist_items_updated_at before update on public.qa_checklist_items
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_issues_updated_at on public.issues;
create trigger trg_issues_updated_at before update on public.issues
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_incident_logs_updated_at on public.incident_logs;
create trigger trg_incident_logs_updated_at before update on public.incident_logs
  for each row execute function public.handle_updated_at();

-- 이슈 키 자동 채번 함수 (예: SHOP-1, SHOP-2)
create or replace function public.assign_issue_key()
returns trigger language plpgsql as $$
declare
  proj_key text;
  next_num integer;
begin
  if new.issue_key is null or btrim(new.issue_key) = '' then
    update public.projects
    set issue_seq = issue_seq + 1
    where id = new.project_id
    returning key, issue_seq into proj_key, next_num;

    new.issue_key := proj_key || '-' || next_num;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_issues_assign_key on public.issues;
create trigger trg_issues_assign_key before insert on public.issues
  for each row execute function public.assign_issue_key();

-- ============================================================================
-- Row Level Security (RLS) 정책 — 사내 인증 사용자 전용
-- ============================================================================
alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.qa_cycles enable row level security;
alter table public.checklist_templates enable row level security;
alter table public.qa_checklist_items enable row level security;
alter table public.issues enable row level security;
alter table public.issue_attachments enable row level security;
alter table public.issue_comments enable row level security;
alter table public.automation_runs enable row level security;
alter table public.incident_platforms enable row level security;
alter table public.incident_logs enable row level security;
alter table public.activity_logs enable row level security;

-- 인증된 사내 구성원 전체 읽기/쓰기 허용 (사내 협업 도구 특성 반영)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'teams', 'profiles', 'projects', 'qa_cycles',
    'checklist_templates', 'qa_checklist_items',
    'issues', 'issue_attachments', 'issue_comments', 'automation_runs',
    'incident_platforms', 'incident_logs', 'activity_logs'
  ]
  loop
    execute format('drop policy if exists "authenticated_all_%s" on public.%I', tbl, tbl);
    execute format(
      'create policy "authenticated_all_%s" on public.%I for all to authenticated using (true) with check (true)',
      tbl, tbl
    );
  end loop;
end $$;

-- Storage 버킷 (버그 스크린샷 & 자동 QA 캡처)
insert into storage.buckets (id, name, public)
values ('qa-attachments', 'qa-attachments', true)
on conflict (id) do nothing;

drop policy if exists "qa_attachments_select" on storage.objects;
create policy "qa_attachments_select" on storage.objects
  for select to authenticated using (bucket_id = 'qa-attachments');

drop policy if exists "qa_attachments_insert" on storage.objects;
create policy "qa_attachments_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'qa-attachments');

drop policy if exists "qa_attachments_delete" on storage.objects;
create policy "qa_attachments_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'qa-attachments');
