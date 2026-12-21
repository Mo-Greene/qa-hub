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
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createInitialDemoSnapshot } from "@/lib/data/seedData";
import { generateId } from "@/lib/utils/format";
import { compressScreenshotFile } from "@/lib/utils/image";
import type {
  AutomationFinding,
  AutomationRun,
  ChecklistStatus,
  ChecklistTemplate,
  Issue,
  IssueAttachment,
  IssueComment,
  IssueSeverity,
  IssueStatus,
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

interface QaContextValue {
  mode: "supabase" | "demo";
  loading: boolean;
  user: UserProfile;
  currentTeam: Team | null;
  isDevAdmin: boolean;
  setDemoPersona: (persona: UserProfile) => void;
  signOut: () => Promise<void>;
  resetDemoData: () => void;

  teams: Team[];
  projects: Project[];
  cycles: QaCycle[];
  templates: ChecklistTemplate[];
  checklistItems: QaChecklistItem[];
  issues: Issue[];
  automationRuns: AutomationRun[];

  createTeam: (input: CreateTeamInput) => Promise<Team>;
  createProject: (input: CreateProjectInput) => Promise<Project>;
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

  createTemplate: (input: CreateTemplateInput) => Promise<ChecklistTemplate>;
  deleteTemplate: (templateId: string) => Promise<void>;

  addChecklistItems: (items: CreateChecklistItemInput[]) => Promise<QaChecklistItem[]>;
  updateChecklistItem: (
    itemId: string,
    patch: Partial<
      Pick<
        QaChecklistItem,
        "status" | "assignee_name" | "evidence_note" | "auto_result" | "priority" | "title"
      >
    >
  ) => Promise<void>;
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
  addIssueAttachment: (issueId: string, file: File) => Promise<IssueAttachment>;
  removeIssueAttachment: (issueId: string, attachmentId: string) => Promise<void>;

  saveAutomationRun: (run: AutomationRun) => Promise<AutomationRun>;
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
      return initial;
    }
    return JSON.parse(raw) as QaStoreSnapshot;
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
  const [store, setStore] = useState<QaStoreSnapshot>(() =>
    createInitialDemoSnapshot()
  );

  const currentTeam = useMemo(
    () => store.teams.find((t) => t.code === user.team_code) ?? store.teams[0] ?? null,
    [store.teams, user.team_code]
  );

  const isDevAdmin = currentTeam?.code === "DEV";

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

        setMode("supabase");
        setUser(
          (profileRes.data as UserProfile | null) ?? {
            id: authUser.id,
            email: authUser.email ?? "",
            full_name:
              (authUser.user_metadata?.full_name as string | undefined) ||
              authUser.email?.split("@")[0] ||
              "사내 사용자",
            avatar_url:
              (authUser.user_metadata?.avatar_url as string | undefined) ?? null,
            team_code: "DEV",
            role: "member",
          }
        );

        setStore({
          teams: (teamsRes.data ?? []) as Team[],
          projects: (projectsRes.data ?? []) as Project[],
          cycles: (cyclesRes.data ?? []) as QaCycle[],
          templates: (templatesRes.data ?? []) as ChecklistTemplate[],
          checklistItems: (itemsRes.data ?? []) as QaChecklistItem[],
          issues: mergedIssues,
          automationRuns: (runsRes.data ?? []) as AutomationRun[],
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

      persistDemo((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
      }));
      return newProject;
    },
    [mode, persistDemo, user.id]
  );

  const createCycle = useCallback(
    async (input: CreateCycleInput): Promise<QaCycle> => {
      const now = new Date().toISOString();
      const qaKey = `QA-${100 + store.cycles.length + 1}`;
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
      return newCycle;
    },
    [currentTeam?.id, mode, persistDemo, store.cycles.length, store.templates, user.id]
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
      const finalPatch: Partial<QaCycle> = { ...patch };
      if (patch.status === "completed" && !patch.completed_at) {
        finalPatch.completed_at = new Date().toISOString();
      }

      if (mode === "supabase") {
        // 낙관적 UI: 0ms 즉각 화면 반영 후 백그라운드 DB 저장
        setStore((prev) => ({
          ...prev,
          cycles: prev.cycles.map((c) =>
            c.id === cycleId ? { ...c, ...finalPatch } : c
          ),
        }));
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("qa_cycles")
            .update(finalPatch)
            .eq("id", cycleId);
          if (error) throw error;
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        cycles: prev.cycles.map((c) =>
          c.id === cycleId ? { ...c, ...finalPatch } : c
        ),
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
          return saved;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        templates: [...prev.templates, newTpl],
      }));
      return newTpl;
    },
    [mode, persistDemo, store.templates]
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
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
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        templates: prev.templates.filter((t) => t.id !== templateId),
      }));
    },
    [mode, persistDemo]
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
          "status" | "assignee_name" | "evidence_note" | "auto_result" | "priority" | "title"
        >
      >
    ) => {
      const now = new Date().toISOString();
      if (mode === "supabase") {
        // 낙관적 UI: 체크리스트 상태 변경 시 0ms 즉시 반응
        setStore((prev) => ({
          ...prev,
          checklistItems: prev.checklistItems.map((item) =>
            item.id === itemId ? { ...item, ...patch, updated_at: now } : item
          ),
        }));
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("qa_checklist_items")
            .update(patch)
            .eq("id", itemId);
          if (error) throw error;
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        checklistItems: prev.checklistItems.map((item) =>
          item.id === itemId ? { ...item, ...patch, updated_at: now } : item
        ),
      }));
    },
    [mode, persistDemo]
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
      return created;
    },
    [mode, persistDemo, store.issues.length, store.projects, user.full_name]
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

      if (mode === "supabase") {
        // 낙관적 UI: 이슈 상태/심각도/내용 변경 시 0ms 즉시 반응
        setStore((prev) => ({
          ...prev,
          issues: prev.issues.map((issue) =>
            issue.id === issueId
              ? { ...issue, ...patch, updated_at: now }
              : issue
          ),
        }));
        const supabase = createClient();
        if (supabase) {
          const { error } = await supabase
            .from("issues")
            .update(patch)
            .eq("id", issueId);
          if (error) throw error;
          return;
        }
      }

      persistDemo((prev) => ({
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === issueId ? { ...issue, ...patch, updated_at: now } : issue
        ),
      }));
    },
    [mode, persistDemo]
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
          setStore((prev) => ({
            ...prev,
            issues: prev.issues.map((issue) =>
              issue.id === issueId
                ? { ...issue, comments: [...(issue.comments ?? []), saved] }
                : issue
            ),
          }));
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

      persistDemo((prev) => ({
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === issueId
            ? { ...issue, comments: [...(issue.comments ?? []), comment] }
            : issue
        ),
      }));
      return comment;
    },
    [mode, persistDemo, store.teams, user.full_name, user.team_code]
  );

  const addIssueAttachment = useCallback(
    async (issueId: string, rawFile: File): Promise<IssueAttachment> => {
      const now = new Date().toISOString();
      const compressed = await compressScreenshotFile(rawFile);
      const file = compressed.file;

      if (mode === "supabase") {
        // 낙관적 미리보기 즉시 표시 (업로드 중에도 화면에 바로 보임)
        const tempId = `temp-${generateId()}`;
        const optimisticAttachment: IssueAttachment = {
          id: tempId,
          issue_id: issueId,
          file_path: `uploading/${file.name}`,
          public_url: compressed.previewUrl,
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
        }
      }

      const attachment: IssueAttachment = {
        id: generateId(),
        issue_id: issueId,
        file_path: `demo/${file.name}`,
        public_url: compressed.previewUrl,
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
          const { error } = await supabase
            .from("issue_attachments")
            .delete()
            .eq("id", attachmentId);
          if (error) throw error;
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
    [mode, persistDemo]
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

  const value = useMemo<QaContextValue>(
    () => ({
      mode,
      loading,
      user,
      currentTeam,
      isDevAdmin,
      setDemoPersona,
      signOut,
      resetDemoData,
      teams: store.teams,
      projects: store.projects,
      cycles: store.cycles,
      templates: store.templates,
      checklistItems: store.checklistItems,
      issues: store.issues,
      automationRuns: store.automationRuns,
      createTeam,
      createProject,
      createCycle,
      updateCycle,
      createTemplate,
      deleteTemplate,
      addChecklistItems,
      updateChecklistItem,
      deleteChecklistItem,
      applyAutomationFindingsToCycle,
      createIssue,
      updateIssue,
      deleteIssue,
      addIssueComment,
      addIssueAttachment,
      removeIssueAttachment,
      saveAutomationRun,
    }),
    [
      mode,
      loading,
      user,
      currentTeam,
      isDevAdmin,
      setDemoPersona,
      signOut,
      resetDemoData,
      store,
      createTeam,
      createProject,
      createCycle,
      updateCycle,
      createTemplate,
      deleteTemplate,
      addChecklistItems,
      updateChecklistItem,
      deleteChecklistItem,
      applyAutomationFindingsToCycle,
      createIssue,
      updateIssue,
      deleteIssue,
      addIssueComment,
      addIssueAttachment,
      removeIssueAttachment,
      saveAutomationRun,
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
