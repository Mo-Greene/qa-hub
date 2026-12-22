export type TeamCode = "UI_UX" | "DEV" | "DA" | "DE" | "PM" | string;

export type ChecklistStatus =
  | "todo"
  | "in_progress"
  | "pass"
  | "fail"
  | "blocked"
  | "na";

export type PriorityLevel = "critical" | "high" | "medium" | "low";

export type IssueSeverity = "blocker" | "critical" | "major" | "minor";

export type IssueStatus =
  | "open"
  | "in_progress"
  | "in_review"
  | "resolved"
  | "closed";

export type CycleStatus = "planned" | "in_progress" | "completed" | "archived";

export type QaIssueScope = "release" | "project";

export type TeamSignoffStatus = "pending" | "in_progress" | "approved" | "rejected";

export interface Team {
  id: string;
  code: TeamCode;
  name: string;
  color: string;
  description: string;
  sort_order: number;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string | null;
  team_code?: TeamCode | null;
  role: "admin" | "member" | "viewer";
}

export interface Project {
  id: string;
  key: string;
  name: string;
  target_url: string;
  description: string;
  issue_seq: number;
  created_at: string;
}

export interface QaCycle {
  id: string;
  project_id: string;
  owner_team_id?: string | null;
  qa_key?: string;
  scope?: QaIssueScope;
  title: string;
  target_url: string;
  release_version: string;
  status: CycleStatus;
  team_signoffs?: Record<string, TeamSignoffStatus>;
  started_at: string;
  completed_at?: string | null;
  ai_summary?: string | null;
  created_at: string;
}

export interface ChecklistTemplate {
  id: string;
  team_id: string;
  category: string;
  title: string;
  description: string;
  check_method: string;
  priority: PriorityLevel;
  is_automatable: boolean;
  automation_rule_key?: string | null;
  is_default: boolean;
  sort_order: number;
}

export interface AutomationFinding {
  rule_key: string;
  team_code: TeamCode;
  category: string;
  title: string;
  status: "pass" | "warn" | "fail";
  detail: string;
  recommendation?: string;
}

export interface ChecklistEvidenceImage {
  id: string;
  file_path: string;
  public_url: string;
  file_name: string;
  uploaded_by: string;
  created_at: string;
}

export interface QaChecklistItem {
  id: string;
  cycle_id: string;
  team_id: string;
  template_id?: string | null;
  category: string;
  title: string;
  description: string;
  check_method: string;
  priority: PriorityLevel;
  status: ChecklistStatus;
  assignee_name: string;
  evidence_note: string;
  evidence_images?: ChecklistEvidenceImage[];
  automation_rule_key?: string | null;
  auto_result?: AutomationFinding | null;
  ai_generated: boolean;
  sort_order: number;
  updated_at: string;
}

export interface IssueEnvironment {
  url?: string;
  browser?: string;
  os?: string;
  viewport?: string;
}

export interface IssueAttachment {
  id: string;
  issue_id: string;
  file_path: string;
  public_url: string;
  file_name: string;
  uploaded_by: string;
  created_at: string;
}

export interface IssueComment {
  id: string;
  issue_id: string;
  author_name: string;
  author_team: string;
  content: string;
  created_at: string;
}

export interface Issue {
  id: string;
  project_id: string;
  cycle_id?: string | null;
  checklist_item_id?: string | null;
  issue_key: string;
  team_id: string;
  title: string;
  description: string;
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
  severity: IssueSeverity;
  status: IssueStatus;
  environment: IssueEnvironment;
  assignee_name: string;
  reporter_name: string;
  attachments?: IssueAttachment[];
  comments?: IssueComment[];
  created_at: string;
  updated_at: string;
}

export interface AutomationRunSummary {
  http_status?: number;
  response_time_ms?: number;
  passed: number;
  warned: number;
  failed: number;
  detected_trackers?: string[];
  console_errors?: string[];
  network_errors?: string[];
  datalayer_events?: string[];
  engine_note?: string;
}

export interface AutomationScreenshot {
  label: string;
  viewport: string;
  data_url: string;
}

export interface AutomationRun {
  id: string;
  cycle_id: string;
  target_url: string;
  engine: "light" | "playwright";
  status: "running" | "completed" | "failed";
  score: number;
  summary: AutomationRunSummary;
  findings: AutomationFinding[];
  screenshots: AutomationScreenshot[];
  created_by: string;
  created_at: string;
}

export type IncidentDetectionType = "external" | "internal" | "";

export type IncidentDetectionChannel =
  | "기관 연락"
  | "사용자 신고"
  | "모니터링 알람"
  | "내부 점검"
  | "기타"
  | "";

export type IncidentStatus = "received" | "in_progress" | "resolved" | "monitoring";

export type PreventionStatus = "not_started" | "in_progress" | "completed";

export interface IncidentPlatform {
  id: string;
  name: string;
  service_url: string;
  sort_order: number;
  created_at: string;
}

export interface IncidentLog {
  id: string;
  platform_id: string;
  occurred_at: string;
  detected_at: string;
  detection_type: IncidentDetectionType;
  detection_channel: IncidentDetectionChannel;
  detector_name: string;
  target_system: string;
  symptom: string;
  root_cause: string;
  resolution_action: string;
  resolver_name: string;
  resolved_at: string;
  status: IncidentStatus;
  prevention_action: string;
  prevention_owner: string;
  prevention_due_date: string;
  prevention_status: PreventionStatus;
  notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type ActivityTargetType =
  | "cycle"
  | "checklist"
  | "issue"
  | "signoff"
  | "incident";

export interface ActivityLog {
  id: string;
  cycle_id?: string | null;
  target_type: ActivityTargetType;
  target_id: string;
  action: string;
  before_value?: string | null;
  after_value?: string | null;
  actor_name: string;
  created_at: string;
}

export interface QaStoreSnapshot {
  teams: Team[];
  projects: Project[];
  cycles: QaCycle[];
  templates: ChecklistTemplate[];
  checklistItems: QaChecklistItem[];
  issues: Issue[];
  automationRuns: AutomationRun[];
  incidentPlatforms: IncidentPlatform[];
  incidentLogs: IncidentLog[];
  activityLogs: ActivityLog[];
}
