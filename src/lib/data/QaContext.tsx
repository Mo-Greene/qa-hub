"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { isDemoModeEnabled, isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_INCIDENT_PLATFORMS,
  createInitialDemoSnapshot,
} from "@/lib/data/seedData";
import {
  CHECKLIST_STATUS_META,
  CYCLE_STATUS_META,
  INCIDENT_STATUS_META,
  ISSUE_STATUS_META,
  TEAM_SIGNOFF_META,
  generateId,
} from "@/lib/utils/format";
import { compressScreenshotFile, fileToDataUrl } from "@/lib/utils/image";
import { sendWebhookNotification } from "@/lib/notifications/webhook";
import type {
  ActivityLog,
  ActivityTargetType,
  AutomationFinding,
  AutomationRun,
  ChecklistEvidenceImage,
  ChecklistStatus,
  ChecklistTemplate,
  IncidentDetectionChannel,
  IncidentDetectionType,
  IncidentLog,
  IncidentPlatform,
  IncidentStatus,
  Issue,
  IssueAttachment,
  IssueComment,
  IssueSeverity,
  IssueStatus,
  PreventionStatus,
  PriorityLevel,
  Project,
  QaChecklistItem,
  QaCycle,
  QaIssueScope,
  QaStoreSnapshot,
  Team,
  TeamSignoffStatus,
  UserProfile,
} from "@/types/qa";

const STORAGE_KEY = "qa_hub_demo_store_v3";
const PERSONA_STORAGE_KEY = "qa_hub_demo_persona_v1";
const TEMPLATE_VERSION_KEY = "qa_hub_templates_version";
const CURRENT_TEMPLATE_VERSION = "sheet_v1";

export const DEMO_PERSONAS: UserProfile[] = [
  {
    id: "demo-dev",
    email: "dev@example.com",
    full_name: "박서준 (개발팀)",
    team_code: "DEV",
    role: "admin",
  },
  {
    id: "demo-uiux",
    email: "uiux@example.com",
    full_name: "김지민 (UI/UX)",
    team_code: "UI_UX",
    role: "member",
  },
  {
    id: "demo-da",
    email: "da@example.com",
    full_name: "이수현 (데이터분석)",
    team_code: "DA",
    role: "member",
  },
  {
    id: "demo-de",
    email: "de@example.com",
    full_name: "최도윤 (데이터엔지니어링)",
    team_code: "DE",
    role: "member",
  },
  {
    id: "demo-pm",
    email: "pm@example.com",
    full_name: "정하은 (사업관리)",
    team_code: "PM",
    role: "admin",
  },
];

interface CreateProjectInput {
  key: string;
  name: string;
  target_url: string;
  description: string;
}

interface CreateCycleInput {
  project_id: string;
  scope?: QaIssueScope;
  title: string;
  target_url: string;
  release_version: string;
  teamIds: string[];
}

interface CreateChecklistItemInput {
  cycle_id: string;
  team_id: string;
  category: string;
  title: string;
  description?: string;
  check_method?: string;
  priority?: PriorityLevel;
  status?: ChecklistStatus;
  assignee_name?: string;
  evidence_note?: string;
  automation_rule_key?: string | null;
  ai_generated?: boolean;
}

interface CreateTemplateInput {
  team_id: string;
  category: string;
  title: string;
  description: string;
  check_method: string;
  priority: PriorityLevel;
  is_automatable: boolean;
  automation_rule_key?: string | null;
}

interface CreateTeamInput {
  code: string;
  name: string;
  color: string;
  description: string;
}

interface CreateIssueInput {
  project_id: string;
  cycle_id?: string | null;
  checklist_item_id?: string | null;
  team_id: string;
  title: string;
  description: string;
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
  severity: IssueSeverity;
  status?: IssueStatus;
  environment?: Issue["environment"];
  assignee_name?: string;
  reporter_name?: string;
}

interface CreateIncidentPlatformInput {
  name: string;
  service_url?: string;
}

export interface CreateIncidentLogInput {
  platform_id: string;
  occurred_at: string;
  detected_at?: string;
  detection_type: IncidentDetectionType;
  detection_channel: IncidentDetectionChannel;
  detector_name?: string;
  target_system?: string;
  symptom: string;
  root_cause?: string;
  resolution_action?: string;
  resolver_name?: string;
  resolved_at?: string;
  status: IncidentStatus;
  prevention_action?: string;
  prevention_owner?: string;
  prevention_due_date?: string;
  prevention_status: PreventionStatus;
  notes?: string;
}

interface QaContextValue {
  mode: "supabase" | "demo";
  loading: boolean;
  user: UserProfile;
  currentTeam: Team | null;
  isDevAdmin: boolean;
  needsTeamSelection: boolean;
  setDemoPersona: (persona: UserProfile) => void;
  updateMyTeam: (teamCode: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetDemoData: () => void;

  members: UserProfile[];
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

  createTeam: (input: CreateTeamInput) => Promise<Team>;
  createProject: (input: CreateProjectInput) => Promise<Project>;
  updateProject: (
    projectId: string,
    patch: Partial<Pick<Project, "name" | "target_url" | "description">>
  ) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  createCycle: (input: CreateCycleInput) => Promise<QaCycle>;
  updateCycle: (
    cycleId: string,
    patch: Partial<
      Pick<
        QaCycle,
        "status" | "title" | "target_url" | "ai_summary" | "completed_at" | "team_signoffs"
      >
    >
  ) => Promise<void>;
  deleteCycle: (cycleId: string) => Promise<void>;

  createTemplate: (input: CreateTemplateInput) => Promise<ChecklistTemplate>;
  updateTemplate: (
    templateId: string,
    patch: Partial<
      Pick<
        ChecklistTemplate,
        | "category"
        | "title"
        | "description"
        | "check_method"
        | "priority"
        | "is_automatable"
        | "automation_rule_key"
      >
    >
  ) => Promise<void>;
  deleteTemplate: (templateId: string) => Promise<void>;

  addChecklistItems: (items: CreateChecklistItemInput[]) => Promise<QaChecklistItem[]>;
  updateChecklistItem: (
    itemId: string,
    patch: Partial<
      Pick<
        QaChecklistItem,
        | "status"
        | "assignee_name"
        | "evidence_note"
        | "evidence_images"
        | "auto_result"
        | "priority"
        | "title"
        | "category"
        | "description"
        | "check_method"
      >
    >
  ) => Promise<void>;
  addChecklistEvidenceImage: (
    itemId: string,
    file: File,
    options?: { skipCompress?: boolean; previewUrl?: string }
  ) => Promise<ChecklistEvidenceImage>;
  removeChecklistEvidenceImage: (itemId: string, imageId: string) => Promise<void>;
  deleteChecklistItem: (itemId: string) => Promise<void>;
  applyAutomationFindingsToCycle: (
    cycleId: string,
    findings: AutomationFinding[]
  ) => Promise<number>;

  createIssue: (input: CreateIssueInput) => Promise<Issue>;
  updateIssue: (
    issueId: string,
    patch: Partial<
      Pick<
        Issue,
        | "title"
        | "description"
        | "steps_to_reproduce"
        | "expected_result"
        | "actual_result"
        | "severity"
        | "status"
        | "team_id"
        | "assignee_name"
        | "environment"
      >
    >
  ) => Promise<void>;
  deleteIssue: (issueId: string) => Promise<void>;
  addIssueComment: (issueId: string, content: string) => Promise<IssueComment>;
  addIssueAttachment: (
    issueId: string,
    file: File,
    options?: { skipCompress?: boolean; previewUrl?: string }
  ) => Promise<IssueAttachment>;
  removeIssueAttachment: (issueId: string, attachmentId: string) => Promise<void>;

  saveAutomationRun: (run: AutomationRun) => Promise<AutomationRun>;

  createIncidentPlatform: (
    input: CreateIncidentPlatformInput
  ) => Promise<IncidentPlatform>;
  updateIncidentPlatform: (
    platformId: string,
    patch: Partial<CreateIncidentPlatformInput>
  ) => Promise<void>;
  deleteIncidentPlatform: (platformId: string) => Promise<void>;
  createIncidentLog: (input: CreateIncidentLogInput) => Promise<IncidentLog>;
  updateIncidentLog: (
    logId: string,
    patch: Partial<CreateIncidentLogInput>
  ) => Promise<void>;
  deleteIncidentLog: (logId: string) => Promise<void>;
}

const QaContext = createContext<QaContextValue | null>(null);

function readDemoStore(): QaStoreSnapshot {
  if (typeof window === "undefined") {
    return createInitialDemoSnapshot();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoSnapshot();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      window.localStorage.setItem(TEMPLATE_VERSION_KEY, CURRENT_TEMPLATE_VERSION);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<QaStoreSnapshot>;
    const fallback = createInitialDemoSnapshot();
    const savedTplVersion = window.localStorage.getItem(TEMPLATE_VERSION_KEY);
    let nextTemplates = parsed.templates ?? fallback.templates;
    let nextTeams = parsed.teams ?? fallback.teams;

    // 사내 QA 양식 시트 기반 표준 템플릿 1회 마이그레이션 (사용자 커스텀 항목 및 기존 QA 데이터 보존)
    if (savedTplVersion !== CURRENT_TEMPLATE_VERSION) {
      const customTemplates = (parsed.templates ?? []).filter(
        (t) => !t.id.startsWith("tpl-")
      );
      nextTemplates = [...fallback.templates, ...customTemplates];
      const fallbackTeamById = new Map(fallback.teams.map((t) => [t.id, t]));
      nextTeams = nextTeams.map((t) => {
        const updated = fallbackTeamById.get(t.id);
        return updated ? { ...t, description: updated.description } : t;
      });
      const migrated: QaStoreSnapshot = {
        ...fallback,
        ...parsed,
        teams: nextTeams,
        templates: nextTemplates,
        incidentPlatforms: Array.isArray(parsed.incidentPlatforms)
          ? parsed.incidentPlatforms
          : DEFAULT_INCIDENT_PLATFORMS,
        incidentLogs: parsed.incidentLogs ?? [],
        activityLogs: parsed.activityLogs ?? [],
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      window.localStorage.setItem(TEMPLATE_VERSION_KEY, CURRENT_TEMPLATE_VERSION);
      return migrated;
    }

    return {
      ...fallback,
      ...parsed,
      teams: nextTeams,
      templates: nextTemplates,
      incidentPlatforms: Array.isArray(parsed.incidentPlatforms)
        ? parsed.incidentPlatforms
        : DEFAULT_INCIDENT_PLATFORMS,
      incidentLogs: parsed.incidentLogs ?? [],
      activityLogs: parsed.activityLogs ?? [],
    };
  } catch {
    return createInitialDemoSnapshot();
  }
}

function writeDemoStore(snapshot: QaStoreSnapshot) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // localStorage 용량 초과 등 예외 무시
  }
}

