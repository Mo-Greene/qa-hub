"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  History,
  RotateCcw,
  Search,
  User,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { formatDateTime } from "@/lib/utils/format";
import type { ActivityLog, ActivityTargetType } from "@/types/qa";

const TARGET_TYPE_META: Record<
  ActivityTargetType,
  { label: string; badgeClass: string }
> = {
  cycle: {
    label: "QA 이슈",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
  },
  checklist: {
    label: "체크리스트",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
  issue: {
    label: "결함",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-700",
  },
  signoff: {
    label: "팀 검수",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  incident: {
    label: "장애일지",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
};

type PeriodFilter = "all" | "today" | "7d" | "30d";

function getValueBadgeClass(value: string): string {
  const normalized = value.trim();
  if (
    normalized.includes("실패") ||
    normalized.includes("반려") ||
    normalized.includes("삭제")
  ) {
    return "bg-rose-50 text-rose-700 border border-rose-200";
  }
  if (
    normalized.includes("통과") ||
    normalized.includes("완료") ||
    normalized.includes("해결")
  ) {
    return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  }
  return "bg-blue-50 text-blue-700 border border-blue-200";
}

export default function ActivityLogsPage() {
  const { activityLogs, cycles, projects } = useQa();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<ActivityTargetType | "all">("all");
  const [actorFilter, setActorFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("all");
  const [visibleCount, setVisibleCount] = useState(50);

  const cycleMap = useMemo(
    () => new Map(cycles.map((c) => [c.id, c])),
    [cycles]
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const actors = useMemo(() => {
    const set = new Set<string>();
    for (const log of activityLogs) {
      if (log.actor_name?.trim()) set.add(log.actor_name.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ko"));
  }, [activityLogs]);

  const stats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();

    let todayCount = 0;
    let issueIncidentCount = 0;
    for (const log of activityLogs) {
      const ts = new Date(log.created_at).getTime();
      if (!Number.isNaN(ts) && ts >= startOfToday) todayCount += 1;
      if (log.target_type === "issue" || log.target_type === "incident") {
        issueIncidentCount += 1;
      }
    }
    return {
      total: activityLogs.length,
      actorCount: actors.length,
      todayCount,
      issueIncidentCount,
    };
  }, [activityLogs, actors.length]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const cutoff =
      periodFilter === "today"
        ? startOfToday
        : periodFilter === "7d"
        ? now.getTime() - 7 * 24 * 60 * 60 * 1000
        : periodFilter === "30d"
        ? now.getTime() - 30 * 24 * 60 * 60 * 1000
        : 0;

    return activityLogs.filter((log) => {
      if (typeFilter !== "all" && log.target_type !== typeFilter) return false;
      if (actorFilter !== "all" && log.actor_name !== actorFilter) return false;
      if (cutoff > 0) {
        const ts = new Date(log.created_at).getTime();
        if (Number.isNaN(ts) || ts < cutoff) return false;
      }
      if (q) {
        const cycle = log.cycle_id ? cycleMap.get(log.cycle_id) : undefined;
        const haystack = [
          log.actor_name,
          log.action,
          log.before_value ?? "",
          log.after_value ?? "",
          cycle?.qa_key ?? "",
          cycle?.title ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activityLogs, actorFilter, cycleMap, periodFilter, search, typeFilter]);

  const displayedLogs = filteredLogs.slice(0, visibleCount);
  const hasActiveFilter =
    search.trim() !== "" ||
    typeFilter !== "all" ||
    actorFilter !== "all" ||
    periodFilter !== "all";

  const resolveLink = (log: ActivityLog): { href: string; label: string } | null => {
    if (log.target_type === "incident") {
      return { href: "/incidents", label: "장애일지" };
    }
    if (log.cycle_id) {
      const cycle = cycleMap.get(log.cycle_id);
      if (cycle) {
        const project = projectMap.get(cycle.project_id);
        const tabQuery = log.target_type === "issue" ? "?tab=issues" : "";
        return {
          href: `/projects/${cycle.project_id}/cycles/${cycle.id}${tabQuery}`,
          label: cycle.qa_key || project?.key || "QA 보기",
        };
      }
    }
    if (log.action.startsWith("템플릿")) {
      return { href: "/templates", label: "템플릿" };
    }
    return null;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* 상단 헤더 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-zinc-950">
            <History className="h-5 w-5 text-blue-700" />
            작업 로그
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            누가 어떤 항목을 기록·수정했는지 전체 작업 이력을 확인합니다.
          </p>
        </div>

        <span className="text-xs font-medium text-zinc-500 tabular-nums">
          조회 {filteredLogs.length}건 / 전체 {activityLogs.length}건
        </span>
      </div>

      {/* 일체형 4분할 요약 스트립 */}
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-zinc-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-zinc-200">
        <div className="border-r border-b border-zinc-200 p-4 lg:border-r-0 lg:border-b-0">
          <div className="text-xs font-medium text-zinc-500">전체 작업 로그</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="border-b border-zinc-200 p-4 lg:border-b-0">
          <div className="text-xs font-medium text-zinc-500">기록 참여 인원</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">
            {stats.actorCount}명
          </div>
        </div>
        <div className="border-r border-zinc-200 p-4 lg:border-r-0">
          <div className="text-xs font-medium text-zinc-500">오늘 작업</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-blue-700 tabular-nums">
            {stats.todayCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-zinc-500">결함 · 장애 이력</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-950 tabular-nums">
            {stats.issueIncidentCount}
          </div>
        </div>
      </div>

      {/* 필터 바 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-zinc-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(50);
              }}
              placeholder="작업자, 작업 내용, 변경값 검색..."
              className="w-64 rounded-md border border-zinc-200 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-blue-600"
            />
          </div>

          <select
            aria-label="작업 영역 필터"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as ActivityTargetType | "all");
              setVisibleCount(50);
            }}
            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none focus:border-blue-600"
          >
            <option value="all">모든 영역</option>
            <option value="cycle">QA 이슈</option>
            <option value="checklist">체크리스트 · 템플릿</option>
            <option value="issue">결함</option>
            <option value="signoff">팀 검수</option>
            <option value="incident">장애일지</option>
          </select>

          <select
            aria-label="작업자 필터"
            value={actorFilter}
            onChange={(e) => {
              setActorFilter(e.target.value);
              setVisibleCount(50);
            }}
            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none focus:border-blue-600"
          >
            <option value="all">모든 작업자</option>
            {actors.map((actor) => (
              <option key={actor} value={actor}>
                {actor}
              </option>
            ))}
          </select>

          <select
            aria-label="기간 필터"
            value={periodFilter}
            onChange={(e) => {
              setPeriodFilter(e.target.value as PeriodFilter);
              setVisibleCount(50);
            }}
            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700 outline-none focus:border-blue-600"
          >
            <option value="all">전체 기간</option>
            <option value="today">오늘</option>
            <option value="7d">최근 7일</option>
            <option value="30d">최근 30일</option>
          </select>
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setTypeFilter("all");
              setActorFilter("all");
              setPeriodFilter("all");
              setVisibleCount(50);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
          >
            <RotateCcw className="h-3 w-3" />
            필터 초기화
          </button>
        )}
      </div>

      {/* 로그 목록 테이블 */}
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
        {displayedLogs.length === 0 ? (
          <div className="p-12 text-center">
            <History className="mx-auto h-7 w-7 text-zinc-300" />
            <p className="mt-2.5 text-xs font-medium text-zinc-600">
              {activityLogs.length === 0
                ? "아직 기록된 작업 로그가 없습니다."
                : "조건에 일치하는 작업 로그가 없습니다."}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              QA 이슈, 체크리스트, 결함, 팀 템플릿, 장애일지를 기록하거나 수정하면 자동으로 누적됩니다.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold text-zinc-500">
                  <tr>
                    <th className="w-40 px-4 py-2.5">일시</th>
                    <th className="w-44 px-3 py-2.5">작업자</th>
                    <th className="w-24 px-3 py-2.5">영역</th>
                    <th className="px-3 py-2.5">작업 내용</th>
                    <th className="w-60 px-3 py-2.5">변경 내역</th>
                    <th className="w-24 px-3 py-2.5 text-right">이동</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {displayedLogs.map((log) => {
                    const meta = TARGET_TYPE_META[log.target_type];
                    const link = resolveLink(log);
                    return (
                      <tr key={log.id} className="hover:bg-zinc-50/70">
                        <td className="whitespace-nowrap px-4 py-3 text-[11px] text-zinc-500 tabular-nums">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                              {log.actor_name?.slice(0, 1) || (
                                <User className="h-3 w-3" />
                              )}
                            </span>
                            <span className="truncate">
                              {log.actor_name || "알 수 없음"}
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-medium text-zinc-900">
                          {log.action}
                        </td>
                        <td className="px-3 py-3">
                          {log.before_value || log.after_value ? (
                            <div className="flex flex-wrap items-center gap-1 text-[11px]">
                              {log.before_value && (
                                <span className="max-w-[110px] truncate rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-600">
                                  {log.before_value}
                                </span>
                              )}
                              {log.before_value && log.after_value && (
                                <span className="text-zinc-400">→</span>
                              )}
                              {log.after_value && (
                                <span
                                  className={`max-w-[140px] truncate rounded px-1.5 py-0.5 font-semibold ${getValueBadgeClass(
                                    log.after_value
                                  )}`}
                                  title={log.after_value}
                                >
                                  {log.after_value}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-zinc-300">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {link ? (
                            <Link
                              href={link.href}
                              className="inline-flex items-center gap-0.5 whitespace-nowrap rounded border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:border-blue-300 hover:text-blue-700"
                            >
                              {link.label}
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          ) : (
                            <span className="text-zinc-300">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredLogs.length > visibleCount && (
              <div className="border-t border-zinc-100 bg-zinc-50/50 p-3 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 50)}
                  className="rounded-md border border-zinc-200 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  이전 로그 더 보기 ({filteredLogs.length - visibleCount}건 남음)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
