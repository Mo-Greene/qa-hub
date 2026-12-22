import type {
  ChecklistStatus,
  CycleStatus,
  IncidentDetectionType,
  IncidentStatus,
  IssueSeverity,
  IssueStatus,
  PreventionStatus,
  PriorityLevel,
  QaChecklistItem,
  QaIssueScope,
  TeamSignoffStatus,
} from "@/types/qa";

export const CHECKLIST_STATUS_META: Record<
  ChecklistStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  todo: {
    label: "대기",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-400",
  },
  in_progress: {
    label: "진행중",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    dotClass: "bg-blue-500",
  },
  pass: {
    label: "통과",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-500",
  },
  fail: {
    label: "실패",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotClass: "bg-rose-500",
  },
  blocked: {
    label: "보류",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    dotClass: "bg-amber-500",
  },
  na: {
    label: "해당없음",
    badgeClass: "bg-zinc-100 text-zinc-500 border-zinc-200",
    dotClass: "bg-zinc-400",
  },
};

export const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; badgeClass: string }
> = {
  critical: {
    label: "최우선",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  },
  high: {
    label: "높음",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
  },
  medium: {
    label: "보통",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
  },
  low: {
    label: "낮음",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export const ISSUE_SEVERITY_META: Record<
  IssueSeverity,
  { label: string; badgeClass: string }
> = {
  blocker: {
    label: "Blocker",
    badgeClass: "bg-red-600 text-white border-red-700",
  },
  critical: {
    label: "Critical",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300",
  },
  major: {
    label: "Major",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
  },
  minor: {
    label: "Minor",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
};

export const ISSUE_STATUS_META: Record<
  IssueStatus,
  { label: string; columnClass: string; badgeClass: string }
> = {
  open: {
    label: "접수됨 (Open)",
    columnClass: "border-t-rose-500",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  in_progress: {
    label: "수정중 (In Progress)",
    columnClass: "border-t-blue-500",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  in_review: {
    label: "재검증 대기 (In Review)",
    columnClass: "border-t-violet-500",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  resolved: {
    label: "해결됨 (Resolved)",
    columnClass: "border-t-emerald-500",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  closed: {
    label: "종료 (Closed)",
    columnClass: "border-t-slate-400",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export const CYCLE_STATUS_META: Record<
  CycleStatus,
  { label: string; badgeClass: string }
> = {
  planned: {
    label: "예정",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  in_progress: {
    label: "QA 진행중",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  completed: {
    label: "QA 완료",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  archived: {
    label: "보관됨",
    badgeClass: "bg-zinc-100 text-zinc-500 border-zinc-200",
  },
};

export const QA_SCOPE_META: Record<
  QaIssueScope,
  { label: string; badgeClass: string }
> = {
  release: {
    label: "배포 단위 QA",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  project: {
    label: "프로젝트 단위 QA",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
};

export const TEAM_SIGNOFF_META: Record<
  TeamSignoffStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "대기",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  in_progress: {
    label: "QA 진행중",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  approved: {
    label: "검수 완료",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  rejected: {
    label: "이슈/반려",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export function calculateChecklistStats(items: QaChecklistItem[]) {
  const total = items.length;
  const pass = items.filter((i) => i.status === "pass").length;
  const fail = items.filter((i) => i.status === "fail").length;
  const blocked = items.filter((i) => i.status === "blocked").length;
  const inProgress = items.filter((i) => i.status === "in_progress").length;
  const na = items.filter((i) => i.status === "na").length;
  const todo = items.filter((i) => i.status === "todo").length;

  const effectiveTotal = Math.max(total - na, 0);
  const completedCount = pass + fail + blocked;
  const passRate =
    effectiveTotal > 0 ? Math.round((pass / effectiveTotal) * 100) : 0;
  const progressRate =
    effectiveTotal > 0 ? Math.round((completedCount / effectiveTotal) * 100) : 0;

  return {
    total,
    effectiveTotal,
    pass,
    fail,
    blocked,
    inProgress,
    na,
    todo,
    passRate,
    progressRate,
  };
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function toSafeHttpUrl(raw?: string | null): string {
  if (!raw) return "#";
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "#";
  } catch {
    return "#";
  }
}

export const INCIDENT_STATUS_META: Record<
  IncidentStatus,
  { label: string; badgeClass: string }
> = {
  received: {
    label: "접수",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  in_progress: {
    label: "처리중",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  resolved: {
    label: "완료",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  monitoring: {
    label: "모니터링",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
};

export const INCIDENT_DETECTION_META: Record<
  IncidentDetectionType,
  { label: string; badgeClass: string }
> = {
  external: {
    label: "외부(기관)",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  internal: {
    label: "내부",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  "": {
    label: "미지정",
    badgeClass: "bg-slate-100 text-slate-500 border-slate-200",
  },
};

export const PREVENTION_STATUS_META: Record<
  PreventionStatus,
  { label: string; badgeClass: string }
> = {
  not_started: {
    label: "미착수",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  in_progress: {
    label: "진행중",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  completed: {
    label: "완료",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export function calculateDowntimeMinutes(
  occurredAt?: string | null,
  resolvedAt?: string | null
): number | null {
  if (!occurredAt?.trim() || !resolvedAt?.trim()) return null;
  const start = new Date(occurredAt.trim().replace(" ", "T"));
  const end = new Date(resolvedAt.trim().replace(" ", "T"));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diff = Math.round((end.getTime() - start.getTime()) / 60000);
  return diff >= 0 ? diff : null;
}