export function QaProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<"supabase" | "demo">("demo");
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserProfile>(DEMO_PERSONAS[0]);
  const [members, setMembers] = useState<UserProfile[]>(DEMO_PERSONAS);
  const [store, setStore] = useState<QaStoreSnapshot>(() =>
    createInitialDemoSnapshot()
  );

  const currentTeam = useMemo(
    () => store.teams.find((t) => t.code === user.team_code) ?? store.teams[0] ?? null,
    [store.teams, user.team_code]
  );

  const isDevAdmin = currentTeam?.code === "DEV";
  const needsTeamSelection =
    mode === "supabase" && !loading && !user.team_code && store.teams.length > 0;

  // 저장된 데모 담당자 복원
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedId = window.localStorage.getItem(PERSONA_STORAGE_KEY);
    if (savedId) {
      const matched = DEMO_PERSONAS.find((p) => p.id === savedId);
      if (matched) setUser(matched);
    }
  }, []);

  const persistDemo = useCallback(
    (updater: (prev: QaStoreSnapshot) => QaStoreSnapshot) => {
      setStore((prev) => {
        const next = updater(prev);
        writeDemoStore(next);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const configured = isSupabaseConfigured();
      const demoCookie =
        isDemoModeEnabled() &&
        typeof document !== "undefined" &&
        document.cookie.includes("qa_hub_demo=1");

      if (!configured || demoCookie) {
        if (!active) return;
        setMode("demo");
        setStore(readDemoStore());
        setLoading(false);
        return;
      }

      const supabase = createClient();
      if (!supabase) {
        if (!active) return;
        setMode("demo");
        setStore(readDemoStore());
        setLoading(false);
        return;
      }

      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        if (!active) return;
        setMode("demo");
        setStore(readDemoStore());
        setLoading(false);
        return;
      }

      try {
        const [
          teamsRes,
          projectsRes,
          cyclesRes,
          templatesRes,
          itemsRes,
          issuesRes,
          attachmentsRes,
          commentsRes,
          runsRes,
          profileRes,
          profilesRes,
          incidentPlatformsRes,
          incidentLogsRes,
          activityLogsRes,
        ] = await Promise.all([
          supabase.from("teams").select("*").order("sort_order"),
          supabase
            .from("projects")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("qa_cycles")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase.from("checklist_templates").select("*").order("sort_order"),
          supabase.from("qa_checklist_items").select("*").order("sort_order"),
          supabase
            .from("issues")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase.from("issue_attachments").select("*").order("created_at"),
          supabase.from("issue_comments").select("*").order("created_at"),
          supabase
            .from("automation_runs")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("profiles")
            .select("*")
            .eq("id", authUser.id)
            .maybeSingle(),
          supabase.from("profiles").select("*").order("full_name"),
          supabase.from("incident_platforms").select("*").order("sort_order"),
          supabase
            .from("incident_logs")
            .select("*")
            .order("occurred_at", { ascending: false }),
          supabase
            .from("activity_logs")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(300),
        ]);

        if (!active) return;

        const attachmentsByIssue = new Map<string, IssueAttachment[]>();
        for (const att of (attachmentsRes.data ?? []) as IssueAttachment[]) {
          const list = attachmentsByIssue.get(att.issue_id) ?? [];
          list.push(att);
          attachmentsByIssue.set(att.issue_id, list);
        }

        const commentsByIssue = new Map<string, IssueComment[]>();
        for (const cmt of (commentsRes.data ?? []) as IssueComment[]) {
          const list = commentsByIssue.get(cmt.issue_id) ?? [];
          list.push(cmt);
          commentsByIssue.set(cmt.issue_id, list);
        }

        const mergedIssues: Issue[] = ((issuesRes.data ?? []) as Issue[]).map(
          (issue) => ({
            ...issue,
            attachments: attachmentsByIssue.get(issue.id) ?? [],
            comments: commentsByIssue.get(issue.id) ?? [],
          })
        );

        const resolvedUser: UserProfile =
          (profileRes.data as UserProfile | null) ?? {
            id: authUser.id,
            email: authUser.email ?? "",
            full_name:
              (authUser.user_metadata?.full_name as string | undefined) ||
              authUser.email?.split("@")[0] ||
              "사내 사용자",
            avatar_url:
              (authUser.user_metadata?.avatar_url as string | undefined) ?? null,
            team_code: null,
            role: "member",
          };
        const loadedProfiles = (profilesRes.data ?? []) as UserProfile[];
        const mergedMembers = loadedProfiles.some((m) => m.id === resolvedUser.id)
          ? loadedProfiles
          : [resolvedUser, ...loadedProfiles];

        setMode("supabase");
        setUser(resolvedUser);
        setMembers(mergedMembers);

        setStore({
          teams: (teamsRes.data ?? []) as Team[],
          projects: (projectsRes.data ?? []) as Project[],
          cycles: (cyclesRes.data ?? []) as QaCycle[],
          templates: (templatesRes.data ?? []) as ChecklistTemplate[],
          checklistItems: (itemsRes.data ?? []) as QaChecklistItem[],
          issues: mergedIssues,
          automationRuns: (runsRes.data ?? []) as AutomationRun[],
          incidentPlatforms: (incidentPlatformsRes.data ??
            []) as IncidentPlatform[],
          incidentLogs: (incidentLogsRes.data ?? []) as IncidentLog[],
          activityLogs: (activityLogsRes.data ?? []) as ActivityLog[],
        });
      } catch {
        if (!active) return;
        setMode("demo");
        setStore(readDemoStore());
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const setDemoPersona = useCallback((persona: UserProfile) => {
    setUser(persona);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PERSONA_STORAGE_KEY, persona.id);
    }
  }, []);

  const updateMyTeam = useCallback(
    async (teamCode: string) => {
      const prevTeamCode = user.team_code;
      setUser((prev) => ({ ...prev, team_code: teamCode }));
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase.from("profiles").upsert(
            {
              id: user.id,
              email: user.email,
              full_name: user.full_name,
              avatar_url: user.avatar_url ?? null,
              team_code: teamCode,
            },
            { onConflict: "id" }
          );
          if (error) {
            setUser((prev) => ({ ...prev, team_code: prevTeamCode }));
            throw error;
          }
          setMembers((prev) =>
            prev.map((m) =>
              m.id === user.id ? { ...m, team_code: teamCode } : m
            )
          );
        }
      }
    },
    [mode, user.avatar_url, user.email, user.full_name, user.id, user.team_code]
  );

  const signOut = useCallback(async () => {
    if (typeof document !== "undefined") {
      document.cookie = "qa_hub_demo=; path=/; max-age=0";
    }
    const supabase = createClient();
    if (supabase && mode === "supabase") {
      await supabase.auth.signOut();
    }
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }, [mode]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDemoSnapshot();
    writeDemoStore(fresh);
    setStore(fresh);
  }, []);

  const recordActivity = useCallback(
    (entry: {
      cycle_id?: string | null;
      target_type: ActivityTargetType;
      target_id: string;
      action: string;
      before_value?: string | null;
      after_value?: string | null;
    }) => {
      const log: ActivityLog = {
        id: generateId(),
        cycle_id: entry.cycle_id ?? null,
        target_type: entry.target_type,
        target_id: entry.target_id,
        action: entry.action,
        before_value: entry.before_value ?? null,
        after_value: entry.after_value ?? null,
        actor_name: user.full_name,
        created_at: new Date().toISOString(),
      };

      if (mode === "supabase") {
        setStore((prev) => ({
          ...prev,
          activityLogs: [log, ...prev.activityLogs].slice(0, 300),
        }));
        const supabase = createClient();
        if (supabase) {
          supabase
            .from("activity_logs")
            .insert({
              cycle_id: log.cycle_id,
              target_type: log.target_type,
              target_id: log.target_id,
              action: log.action,
              before_value: log.before_value,
              after_value: log.after_value,
              actor_name: log.actor_name,
            })
            .then(() => undefined);
        }
        return;
      }

      persistDemo((prev) => ({
        ...prev,
        activityLogs: [log, ...prev.activityLogs].slice(0, 300),
      }));
    },
    [mode, persistDemo, user.full_name]
  );

  const createTeam = useCallback(
    async (input: CreateTeamInput): Promise<Team> => {
      const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
      const newTeam: Team = {
        id: generateId(),
        code,
        name: input.name.trim(),
        color: input.color || "#6366F1",
        description: input.description.trim(),
        sort_order: store.teams.length + 1,
      };

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("teams")
            .insert({
              code: newTeam.code,
              name: newTeam.name,
              color: newTeam.color,
              description: newTeam.description,
              sort_order: newTeam.sort_order,
            })
            .select("*")
            .single();
          if (error) throw error;
          const saved = data as Team;
          setStore((prev) => ({ ...prev, teams: [...prev.teams, saved] }));
          return saved;
        }
      }

      persistDemo((prev) => ({ ...prev, teams: [...prev.teams, newTeam] }));
      return newTeam;
    },
    [mode, persistDemo, store.teams.length]
  );

  const createProject = useCallback(
    async (input: CreateProjectInput): Promise<Project> => {
      const normalizedKey = input.key
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 10);

      const newProject: Project = {
        id: generateId(),
        key: normalizedKey || "WEB",
        name: input.name.trim(),
        target_url: input.target_url.trim(),
        description: input.description.trim(),
        issue_seq: 0,
        created_at: new Date().toISOString(),
      };

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("projects")
            .insert({
              key: newProject.key,
              name: newProject.name,
              target_url: newProject.target_url,
              description: newProject.description,
              created_by: user.id,
            })
            .select("*")
            .single();
          if (error) throw error;
          const saved = data as Project;
          setStore((prev) => ({
            ...prev,
            projects: [saved, ...prev.projects],
          }));
          return saved;
        }
      }

      if (store.projects.some((p) => p.key === newProject.key)) {
        throw new Error(`이미 사용 중인 프로젝트 키(${newProject.key})입니다.`);
      }

      persistDemo((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
      }));
      return newProject;
    },
    [mode, persistDemo, store.projects, user.id]
  );

  const updateProject = useCallback(
    async (
      projectId: string,
      patch: Partial<Pick<Project, "name" | "target_url" | "description">>
    ) => {
      const cleaned = {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.target_url !== undefined
          ? { target_url: patch.target_url.trim() }
          : {}),
        ...(patch.description !== undefined
          ? { description: patch.description.trim() }
          : {}),
      };
      if (mode === "supabase") {
        let prevProject: Project | undefined;
        setStore((prev) => {
          prevProject = prev.projects.find((p) => p.id === projectId);
          return {
            ...prev,
            projects: prev.projects.map((p) =>
              p.id === projectId ? { ...p, ...cleaned } : p
            ),
          };
        });
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("projects")
            .update(cleaned)
            .eq("id", projectId);
          if (error) {
            if (prevProject) {
              const rollback = prevProject;
              setStore((prev) => ({
                ...prev,
                projects: prev.projects.map((p) =>
                  p.id === projectId ? rollback : p
                ),
              }));
            }
            throw error;
          }
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, ...cleaned } : p
        ),
      }));
    },
    [mode, persistDemo]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("projects")
            .delete()
            .eq("id", projectId);
          if (error) throw error;
          setStore((prev) => {
            const removedCycleIds = new Set(
              prev.cycles
                .filter((c) => c.project_id === projectId)
                .map((c) => c.id)
            );
            return {
              ...prev,
              projects: prev.projects.filter((p) => p.id !== projectId),
              cycles: prev.cycles.filter((c) => c.project_id !== projectId),
              checklistItems: prev.checklistItems.filter(
                (i) => !removedCycleIds.has(i.cycle_id)
              ),
              issues: prev.issues.filter((i) => i.project_id !== projectId),
              automationRuns: prev.automationRuns.filter(
                (r) => !removedCycleIds.has(r.cycle_id)
              ),
            };
          });
          return;
        }
      }

      persistDemo((prev) => {
        const removedCycleIds = new Set(
          prev.cycles
            .filter((c) => c.project_id === projectId)
            .map((c) => c.id)
        );
        return {
          ...prev,
          projects: prev.projects.filter((p) => p.id !== projectId),
          cycles: prev.cycles.filter((c) => c.project_id !== projectId),
          checklistItems: prev.checklistItems.filter(
            (i) => !removedCycleIds.has(i.cycle_id)
          ),
          issues: prev.issues.filter((i) => i.project_id !== projectId),
          automationRuns: prev.automationRuns.filter(
            (r) => !removedCycleIds.has(r.cycle_id)
          ),
        };
      });
    },
    [mode, persistDemo]
  );

  const createCycle = useCallback(
    async (input: CreateCycleInput): Promise<QaCycle> => {
      const now = new Date().toISOString();
      const maxQaNum = store.cycles.reduce((max, c) => {
        const m = /^QA-(\d+)$/.exec(c.qa_key ?? "");
        return m ? Math.max(max, Number(m[1])) : max;
      }, 100);
      const qaKey = `QA-${maxQaNum + 1}`;
      const scope: QaIssueScope = input.scope ?? "release";
      const ownerTeamId = currentTeam?.id ?? input.teamIds[0] ?? null;
      const effectiveTeamIds =
        input.teamIds.length > 0
          ? input.teamIds
          : ownerTeamId
          ? [ownerTeamId]
          : [];
      const initialSignoffs: Record<string, TeamSignoffStatus> = {};
      for (const tid of effectiveTeamIds) {
        initialSignoffs[tid] = "pending";
      }
      const selectedTemplates = store.templates.filter((t) =>
        effectiveTeamIds.includes(t.team_id)
      );

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data: cycleData, error: cycleError } = await supabase
            .from("qa_cycles")
            .insert({
              project_id: input.project_id,
              owner_team_id: ownerTeamId,
              qa_key: qaKey,
              scope,
              title: input.title.trim(),
              target_url: input.target_url.trim(),
              release_version: input.release_version.trim() || "v1.0.0",
              status: "in_progress",
              team_signoffs: initialSignoffs,
              created_by: user.id,
            })
            .select("*")
            .single();
          if (cycleError) throw cycleError;
          const savedCycle = cycleData as QaCycle;

          let savedItems: QaChecklistItem[] = [];
          if (selectedTemplates.length > 0) {
            const payload = selectedTemplates.map((tpl) => ({
              cycle_id: savedCycle.id,
              team_id: tpl.team_id,
              template_id: tpl.id,
              category: tpl.category,
              title: tpl.title,
              description: tpl.description,
              check_method: tpl.check_method,
              priority: tpl.priority,
              status: "todo",
              assignee_name: "",
              evidence_note: "",
              automation_rule_key: tpl.automation_rule_key ?? null,
              ai_generated: false,
              sort_order: tpl.sort_order,
            }));
            const { data: itemsData, error: itemsError } = await supabase
              .from("qa_checklist_items")
              .insert(payload)
              .select("*");
            if (itemsError) throw itemsError;
            savedItems = (itemsData ?? []) as QaChecklistItem[];
          }

          setStore((prev) => ({
            ...prev,
            cycles: [savedCycle, ...prev.cycles],
            checklistItems: [...prev.checklistItems, ...savedItems],
          }));
          recordActivity({
            cycle_id: savedCycle.id,
            target_type: "cycle",
            target_id: savedCycle.id,
            action: `${savedCycle.qa_key || "QA"} 생성 (${savedCycle.title})`,
            after_value: CYCLE_STATUS_META[savedCycle.status].label,
          });
          sendWebhookNotification({
            event: "cycle_created",
            title: `${savedCycle.qa_key || "QA"} ${savedCycle.title}`,
            summary: `버전 ${savedCycle.release_version} · 체크리스트 ${savedItems.length}건`,
            actor: user.full_name,
            url: savedCycle.target_url,
          });
          return savedCycle;
        }
      }

      const newCycle: QaCycle = {
        id: generateId(),
        project_id: input.project_id,
        owner_team_id: ownerTeamId,
        qa_key: qaKey,
        scope,
        title: input.title.trim(),
        target_url: input.target_url.trim(),
        release_version: input.release_version.trim() || "v1.0.0",
        status: "in_progress",
        team_signoffs: initialSignoffs,
        started_at: now,
        completed_at: null,
        ai_summary: null,
        created_at: now,
      };

      const newItems: QaChecklistItem[] = selectedTemplates.map((tpl) => ({
        id: generateId(),
        cycle_id: newCycle.id,
        team_id: tpl.team_id,
        template_id: tpl.id,
        category: tpl.category,
        title: tpl.title,
        description: tpl.description,
        check_method: tpl.check_method,
        priority: tpl.priority,
        status: "todo",
        assignee_name: "",
        evidence_note: "",
        evidence_images: [],
        automation_rule_key: tpl.automation_rule_key ?? null,
        auto_result: null,
        ai_generated: false,
        sort_order: tpl.sort_order,
        updated_at: now,
      }));

      persistDemo((prev) => ({
        ...prev,
        cycles: [newCycle, ...prev.cycles],
        checklistItems: [...prev.checklistItems, ...newItems],
      }));
      recordActivity({
        cycle_id: newCycle.id,
        target_type: "cycle",
        target_id: newCycle.id,
        action: `${newCycle.qa_key || "QA"} 생성 (${newCycle.title})`,
        after_value: CYCLE_STATUS_META[newCycle.status].label,
      });
      sendWebhookNotification({
        event: "cycle_created",
        title: `${newCycle.qa_key || "QA"} ${newCycle.title}`,
        summary: `버전 ${newCycle.release_version} · 체크리스트 ${newItems.length}건`,
        actor: user.full_name,
        url: newCycle.target_url,
      });
      return newCycle;
    },
    [
      currentTeam?.id,
      mode,
      persistDemo,
      recordActivity,
      store.cycles,
      store.templates,
      user.full_name,
      user.id,
    ]
  );

  const updateCycle = useCallback(
    async (
      cycleId: string,
      patch: Partial<
        Pick<
          QaCycle,
          "status" | "title" | "target_url" | "ai_summary" | "completed_at" | "team_signoffs"
        >
      >
    ) => {
      const existing = store.cycles.find((c) => c.id === cycleId);
      const finalPatch: Partial<QaCycle> = { ...patch };
      if (patch.status === "completed" && !patch.completed_at) {
        finalPatch.completed_at = new Date().toISOString();
      }

      const logCycleChange = () => {
        if (!existing) return;
        if (patch.status && patch.status !== existing.status) {
          recordActivity({
            cycle_id: cycleId,
            target_type: "cycle",
            target_id: cycleId,
            action: "QA 상태 변경",
            before_value: CYCLE_STATUS_META[existing.status].label,
            after_value: CYCLE_STATUS_META[patch.status].label,
          });
        }
        if (patch.team_signoffs) {
          for (const [tid, nextStatus] of Object.entries(patch.team_signoffs)) {
            const prevStatus = existing.team_signoffs?.[tid] ?? "pending";
            if (prevStatus !== nextStatus) {
              const teamName =
                store.teams.find((t) => t.id === tid)?.name ?? "팀";
              recordActivity({
                cycle_id: cycleId,
                target_type: "signoff",
                target_id: `${cycleId}:${tid}`,
                action: `${teamName} 검수 상태 변경`,
                before_value: TEAM_SIGNOFF_META[prevStatus].label,
                after_value: TEAM_SIGNOFF_META[nextStatus].label,
              });
              if (nextStatus === "approved" || nextStatus === "rejected") {
                sendWebhookNotification({
                  event: "team_signoff",
                  title: `${existing.qa_key || "QA"} ${existing.title}`,
                  summary: `${teamName} 검수: ${TEAM_SIGNOFF_META[nextStatus].label}`,
                  actor: user.full_name,
                  url: existing.target_url,
                });
              }
            }
          }
        }
      };

      if (mode === "supabase") {
        let prevCycle: QaCycle | undefined;
        setStore((prev) => {
          prevCycle = prev.cycles.find((c) => c.id === cycleId);
          return {
            ...prev,
            cycles: prev.cycles.map((c) =>
              c.id === cycleId ? { ...c, ...finalPatch } : c
            ),
          };
        });
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("qa_cycles")
            .update(finalPatch)
            .eq("id", cycleId);
          if (error) {
            if (prevCycle) {
              const rollback = prevCycle;
              setStore((prev) => ({
                ...prev,
                cycles: prev.cycles.map((c) =>
                  c.id === cycleId ? rollback : c
                ),
              }));
            }
            throw error;
          }
          logCycleChange();
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        cycles: prev.cycles.map((c) =>
          c.id === cycleId ? { ...c, ...finalPatch } : c
        ),
      }));
      logCycleChange();
    },
    [mode, persistDemo, recordActivity, store.cycles, store.teams, user.full_name]
  );

  const deleteCycle = useCallback(
    async (cycleId: string) => {
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("qa_cycles")
            .delete()
            .eq("id", cycleId);
          if (error) throw error;
          setStore((prev) => ({
            ...prev,
            cycles: prev.cycles.filter((c) => c.id !== cycleId),
            checklistItems: prev.checklistItems.filter(
              (i) => i.cycle_id !== cycleId
            ),
            issues: prev.issues.filter((i) => i.cycle_id !== cycleId),
            automationRuns: prev.automationRuns.filter(
              (r) => r.cycle_id !== cycleId
            ),
            activityLogs: prev.activityLogs.filter(
              (l) => l.cycle_id !== cycleId
            ),
          }));
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        cycles: prev.cycles.filter((c) => c.id !== cycleId),
        checklistItems: prev.checklistItems.filter(
          (i) => i.cycle_id !== cycleId
        ),
        issues: prev.issues.filter((i) => i.cycle_id !== cycleId),
        automationRuns: prev.automationRuns.filter(
          (r) => r.cycle_id !== cycleId
        ),
        activityLogs: prev.activityLogs.filter((l) => l.cycle_id !== cycleId),
      }));
    },
    [mode, persistDemo]
  );

  const createTemplate = useCallback(
    async (input: CreateTemplateInput): Promise<ChecklistTemplate> => {
      const nextSort =
        store.templates.filter((t) => t.team_id === input.team_id).length + 1;
      const newTpl: ChecklistTemplate = {
        id: generateId(),
        team_id: input.team_id,
        category: input.category.trim() || "일반",
        title: input.title.trim(),
        description: input.description.trim(),
        check_method: input.check_method.trim(),
        priority: input.priority,
        is_automatable: input.is_automatable,
        automation_rule_key: input.automation_rule_key || null,
        is_default: true,
        sort_order: nextSort,
      };

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("checklist_templates")
            .insert({
              team_id: newTpl.team_id,
              category: newTpl.category,
              title: newTpl.title,
              description: newTpl.description,
              check_method: newTpl.check_method,
              priority: newTpl.priority,
              is_automatable: newTpl.is_automatable,
              automation_rule_key: newTpl.automation_rule_key,
              is_default: true,
              sort_order: newTpl.sort_order,
            })
            .select("*")
            .single();
          if (error) throw error;
          const saved = data as ChecklistTemplate;
          setStore((prev) => ({
            ...prev,
            templates: [...prev.templates, saved],
          }));
          recordActivity({
            target_type: "checklist",
            target_id: saved.id,
            action: `템플릿 추가: ${saved.title.slice(0, 40)}`,
            after_value: saved.category,
          });
          return saved;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        templates: [...prev.templates, newTpl],
      }));
      recordActivity({
        target_type: "checklist",
        target_id: newTpl.id,
        action: `템플릿 추가: ${newTpl.title.slice(0, 40)}`,
        after_value: newTpl.category,
      });
      return newTpl;
    },
    [mode, persistDemo, recordActivity, store.templates]
  );

  const updateTemplate = useCallback(
    async (
      templateId: string,
      patch: Partial<
        Pick<
          ChecklistTemplate,
          | "category"
          | "title"
          | "description"
          | "check_method"
          | "priority"
          | "is_automatable"
          | "automation_rule_key"
        >
      >
    ) => {
      const cleaned = {
        ...(patch.category !== undefined
          ? { category: patch.category.trim() || "일반" }
          : {}),
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.description !== undefined
          ? { description: patch.description.trim() }
          : {}),
        ...(patch.check_method !== undefined
          ? { check_method: patch.check_method.trim() }
          : {}),
        ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
        ...(patch.is_automatable !== undefined
          ? { is_automatable: patch.is_automatable }
          : {}),
        ...(patch.automation_rule_key !== undefined
          ? { automation_rule_key: patch.automation_rule_key || null }
          : {}),
      };

      if (mode === "supabase") {
        let prevTpl: ChecklistTemplate | undefined;
        setStore((prev) => {
          prevTpl = prev.templates.find((t) => t.id === templateId);
          return {
            ...prev,
            templates: prev.templates.map((t) =>
              t.id === templateId ? { ...t, ...cleaned } : t
            ),
          };
        });
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("checklist_templates")
            .update(cleaned)
            .eq("id", templateId);
          if (error) {
            if (prevTpl) {
              const rollback = prevTpl;
              setStore((prev) => ({
                ...prev,
                templates: prev.templates.map((t) =>
                  t.id === templateId ? rollback : t
                ),
              }));
            }
            throw error;
          }
          recordActivity({
            target_type: "checklist",
            target_id: templateId,
            action: `템플릿 수정: ${(cleaned.title ?? prevTpl?.title ?? "").slice(0, 40)}`,
            after_value: cleaned.category ?? prevTpl?.category ?? "수정됨",
          });
          return;
        }
      }

      const targetTpl = store.templates.find((t) => t.id === templateId);
      persistDemo((prev) => ({
        ...prev,
        templates: prev.templates.map((t) =>
          t.id === templateId ? { ...t, ...cleaned } : t
        ),
      }));
      recordActivity({
        target_type: "checklist",
        target_id: templateId,
        action: `템플릿 수정: ${(cleaned.title ?? targetTpl?.title ?? "").slice(0, 40)}`,
        after_value: cleaned.category ?? targetTpl?.category ?? "수정됨",
      });
    },
    [mode, persistDemo, recordActivity, store.templates]
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      const targetTpl = store.templates.find((t) => t.id === templateId);
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("checklist_templates")
            .delete()
            .eq("id", templateId);
          if (error) throw error;
          setStore((prev) => ({
            ...prev,
            templates: prev.templates.filter((t) => t.id !== templateId),
          }));
          if (targetTpl) {
            recordActivity({
              target_type: "checklist",
              target_id: templateId,
              action: `템플릿 삭제: ${targetTpl.title.slice(0, 40)}`,
              after_value: "삭제됨",
            });
          }
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        templates: prev.templates.filter((t) => t.id !== templateId),
      }));
      if (targetTpl) {
        recordActivity({
          target_type: "checklist",
          target_id: templateId,
          action: `템플릿 삭제: ${targetTpl.title.slice(0, 40)}`,
          after_value: "삭제됨",
        });
      }
    },
    [mode, persistDemo, recordActivity, store.templates]
  );

  const addChecklistItems = useCallback(
    async (items: CreateChecklistItemInput[]): Promise<QaChecklistItem[]> => {
      if (items.length === 0) return [];
      const now = new Date().toISOString();

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const payload = items.map((item, idx) => ({
            cycle_id: item.cycle_id,
            team_id: item.team_id,
            category: item.category || "일반",
            title: item.title.trim(),
            description: item.description?.trim() ?? "",
            check_method: item.check_method?.trim() ?? "",
            priority: item.priority ?? "medium",
            status: item.status ?? "todo",
            assignee_name: item.assignee_name ?? "",
            evidence_note: item.evidence_note ?? "",
            automation_rule_key: item.automation_rule_key ?? null,
            ai_generated: Boolean(item.ai_generated),
            sort_order: store.checklistItems.length + idx + 1,
          }));
          const { data, error } = await supabase
            .from("qa_checklist_items")
            .insert(payload)
            .select("*");
          if (error) throw error;
          const saved = (data ?? []) as QaChecklistItem[];
          setStore((prev) => ({
            ...prev,
            checklistItems: [...prev.checklistItems, ...saved],
          }));
          return saved;
        }
      }

      const created: QaChecklistItem[] = items.map((item, idx) => ({
        id: generateId(),
        cycle_id: item.cycle_id,
        team_id: item.team_id,
        template_id: null,
        category: item.category || "일반",
        title: item.title.trim(),
        description: item.description?.trim() ?? "",
        check_method: item.check_method?.trim() ?? "",
        priority: item.priority ?? "medium",
        status: item.status ?? "todo",
        assignee_name: item.assignee_name ?? "",
        evidence_note: item.evidence_note ?? "",
        automation_rule_key: item.automation_rule_key ?? null,
        auto_result: null,
        ai_generated: Boolean(item.ai_generated),
        sort_order: store.checklistItems.length + idx + 1,
        updated_at: now,
      }));

      persistDemo((prev) => ({
        ...prev,
        checklistItems: [...prev.checklistItems, ...created],
      }));
      return created;
    },
    [mode, persistDemo, store.checklistItems.length]
  );

  const updateChecklistItem = useCallback(
    async (
      itemId: string,
      patch: Partial<
        Pick<
          QaChecklistItem,
          | "status"
          | "assignee_name"
          | "evidence_note"
          | "evidence_images"
          | "auto_result"
          | "priority"
          | "title"
          | "category"
          | "description"
          | "check_method"
        >
      >
    ) => {
      const now = new Date().toISOString();
      const existing = store.checklistItems.find((item) => item.id === itemId);

      const logChecklistChange = () => {
        if (!existing) return;
        if (patch.status && patch.status !== existing.status) {
          recordActivity({
            cycle_id: existing.cycle_id,
            target_type: "checklist",
            target_id: itemId,
            action: `체크리스트: ${existing.title.slice(0, 36)}`,
            before_value: CHECKLIST_STATUS_META[existing.status].label,
            after_value: CHECKLIST_STATUS_META[patch.status].label,
          });
        } else if (
          patch.evidence_note !== undefined &&
          patch.evidence_note.trim() !== existing.evidence_note.trim()
        ) {
          recordActivity({
            cycle_id: existing.cycle_id,
            target_type: "checklist",
            target_id: itemId,
            action: `체크리스트 메모: ${existing.title.slice(0, 36)}`,
            after_value: patch.evidence_note.trim().slice(0, 40) || "메모 삭제",
          });
        }
      };

      if (mode === "supabase") {
        let prevItem: QaChecklistItem | undefined;
        setStore((prev) => {
          prevItem = prev.checklistItems.find((item) => item.id === itemId);
          return {
            ...prev,
            checklistItems: prev.checklistItems.map((item) =>
              item.id === itemId ? { ...item, ...patch, updated_at: now } : item
            ),
          };
        });
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("qa_checklist_items")
            .update(patch)
            .eq("id", itemId);
          if (error) {
            if (prevItem) {
              const rollback = prevItem;
              setStore((prev) => ({
                ...prev,
                checklistItems: prev.checklistItems.map((item) =>
                  item.id === itemId ? rollback : item
                ),
              }));
            }
            throw error;
          }
          logChecklistChange();
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        checklistItems: prev.checklistItems.map((item) =>
          item.id === itemId ? { ...item, ...patch, updated_at: now } : item
        ),
      }));
      logChecklistChange();
    },
    [mode, persistDemo, recordActivity, store.checklistItems]
  );

  const addChecklistEvidenceImage = useCallback(
    async (
      itemId: string,
      rawFile: File,
      options?: { skipCompress?: boolean; previewUrl?: string }
    ): Promise<ChecklistEvidenceImage> => {
      const now = new Date().toISOString();
      const file = options?.skipCompress
        ? rawFile
        : (await compressScreenshotFile(rawFile)).file;
      const previewUrl = options?.skipCompress
        ? options.previewUrl || (await fileToDataUrl(rawFile))
        : await fileToDataUrl(file);

      const currentImages =
        store.checklistItems.find((i) => i.id === itemId)?.evidence_images ?? [];

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const ext = file.name.split(".").pop() || "webp";
          const filePath = `checklists/${itemId}/${Date.now()}.${ext}`;
          const { error: uploadError } = await supabase.storage
            .from("qa-attachments")
            .upload(filePath, file, { upsert: true });
          if (uploadError) throw uploadError;

          const { data: urlData } = supabase.storage
            .from("qa-attachments")
            .getPublicUrl(filePath);

          const saved: ChecklistEvidenceImage = {
            id: generateId(),
            file_path: filePath,
            public_url: urlData.publicUrl,
            file_name: file.name,
            uploaded_by: user.full_name,
            created_at: now,
          };
          const nextImages = [...currentImages, saved];
          await updateChecklistItem(itemId, { evidence_images: nextImages });
          return saved;
        }
      }

      const saved: ChecklistEvidenceImage = {
        id: generateId(),
        file_path: `demo/${file.name}`,
        public_url: previewUrl,
        file_name: file.name,
        uploaded_by: user.full_name,
        created_at: now,
      };
      await updateChecklistItem(itemId, {
        evidence_images: [...currentImages, saved],
      });
      return saved;
    },
    [mode, store.checklistItems, updateChecklistItem, user.full_name]
  );

  const removeChecklistEvidenceImage = useCallback(
    async (itemId: string, imageId: string) => {
      const currentImages =
        store.checklistItems.find((i) => i.id === itemId)?.evidence_images ?? [];
      const target = currentImages.find((img) => img.id === imageId);
      const nextImages = currentImages.filter((img) => img.id !== imageId);

      await updateChecklistItem(itemId, { evidence_images: nextImages });

      if (
        mode === "supabase" &&
        target?.file_path &&
        !target.file_path.startsWith("demo/")
      ) {
        const supabase = createClient();
        if (supabase) {
          await supabase.storage
            .from("qa-attachments")
            .remove([target.file_path]);
        }
      }
    },
    [mode, store.checklistItems, updateChecklistItem]
  );

  const deleteChecklistItem = useCallback(
    async (itemId: string) => {
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("qa_checklist_items")
            .delete()
            .eq("id", itemId);
          if (error) throw error;
          setStore((prev) => ({
            ...prev,
            checklistItems: prev.checklistItems.filter((i) => i.id !== itemId),
          }));
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        checklistItems: prev.checklistItems.filter((i) => i.id !== itemId),
      }));
    },
    [mode, persistDemo]
  );

  const applyAutomationFindingsToCycle = useCallback(
    async (cycleId: string, findings: AutomationFinding[]): Promise<number> => {
      const findingByRule = new Map(findings.map((f) => [f.rule_key, f]));
      const matchingItems = store.checklistItems.filter(
        (item) =>
          item.cycle_id === cycleId &&
          item.automation_rule_key &&
          findingByRule.has(item.automation_rule_key)
      );

      let updatedCount = 0;
      for (const item of matchingItems) {
        const finding = findingByRule.get(item.automation_rule_key!);
        if (!finding) continue;

        const nextStatus: ChecklistStatus =
          finding.status === "pass"
            ? "pass"
            : finding.status === "fail"
            ? "fail"
            : "in_progress";

        await updateChecklistItem(item.id, {
          status: nextStatus,
          auto_result: finding,
          evidence_note: `[자동화 QA] ${finding.detail}`,
          assignee_name: item.assignee_name || "자동화 QA 엔진",
        });
        updatedCount += 1;
      }

      return updatedCount;
    },
    [store.checklistItems, updateChecklistItem]
  );

  const createIssue = useCallback(
    async (input: CreateIssueInput): Promise<Issue> => {
      const now = new Date().toISOString();

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("issues")
            .insert({
              project_id: input.project_id,
              cycle_id: input.cycle_id ?? null,
              checklist_item_id: input.checklist_item_id ?? null,
              issue_key: "",
              team_id: input.team_id,
              title: input.title.trim(),
              description: input.description.trim(),
              steps_to_reproduce: input.steps_to_reproduce.trim(),
              expected_result: input.expected_result.trim(),
              actual_result: input.actual_result.trim(),
              severity: input.severity,
              status: input.status ?? "open",
              environment: input.environment ?? {},
              assignee_name: input.assignee_name ?? "",
              reporter_name: input.reporter_name || user.full_name,
            })
            .select("*")
            .single();
          if (error) throw error;
          const saved: Issue = {
            ...(data as Issue),
            attachments: [],
            comments: [],
          };
          setStore((prev) => ({
            ...prev,
            issues: [saved, ...prev.issues],
          }));
          recordActivity({
            cycle_id: saved.cycle_id ?? null,
            target_type: "issue",
            target_id: saved.id,
            action: `결함 등록 (${saved.issue_key}: ${saved.title})`,
            after_value: ISSUE_STATUS_META[saved.status].label.split(" ")[0],
          });
          if (saved.severity === "blocker" || saved.severity === "critical") {
            sendWebhookNotification({
              event: "critical_issue",
              title: `[${saved.issue_key}] ${saved.title}`,
              summary: `심각도: ${saved.severity.toUpperCase()} · ${saved.actual_result || saved.description || "확인 필요"}`,
              actor: saved.reporter_name,
              url: saved.environment?.url,
            });
          }
          return saved;
        }
      }

      const project = store.projects.find((p) => p.id === input.project_id);
      const nextSeq = (project?.issue_seq ?? store.issues.length) + 1;
      const issueKey = `${project?.key ?? "QA"}-${nextSeq}`;

      const created: Issue = {
        id: generateId(),
        project_id: input.project_id,
        cycle_id: input.cycle_id ?? null,
        checklist_item_id: input.checklist_item_id ?? null,
        issue_key: issueKey,
        team_id: input.team_id,
        title: input.title.trim(),
        description: input.description.trim(),
        steps_to_reproduce: input.steps_to_reproduce.trim(),
        expected_result: input.expected_result.trim(),
        actual_result: input.actual_result.trim(),
        severity: input.severity,
        status: input.status ?? "open",
        environment: input.environment ?? {},
        assignee_name: input.assignee_name ?? "",
        reporter_name: input.reporter_name || user.full_name,
        attachments: [],
        comments: [],
        created_at: now,
        updated_at: now,
      };

      persistDemo((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === input.project_id ? { ...p, issue_seq: nextSeq } : p
        ),
        issues: [created, ...prev.issues],
      }));
      recordActivity({
        cycle_id: created.cycle_id ?? null,
        target_type: "issue",
        target_id: created.id,
        action: `결함 등록 (${created.issue_key}: ${created.title})`,
        after_value: ISSUE_STATUS_META[created.status].label.split(" ")[0],
      });
      if (created.severity === "blocker" || created.severity === "critical") {
        sendWebhookNotification({
          event: "critical_issue",
          title: `[${created.issue_key}] ${created.title}`,
          summary: `심각도: ${created.severity.toUpperCase()} · ${created.actual_result || created.description || "확인 필요"}`,
          actor: created.reporter_name,
          url: created.environment?.url,
        });
      }
      return created;
    },
    [
      mode,
      persistDemo,
      recordActivity,
      store.issues.length,
      store.projects,
      user.full_name,
    ]
  );

  const updateIssue = useCallback(
    async (
      issueId: string,
      patch: Partial<
        Pick<
          Issue,
          | "title"
          | "description"
          | "steps_to_reproduce"
          | "expected_result"
          | "actual_result"
          | "severity"
          | "status"
          | "team_id"
          | "assignee_name"
          | "environment"
        >
      >
    ) => {
      const now = new Date().toISOString();
      const existing = store.issues.find((i) => i.id === issueId);

      const logIssueChange = () => {
        if (existing && patch.status && patch.status !== existing.status) {
          recordActivity({
            cycle_id: existing.cycle_id ?? null,
            target_type: "issue",
            target_id: issueId,
            action: `${existing.issue_key} 상태 변경`,
            before_value: ISSUE_STATUS_META[existing.status].label.split(" ")[0],
            after_value: ISSUE_STATUS_META[patch.status].label.split(" ")[0],
          });
        }
      };

      if (mode === "supabase") {
        let prevIssue: Issue | undefined;
        setStore((prev) => {
          prevIssue = prev.issues.find((issue) => issue.id === issueId);
          return {
            ...prev,
            issues: prev.issues.map((issue) =>
              issue.id === issueId
                ? { ...issue, ...patch, updated_at: now }
                : issue
            ),
          };
        });
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("issues")
            .update(patch)
            .eq("id", issueId);
          if (error) {
            if (prevIssue) {
              const rollback = prevIssue;
              setStore((prev) => ({
                ...prev,
                issues: prev.issues.map((issue) =>
                  issue.id === issueId ? rollback : issue
                ),
              }));
            }
            throw error;
          }
          logIssueChange();
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === issueId ? { ...issue, ...patch, updated_at: now } : issue
        ),
      }));
      logIssueChange();
    },
    [mode, persistDemo, recordActivity, store.issues]
  );

  const deleteIssue = useCallback(
    async (issueId: string) => {
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("issues")
            .delete()
            .eq("id", issueId);
          if (error) throw error;
          setStore((prev) => ({
            ...prev,
            issues: prev.issues.filter((i) => i.id !== issueId),
          }));
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        issues: prev.issues.filter((i) => i.id !== issueId),
      }));
    },
    [mode, persistDemo]
  );

  const addIssueComment = useCallback(
    async (issueId: string, content: string): Promise<IssueComment> => {
      const teamName =
        store.teams.find((t) => t.code === user.team_code)?.name ?? "QA";
      const now = new Date().toISOString();

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("issue_comments")
            .insert({
              issue_id: issueId,
              author_name: user.full_name,
              author_team: teamName,
              content: content.trim(),
            })
            .select("*")
            .single();
          if (error) throw error;
          const saved = data as IssueComment;
          const targetIssue = store.issues.find((i) => i.id === issueId);
          setStore((prev) => ({
            ...prev,
            issues: prev.issues.map((issue) =>
              issue.id === issueId
                ? { ...issue, comments: [...(issue.comments ?? []), saved] }
                : issue
            ),
          }));
          recordActivity({
            cycle_id: targetIssue?.cycle_id ?? null,
            target_type: "issue",
            target_id: issueId,
            action: `결함 댓글 (${targetIssue?.issue_key ?? "이슈"})`,
            after_value: content.trim().slice(0, 40),
          });
          return saved;
        }
      }

      const comment: IssueComment = {
        id: generateId(),
        issue_id: issueId,
        author_name: user.full_name,
        author_team: teamName,
        content: content.trim(),
        created_at: now,
      };
      const targetIssue = store.issues.find((i) => i.id === issueId);

      persistDemo((prev) => ({
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === issueId
            ? { ...issue, comments: [...(issue.comments ?? []), comment] }
            : issue
        ),
      }));
      recordActivity({
        cycle_id: targetIssue?.cycle_id ?? null,
        target_type: "issue",
        target_id: issueId,
        action: `결함 댓글 (${targetIssue?.issue_key ?? "이슈"})`,
        after_value: content.trim().slice(0, 40),
      });
      return comment;
    },
    [mode, persistDemo, recordActivity, store.issues, store.teams, user.full_name, user.team_code]
  );

  const addIssueAttachment = useCallback(
    async (
      issueId: string,
      rawFile: File,
      options?: { skipCompress?: boolean; previewUrl?: string }
    ): Promise<IssueAttachment> => {
      const now = new Date().toISOString();
      const file = options?.skipCompress
        ? rawFile
        : (await compressScreenshotFile(rawFile)).file;
      const previewUrl = options?.skipCompress
        ? options.previewUrl || (await fileToDataUrl(rawFile))
        : await fileToDataUrl(file);

      if (mode === "supabase") {
        const tempId = `temp-${generateId()}`;
        const optimisticAttachment: IssueAttachment = {
          id: tempId,
          issue_id: issueId,
          file_path: `uploading/${file.name}`,
          public_url: previewUrl,
          file_name: file.name,
          uploaded_by: user.full_name,
          created_at: now,
        };
        setStore((prev) => ({
          ...prev,
          issues: prev.issues.map((issue) =>
            issue.id === issueId
              ? {
                  ...issue,
                  attachments: [
                    ...(issue.attachments ?? []),
                    optimisticAttachment,
                  ],
                }
              : issue
          ),
        }));

        const supabase = createClient();
        if (supabase) {
          const ext = file.name.split(".").pop() || "webp";
          const filePath = `issues/${issueId}/${Date.now()}.${ext}`;
          try {
            const { error: uploadError } = await supabase.storage
              .from("qa-attachments")
              .upload(filePath, file, { upsert: true });
            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
              .from("qa-attachments")
              .getPublicUrl(filePath);

            const { data, error } = await supabase
              .from("issue_attachments")
              .insert({
                issue_id: issueId,
                file_path: filePath,
                public_url: urlData.publicUrl,
                file_name: file.name,
                uploaded_by: user.full_name,
              })
              .select("*")
              .single();
            if (error) throw error;
            const saved = data as IssueAttachment;
            setStore((prev) => ({
              ...prev,
              issues: prev.issues.map((issue) =>
                issue.id === issueId
                  ? {
                      ...issue,
                      attachments: (issue.attachments ?? []).map((a) =>
                        a.id === tempId ? saved : a
                      ),
                    }
                  : issue
              ),
            }));
            return saved;
          } catch (err) {
            setStore((prev) => ({
              ...prev,
              issues: prev.issues.map((issue) =>
                issue.id === issueId
                  ? {
                      ...issue,
                      attachments: (issue.attachments ?? []).filter(
                        (a) => a.id !== tempId
                      ),
                    }
                  : issue
              ),
            }));
            throw err;
          }
        }
      }

      const attachment: IssueAttachment = {
        id: generateId(),
        issue_id: issueId,
        file_path: `demo/${file.name}`,
        public_url: previewUrl,
        file_name: file.name,
        uploaded_by: user.full_name,
        created_at: now,
      };

      persistDemo((prev) => ({
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === issueId
            ? {
                ...issue,
                attachments: [...(issue.attachments ?? []), attachment],
              }
            : issue
        ),
      }));
      return attachment;
    },
    [mode, persistDemo, user.full_name]
  );

  const removeIssueAttachment = useCallback(
    async (issueId: string, attachmentId: string) => {
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const target = store.issues
            .find((i) => i.id === issueId)
            ?.attachments?.find((a) => a.id === attachmentId);
          const { error } = await supabase
            .from("issue_attachments")
            .delete()
            .eq("id", attachmentId);
          if (error) throw error;
          if (target?.file_path && !target.file_path.startsWith("demo/")) {
            await supabase.storage
              .from("qa-attachments")
              .remove([target.file_path]);
          }
          setStore((prev) => ({
            ...prev,
            issues: prev.issues.map((issue) =>
              issue.id === issueId
                ? {
                    ...issue,
                    attachments: (issue.attachments ?? []).filter(
                      (a) => a.id !== attachmentId
                    ),
                  }
                : issue
            ),
          }));
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === issueId
            ? {
                ...issue,
                attachments: (issue.attachments ?? []).filter(
                  (a) => a.id !== attachmentId
                ),
              }
            : issue
        ),
      }));
    },
    [mode, persistDemo, store.issues]
  );

  const saveAutomationRun = useCallback(
    async (run: AutomationRun): Promise<AutomationRun> => {
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("automation_runs")
            .insert({
              cycle_id: run.cycle_id,
              target_url: run.target_url,
              engine: run.engine,
              status: run.status,
              score: run.score,
              summary: run.summary,
              findings: run.findings,
              screenshots: run.screenshots,
              created_by: user.full_name,
            })
            .select("*")
            .single();
          if (error) throw error;
          const saved = data as AutomationRun;
          setStore((prev) => ({
            ...prev,
            automationRuns: [saved, ...prev.automationRuns],
          }));
          return saved;
        }
      }

      const saved: AutomationRun = {
        ...run,
        id: run.id || generateId(),
        created_by: user.full_name,
      };
      persistDemo((prev) => ({
        ...prev,
        automationRuns: [saved, ...prev.automationRuns],
      }));
      return saved;
    },
    [mode, persistDemo, user.full_name]
  );

  const createIncidentPlatform = useCallback(
    async (input: CreateIncidentPlatformInput): Promise<IncidentPlatform> => {
      const now = new Date().toISOString();
      const nextSort = store.incidentPlatforms.length + 1;

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("incident_platforms")
            .insert({
              name: input.name.trim(),
              service_url: input.service_url?.trim() ?? "",
              sort_order: nextSort,
            })
            .select("*")
            .single();
          if (error) throw error;
          const saved = data as IncidentPlatform;
          setStore((prev) => ({
            ...prev,
            incidentPlatforms: [...prev.incidentPlatforms, saved],
          }));
          recordActivity({
            target_type: "incident",
            target_id: saved.id,
            action: `장애 플랫폼 추가: ${saved.name}`,
            after_value: saved.service_url || "등록됨",
          });
          return saved;
        }
      }

      const trimmedName = input.name.trim();
      if (store.incidentPlatforms.some((p) => p.name === trimmedName)) {
        throw new Error(`이미 등록된 플랫폼(${trimmedName})입니다.`);
      }

      const created: IncidentPlatform = {
        id: generateId(),
        name: trimmedName,
        service_url: input.service_url?.trim() ?? "",
        sort_order: nextSort,
        created_at: now,
      };
      persistDemo((prev) => ({
        ...prev,
        incidentPlatforms: [...prev.incidentPlatforms, created],
      }));
      recordActivity({
        target_type: "incident",
        target_id: created.id,
        action: `장애 플랫폼 추가: ${created.name}`,
        after_value: created.service_url || "등록됨",
      });
      return created;
    },
    [mode, persistDemo, recordActivity, store.incidentPlatforms]
  );

  const updateIncidentPlatform = useCallback(
    async (
      platformId: string,
      patch: Partial<CreateIncidentPlatformInput>
    ) => {
      const existing = store.incidentPlatforms.find((p) => p.id === platformId);
      const nextName =
        patch.name !== undefined ? patch.name.trim() : existing?.name ?? "";
      if (!nextName) {
        throw new Error("플랫폼명을 입력해 주세요.");
      }
      if (
        store.incidentPlatforms.some(
          (p) => p.id !== platformId && p.name === nextName
        )
      ) {
        throw new Error(`이미 등록된 플랫폼(${nextName})입니다.`);
      }

      const cleaned = {
        name: nextName,
        ...(patch.service_url !== undefined
          ? { service_url: patch.service_url.trim() }
          : {}),
      };

      if (mode === "supabase") {
        let prevPlat: IncidentPlatform | undefined;
        setStore((prev) => {
          prevPlat = prev.incidentPlatforms.find((p) => p.id === platformId);
          return {
            ...prev,
            incidentPlatforms: prev.incidentPlatforms.map((p) =>
              p.id === platformId ? { ...p, ...cleaned } : p
            ),
          };
        });
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("incident_platforms")
            .update(cleaned)
            .eq("id", platformId);
          if (error) {
            if (prevPlat) {
              const rollback = prevPlat;
              setStore((prev) => ({
                ...prev,
                incidentPlatforms: prev.incidentPlatforms.map((p) =>
                  p.id === platformId ? rollback : p
                ),
              }));
            }
            throw error;
          }
          recordActivity({
            target_type: "incident",
            target_id: platformId,
            action: `장애 플랫폼 수정: ${cleaned.name}`,
            before_value: existing?.name !== cleaned.name ? existing?.name : null,
            after_value: cleaned.service_url ?? cleaned.name,
          });
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        incidentPlatforms: prev.incidentPlatforms.map((p) =>
          p.id === platformId ? { ...p, ...cleaned } : p
        ),
      }));
      recordActivity({
        target_type: "incident",
        target_id: platformId,
        action: `장애 플랫폼 수정: ${cleaned.name}`,
        before_value: existing?.name !== cleaned.name ? existing?.name : null,
        after_value: cleaned.service_url ?? cleaned.name,
      });
    },
    [mode, persistDemo, recordActivity, store.incidentPlatforms]
  );

  const deleteIncidentPlatform = useCallback(
    async (platformId: string) => {
      const existing = store.incidentPlatforms.find((p) => p.id === platformId);
      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("incident_platforms")
            .delete()
            .eq("id", platformId);
          if (error) throw error;
          setStore((prev) => ({
            ...prev,
            incidentPlatforms: prev.incidentPlatforms.filter(
              (p) => p.id !== platformId
            ),
            incidentLogs: prev.incidentLogs.filter(
              (l) => l.platform_id !== platformId
            ),
          }));
          if (existing) {
            recordActivity({
              target_type: "incident",
              target_id: platformId,
              action: `장애 플랫폼 삭제: ${existing.name}`,
              after_value: "삭제됨",
            });
          }
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        incidentPlatforms: prev.incidentPlatforms.filter(
          (p) => p.id !== platformId
        ),
        incidentLogs: prev.incidentLogs.filter(
          (l) => l.platform_id !== platformId
        ),
      }));
      if (existing) {
        recordActivity({
          target_type: "incident",
          target_id: platformId,
          action: `장애 플랫폼 삭제: ${existing.name}`,
          after_value: "삭제됨",
        });
      }
    },
    [mode, persistDemo, recordActivity, store.incidentPlatforms]
  );

  const createIncidentLog = useCallback(
    async (input: CreateIncidentLogInput): Promise<IncidentLog> => {
      const now = new Date().toISOString();
      const payload = {
        platform_id: input.platform_id,
        occurred_at: input.occurred_at.trim(),
        detected_at: input.detected_at?.trim() ?? "",
        detection_type: input.detection_type,
        detection_channel: input.detection_channel,
        detector_name: input.detector_name?.trim() ?? "",
        target_system: input.target_system?.trim() ?? "",
        symptom: input.symptom.trim(),
        root_cause: input.root_cause?.trim() ?? "",
        resolution_action: input.resolution_action?.trim() ?? "",
        resolver_name: input.resolver_name?.trim() ?? "",
        resolved_at: input.resolved_at?.trim() ?? "",
        status: input.status,
        prevention_action: input.prevention_action?.trim() ?? "",
        prevention_owner: input.prevention_owner?.trim() ?? "",
        prevention_due_date: input.prevention_due_date?.trim() ?? "",
        prevention_status: input.prevention_status,
        notes: input.notes?.trim() ?? "",
        created_by: user.full_name,
      };

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { data, error } = await supabase
            .from("incident_logs")
            .insert(payload)
            .select("*")
            .single();
          if (error) throw error;
          const saved = data as IncidentLog;
          setStore((prev) => ({
            ...prev,
            incidentLogs: [saved, ...prev.incidentLogs],
          }));
          const plat = store.incidentPlatforms.find(
            (p) => p.id === saved.platform_id
          );
          recordActivity({
            target_type: "incident",
            target_id: saved.id,
            action: `장애 등록 (${plat?.name ?? "플랫폼"}: ${saved.symptom.slice(0, 36)})`,
            after_value: INCIDENT_STATUS_META[saved.status].label,
          });
          sendWebhookNotification({
            event: "incident_created",
            title: `${plat?.name ?? "플랫폼"} · ${saved.target_system || "시스템"}`,
            summary: saved.symptom,
            actor: user.full_name,
            url: plat?.service_url,
          });
          return saved;
        }
      }

      const created: IncidentLog = {
        id: generateId(),
        ...payload,
        created_at: now,
        updated_at: now,
      };
      persistDemo((prev) => ({
        ...prev,
        incidentLogs: [created, ...prev.incidentLogs],
      }));
      const plat = store.incidentPlatforms.find(
        (p) => p.id === created.platform_id
      );
      recordActivity({
        target_type: "incident",
        target_id: created.id,
        action: `장애 등록 (${plat?.name ?? "플랫폼"}: ${created.symptom.slice(0, 36)})`,
        after_value: INCIDENT_STATUS_META[created.status].label,
      });
      sendWebhookNotification({
        event: "incident_created",
        title: `${plat?.name ?? "플랫폼"} · ${created.target_system || "시스템"}`,
        summary: created.symptom,
        actor: user.full_name,
        url: plat?.service_url,
      });
      return created;
    },
    [mode, persistDemo, recordActivity, store.incidentPlatforms, user.full_name]
  );

  const updateIncidentLog = useCallback(
    async (logId: string, patch: Partial<CreateIncidentLogInput>) => {
      const now = new Date().toISOString();
      const existing = store.incidentLogs.find((l) => l.id === logId);

      const logIncidentChange = () => {
        if (!existing) return;
        const plat = store.incidentPlatforms.find(
          (p) => p.id === existing.platform_id
        );
        if (patch.status && patch.status !== existing.status) {
          recordActivity({
            target_type: "incident",
            target_id: logId,
            action: `장애 상태 변경 (${plat?.name ?? "플랫폼"})`,
            before_value: INCIDENT_STATUS_META[existing.status].label,
            after_value: INCIDENT_STATUS_META[patch.status].label,
          });
          if (patch.status === "resolved") {
            sendWebhookNotification({
              event: "incident_resolved",
              title: `${plat?.name ?? "플랫폼"} · ${existing.target_system || "시스템"}`,
              summary: patch.resolution_action || existing.resolution_action || existing.symptom,
              actor: user.full_name,
              url: plat?.service_url,
            });
          }
        } else {
          recordActivity({
            target_type: "incident",
            target_id: logId,
            action: `장애일지 수정 (${plat?.name ?? "플랫폼"} · ${(
              patch.target_system ?? existing.target_system
            ).slice(0, 24) || "시스템"})`,
            after_value:
              (patch.resolution_action ?? patch.symptom ?? "내용 수정").slice(
                0,
                40
              ),
          });
        }
      };

      if (mode === "supabase") {
        let prevLog: IncidentLog | undefined;
        setStore((prev) => {
          prevLog = prev.incidentLogs.find((l) => l.id === logId);
          return {
            ...prev,
            incidentLogs: prev.incidentLogs.map((l) =>
              l.id === logId ? { ...l, ...patch, updated_at: now } : l
            ),
          };
        });
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("incident_logs")
            .update(patch)
            .eq("id", logId);
          if (error) {
            if (prevLog) {
              const rollback = prevLog;
              setStore((prev) => ({
                ...prev,
                incidentLogs: prev.incidentLogs.map((l) =>
                  l.id === logId ? rollback : l
                ),
              }));
            }
            throw error;
          }
          logIncidentChange();
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        incidentLogs: prev.incidentLogs.map((l) =>
          l.id === logId ? { ...l, ...patch, updated_at: now } : l
        ),
      }));
      logIncidentChange();
    },
    [
      mode,
      persistDemo,
      recordActivity,
      store.incidentLogs,
      store.incidentPlatforms,
      user.full_name,
    ]
  );

  const deleteIncidentLog = useCallback(
    async (logId: string) => {
      const existing = store.incidentLogs.find((l) => l.id === logId);
      const plat = existing
        ? store.incidentPlatforms.find((p) => p.id === existing.platform_id)
        : undefined;

      if (mode === "supabase") {
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("incident_logs")
            .delete()
            .eq("id", logId);
          if (error) throw error;
          setStore((prev) => ({
            ...prev,
            incidentLogs: prev.incidentLogs.filter((l) => l.id !== logId),
          }));
          if (existing) {
            recordActivity({
              target_type: "incident",
              target_id: logId,
              action: `장애일지 삭제 (${plat?.name ?? "플랫폼"})`,
              after_value: "삭제됨",
            });
          }
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        incidentLogs: prev.incidentLogs.filter((l) => l.id !== logId),
      }));
      if (existing) {
        recordActivity({
          target_type: "incident",
          target_id: logId,
          action: `장애일지 삭제 (${plat?.name ?? "플랫폼"})`,
          after_value: "삭제됨",
        });
      }
    },
    [mode, persistDemo, recordActivity, store.incidentLogs, store.incidentPlatforms]
  );

  const value = useMemo<QaContextValue>(
    () => ({
      mode,
      loading,
      user,
      currentTeam,
      isDevAdmin,
      needsTeamSelection,
      setDemoPersona,
      updateMyTeam,
      signOut,
      resetDemoData,
      members,
      teams: store.teams,
      projects: store.projects,
      cycles: store.cycles,
      templates: store.templates,
      checklistItems: store.checklistItems,
      issues: store.issues,
      automationRuns: store.automationRuns,
      incidentPlatforms: store.incidentPlatforms,
      incidentLogs: store.incidentLogs,
      activityLogs: store.activityLogs,
      createTeam,
      createProject,
      updateProject,
      deleteProject,
      createCycle,
      updateCycle,
      deleteCycle,
      createTemplate,
      updateTemplate,
      deleteTemplate,
      addChecklistItems,
      updateChecklistItem,
      addChecklistEvidenceImage,
      removeChecklistEvidenceImage,
      deleteChecklistItem,
      applyAutomationFindingsToCycle,
      createIssue,
      updateIssue,
      deleteIssue,
      addIssueComment,
      addIssueAttachment,
      removeIssueAttachment,
      saveAutomationRun,
      createIncidentPlatform,
      updateIncidentPlatform,
      deleteIncidentPlatform,
      createIncidentLog,
      updateIncidentLog,
      deleteIncidentLog,
    }),
    [
      mode,
      loading,
      user,
      currentTeam,
      isDevAdmin,
      needsTeamSelection,
      setDemoPersona,
      updateMyTeam,
      signOut,
      resetDemoData,
      members,
      store,
      createTeam,
      createProject,
      updateProject,
      deleteProject,
      createCycle,
      updateCycle,
      deleteCycle,
      createTemplate,
      updateTemplate,
      deleteTemplate,
      addChecklistItems,
      updateChecklistItem,
      addChecklistEvidenceImage,
      removeChecklistEvidenceImage,
      deleteChecklistItem,
      applyAutomationFindingsToCycle,
      createIssue,
      updateIssue,
      deleteIssue,
      addIssueComment,
      addIssueAttachment,
      removeIssueAttachment,
      saveAutomationRun,
      createIncidentPlatform,
      updateIncidentPlatform,
      deleteIncidentPlatform,
      createIncidentLog,
      updateIncidentLog,
      deleteIncidentLog,
    ]
  );

  return <QaContext.Provider value={value}>{children}</QaContext.Provider>;
}

export function useQa() {
  const ctx = useContext(QaContext);
  if (!ctx) {
    throw new Error("useQa must be used inside QaProvider");
  }
  return ctx;
}
