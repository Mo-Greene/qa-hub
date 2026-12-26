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
    badgeClass: "bg-zinc-50 text-zinc-600 border-zinc-200",
    dotClass: "bg-zinc-400",
  },
  in_progress: {
    label: "진행중",
    badgeClass: "bg-zinc-100 text-zinc-900 border-zinc-300",
    dotClass: "bg-zinc-700",
  },
  pass: {
    label: "통과",
    badgeClass: "bg-emerald-50/70 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  fail: {
    label: "실패",
    badgeClass: "bg-red-50/80 text-red-700 border-red-200",
    dotClass: "bg-red-600",
  },
  blocked: {
    label: "보류",
    badgeClass: "bg-amber-50/70 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  na: {
    label: "해당없음",
    badgeClass: "bg-zinc-50 text-zinc-400 border-zinc-200",
    dotClass: "bg-zinc-300",
  },
};

export const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; badgeClass: string }
> = {
  critical: {
    label: "최우선",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
  high: {
    label: "높음",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  medium: {
    label: "보통",
    badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  low: {
    label: "낮음",
    badgeClass: "bg-zinc-50 text-zinc-500 border-zinc-200",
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
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
  major: {
    label: "Major",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  minor: {
    label: "Minor",
    badgeClass: "bg-zinc-100 text-zinc-600 border-zinc-200",
  },
};

export const ISSUE_STATUS_META: Record<
  IssueStatus,
  { label: string; columnClass: string; badgeClass: string }
> = {
  open: {
    label: "접수됨 (Open)",
    columnClass: "border-t-red-500",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
  in_progress: {
    label: "수정중 (In Progress)",
    columnClass: "border-t-zinc-800",
    badgeClass: "bg-zinc-100 text-zinc-900 border-zinc-300",
  },
  in_review: {
    label: "재검증 대기 (In Review)",
    columnClass: "border-t-amber-500",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  resolved: {
    label: "해결됨 (Resolved)",
    columnClass: "border-t-emerald-600",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  closed: {
    label: "종료 (Closed)",
    columnClass: "border-t-zinc-300",
    badgeClass: "bg-zinc-50 text-zinc-500 border-zinc-200",
  },
};

export const CYCLE_STATUS_META: Record<
  CycleStatus,
  { label: string; badgeClass: string }
> = {
  planned: {
    label: "예정",
    badgeClass: "bg-zinc-50 text-zinc-600 border-zinc-200",
  },
  in_progress: {
    label: "진행중",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  completed: {
    label: "완료",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  archived: {
    label: "보관됨",
    badgeClass: "bg-zinc-50 text-zinc-400 border-zinc-200",
  },
};

export const QA_SCOPE_META: Record<
  QaIssueScope,
  { label: string; badgeClass: string }
> = {
  release: {
    label: "배포 QA",
    badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  project: {
    label: "프로젝트 QA",
    badgeClass: "bg-white text-zinc-700 border-zinc-300",
  },
};

export const TEAM_SIGNOFF_META: Record<
  TeamSignoffStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "대기",
    badgeClass: "bg-zinc-50 text-zinc-600 border-zinc-200",
  },
  in_progress: {
    label: "진행중",
    badgeClass: "bg-zinc-100 text-zinc-900 border-zinc-300",
  },
  approved: {
    label: "검수 완료",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  rejected: {
    label: "이슈/반려",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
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
    badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  "": {
    label: "미지정",
    badgeClass: "bg-zinc-50 text-zinc-500 border-zinc-200",
  },
};

export const PREVENTION_STATUS_META: Record<
  PreventionStatus,
  { label: string; badgeClass: string }
> = {
  not_started: {
    label: "미착수",
    badgeClass: "bg-zinc-100 text-zinc-600 border-zinc-200",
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
