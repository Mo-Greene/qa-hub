"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Bug,
  CheckCircle2,
  Clock,
  FolderKanban,
  Kanban,
  List,
  ShieldAlert,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { useViewMode } from "@/lib/utils/useViewMode";
import {
  CHECKLIST_STATUS_META,
  CYCLE_STATUS_META,
  ISSUE_SEVERITY_META,
  ISSUE_STATUS_META,
  calculateChecklistStats,
  formatDateTime,
  formatShortDate,
} from "@/lib/utils/format";
import type { ChecklistStatus, IssueStatus } from "@/types/qa";

type DashboardTab = "cycles" | "checklists" | "issues" | "automation";
const OPEN_ISSUE_KANBAN_COLS: IssueStatus[] = ["open", "in_progress", "in_review"];

export default function DashboardPage() {
  const {
    currentTeam,
    isDevAdmin,
    projects,
    cycles,
    checklistItems,
    issues,
    teams,
    automationRuns,
  } = useQa();

  // 개발팀(DEV)은 모든 팀 전체 조회, 그 외 팀은 내 팀 등록 QA 및 내 팀 체크리스트/결함만 표시
  const teamCycles =
    isDevAdmin || !currentTeam
      ? cycles
      : cycles.filter((c) => c.owner_team_id === currentTeam.id);
  const teamCycleIds = new Set(teamCycles.map((c) => c.id));

  const teamChecklistItems =
    isDevAdmin || !currentTeam
      ? checklistItems
      : checklistItems.filter(
          (i) => i.team_id === currentTeam.id && teamCycleIds.has(i.cycle_id)
        );

  const teamIssues =
    isDevAdmin || !currentTeam
      ? issues
      : issues.filter(
          (i) =>
            i.team_id === currentTeam.id ||
            (i.cycle_id ? teamCycleIds.has(i.cycle_id) : false)
        );

  const teamAutomationRuns = isDevAdmin
    ? automationRuns
    : automationRuns.filter((r) => teamCycleIds.has(r.cycle_id));

  const activeCycles = teamCycles.filter(
    (c) => c.status === "in_progress" || c.status === "planned"
  );
  const completedCycles = teamCycles.filter((c) => c.status === "completed");

  const openIssues = teamIssues.filter(
    (i) => i.status !== "resolved" && i.status !== "closed"
  );
  const criticalOpenIssues = openIssues.filter(
    (i) => i.severity === "blocker" || i.severity === "critical"
  );

  const overallStats = calculateChecklistStats(teamChecklistItems);

  const [activeTab, setActiveTab] = useState<DashboardTab>("cycles");
  const [checklistFilter, setChecklistFilter] = useState<
    ChecklistStatus | "ALL"
  >("ALL");
  const [issueViewMode, setIssueViewMode] = useViewMode(
    "qa_hub_view_pref_issues",
    "kanban"
  );

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const cycleMap = new Map(cycles.map((c) => [c.id, c]));

  const filteredDashboardChecklists =
    checklistFilter === "ALL"
      ? teamChecklistItems
      : teamChecklistItems.filter((i) => i.status === checklistFilter);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* 상단 헤더 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
            {currentTeam && (
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: currentTeam.color }}
              />
            )}
            {isDevAdmin
              ? "전체 통합 QA 대시보드 (개발팀 관리)"
              : currentTeam
              ? `${currentTeam.name} QA 대시보드`
              : "QA 대시보드"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isDevAdmin
              ? "모든 팀이 등록한 QA 이슈, 직군별 체크리스트 진행률, 결함 및 자동화 진단 현황을 통합 관리합니다."
              : `${currentTeam?.name ?? "우리 팀"}에서 등록한 QA 이슈와 ${
                  currentTeam?.name ?? "우리 팀"
                } 체크리스트 진행 현황만 모아봅니다.`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/templates"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {currentTeam?.name ?? "팀"} 표준 템플릿
          </Link>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            새 QA 이슈 등록
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* 클릭 가능한 KPI 탭 카드 4종 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("cycles")}
          className={`group cursor-pointer rounded-2xl border p-5 text-left transition-all duration-150 ${
            activeTab === "cycles"
              ? "border-indigo-500 bg-white ring-2 ring-indigo-500/20 shadow-md shadow-indigo-500/10"
              : "border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              {isDevAdmin
                ? "전체 진행 중인 QA"
                : `진행 중인 ${currentTeam?.name ?? "내 팀"} QA`}
            </span>
            <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
              <FolderKanban className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-slate-900">
              {activeCycles.length}건
            </span>
            <span className="text-xs text-slate-400">
              / 누적 {teamCycles.length}건
            </span>
          </div>
          <p className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>등록된 웹서비스 {projects.length}개</span>
            <span className="font-semibold text-indigo-600">
              {activeTab === "cycles" ? "선택됨" : "보기 →"}
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("checklists")}
          className={`group cursor-pointer rounded-2xl border p-5 text-left transition-all duration-150 ${
            activeTab === "checklists"
              ? "border-emerald-500 bg-white ring-2 ring-emerald-500/20 shadow-md shadow-emerald-500/10"
              : "border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              {isDevAdmin
                ? "전체 체크리스트 통과율"
                : `${currentTeam?.name ?? "내 팀"} 체크리스트 통과율`}
            </span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-slate-900">
              {overallStats.passRate}%
            </span>
            <span className="text-xs font-medium text-emerald-600">
              통과 {overallStats.pass} / 실패 {overallStats.fail}
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${overallStats.passRate}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-emerald-700">
              {activeTab === "checklists" ? "선택됨" : "상세 →"}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("issues")}
          className={`group cursor-pointer rounded-2xl border p-5 text-left transition-all duration-150 ${
            activeTab === "issues"
              ? "border-rose-500 bg-white ring-2 ring-rose-500/20 shadow-md shadow-rose-500/10"
              : "border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>
              {isDevAdmin
                ? "전체 미해결 결함"
                : `${currentTeam?.name ?? "내 팀"} 미해결 결함`}
            </span>
            <span className="rounded-xl bg-rose-50 p-2 text-rose-600">
              <Bug className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-slate-900">
              {openIssues.length}건
            </span>
            {criticalOpenIssues.length > 0 && (
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                긴급 {criticalOpenIssues.length}
              </span>
            )}
          </div>
          <p className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>누적 등록 결함 {teamIssues.length}건</span>
            <span className="font-semibold text-rose-600">
              {activeTab === "issues" ? "선택됨" : "보기 →"}
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("automation")}
          className={`group cursor-pointer rounded-2xl border p-5 text-left transition-all duration-150 ${
            activeTab === "automation"
              ? "border-violet-500 bg-white ring-2 ring-violet-500/20 shadow-md shadow-violet-500/10"
              : "border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>자동화 QA 진단 실행</span>
            <span className="rounded-xl bg-violet-50 p-2 text-violet-600">
              <Bot className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-slate-900">
              {teamAutomationRuns.length}회
            </span>
            {teamAutomationRuns[0] && (
              <span className="text-xs font-semibold text-violet-600">
                최근 {teamAutomationRuns[0].score}점
              </span>
            )}
          </div>
          <p className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>보안·SEO·트래커 자동 점검</span>
            <span className="font-semibold text-violet-600">
              {activeTab === "automation" ? "선택됨" : "이력 →"}
            </span>
          </p>
        </button>
      </div>

      {/* 메인 2단 그리드 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 좌측 2/3: 선택한 KPI 카드에 따른 상세 뷰 */}
        <div className="space-y-6 lg:col-span-2">
          {activeTab === "cycles" && (
          <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Activity className="h-4 w-4 text-indigo-600" />
                진행 중인 QA 사이클
              </h2>
              <Link
                href="/projects"
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                전체 보기
              </Link>
            </div>

            {activeCycles.length === 0 ? (
              <div className="mt-4 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  현재 진행 중인 QA 이슈가 없습니다
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  웹서비스를 등록하고 첫 QA 이슈를 시작해 보세요.
                </p>
                <Link
                  href="/projects"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  QA 이슈 등록하러 가기
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {activeCycles.map((cycle) => {
                  const project = projectMap.get(cycle.project_id);
                  const cycleItems = teamChecklistItems.filter(
                    (i) => i.cycle_id === cycle.id
                  );
                  const stats = calculateChecklistStats(cycleItems);
                  const cycleOpenIssues = teamIssues.filter(
                    (i) =>
                      i.cycle_id === cycle.id &&
                      i.status !== "resolved" &&
                      i.status !== "closed"
                  ).length;

                  return (
                    <Link
                      key={cycle.id}
                      href={`/projects/${cycle.project_id}/cycles/${cycle.id}`}
                      className="block rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/20"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
                              {project?.key ?? "QA"}
                            </span>
                            {isDevAdmin && cycle.owner_team_id && teamMap.get(cycle.owner_team_id) && (
                              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    backgroundColor:
                                      teamMap.get(cycle.owner_team_id)!.color,
                                  }}
                                />
                                {teamMap.get(cycle.owner_team_id)!.name} 등록
                              </span>
                            )}
                            <span className="text-sm font-bold text-slate-900">
                              {cycle.title}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                CYCLE_STATUS_META[cycle.status].badgeClass
                              }`}
                            >
                              {CYCLE_STATUS_META[cycle.status].label}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {project?.name} · 대상 URL: {cycle.target_url} ·
                            시작일 {formatShortDate(cycle.started_at)}
                          </p>
                        </div>

                        <div className="text-right">
                          <div className="text-lg font-bold text-indigo-600">
                            {stats.passRate}%
                          </div>
                          <div className="text-[11px] text-slate-500">
                            통과 {stats.pass}/{stats.effectiveTotal} · 미해결 이슈{" "}
                            {cycleOpenIssues}건
                          </div>
                        </div>
                      </div>

                      {/* 내 팀 진행률 바 */}
                      <div className="mt-3">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${stats.passRate}%`,
                              backgroundColor: currentTeam?.color ?? "#4f46e5",
                            }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* 완료된 QA 이력 아카이브 */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Clock className="h-4 w-4 text-emerald-600" />
                완료된 릴리즈 QA 히스토리
              </h2>
              <span className="text-xs text-slate-400">
                최근 {completedCycles.length}건
              </span>
            </div>

            {completedCycles.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                아직 완료 처리된 QA 사이클이 없습니다.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {completedCycles.map((cycle) => {
                  const project = projectMap.get(cycle.project_id);
                  const stats = calculateChecklistStats(
                    checklistItems.filter((i) => i.cycle_id === cycle.id)
                  );
                  return (
                    <Link
                      key={cycle.id}
                      href={`/projects/${cycle.project_id}/cycles/${cycle.id}`}
                      className="flex items-start justify-between gap-4 py-3 hover:bg-slate-50/70"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            {cycle.release_version}
                          </span>
                          <span className="text-sm font-semibold text-slate-800">
                            {cycle.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {cycle.ai_summary ||
                            `${project?.name ?? ""} · 통과율 ${stats.passRate}% (${stats.pass}/${stats.effectiveTotal})`}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">
                        {formatShortDate(cycle.completed_at || cycle.created_at)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
          </>
          )}

          {/* 탭 2: 체크리스트 상세 목록 */}
          {activeTab === "checklists" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  체크리스트 점검 현황 ({filteredDashboardChecklists.length}건)
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["ALL", "전체"],
                      ["fail", "실패"],
                      ["in_progress", "진행중"],
                      ["pass", "통과"],
                      ["todo", "대기"],
                    ] as Array<[ChecklistStatus | "ALL", string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setChecklistFilter(key)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        checklistFilter === key
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDashboardChecklists.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  해당 상태의 체크리스트 항목이 없습니다.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {filteredDashboardChecklists.map((item) => {
                    const team = teamMap.get(item.team_id);
                    const cycle = cycleMap.get(item.cycle_id);
                    const statusMeta = CHECKLIST_STATUS_META[item.status];
                    return (
                      <Link
                        key={item.id}
                        href={
                          cycle
                            ? `/projects/${cycle.project_id}/cycles/${cycle.id}?tab=checklist`
                            : "/projects"
                        }
                        className="flex flex-wrap items-start justify-between gap-3 py-3 transition hover:bg-slate-50/80"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {team && (
                              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: team.color }}
                                />
                                {team.name}
                              </span>
                            )}
                            {cycle?.qa_key && (
                              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                {cycle.qa_key}
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-900">
                              {item.title}
                            </span>
                          </div>
                          {item.evidence_note && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              메모: {item.evidence_note}
                            </p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 탭 3: 미해결 결함 전체 목록 (칸반 / 리스트 전환 + 자동 저장) */}
          {activeTab === "issues" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Bug className="h-4 w-4 text-rose-600" />
                  미해결 결함 ({openIssues.length}건)
                </h2>
                <div
                  className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                  title="보기 방식은 자동 저장됩니다"
                >
                  <button
                    type="button"
                    onClick={() => setIssueViewMode("kanban")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                      issueViewMode === "kanban"
                        ? "bg-white text-indigo-700 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Kanban className="h-3.5 w-3.5" />
                    칸반
                  </button>
                  <button
                    type="button"
                    onClick={() => setIssueViewMode("list")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                      issueViewMode === "list"
                        ? "bg-white text-indigo-700 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    리스트
                  </button>
                </div>
              </div>

              {openIssues.length === 0 ? (
                <div className="mt-4 rounded-xl bg-emerald-50 p-8 text-center text-xs font-semibold text-emerald-700">
                  미해결 결함이 없습니다!
                </div>
              ) : issueViewMode === "kanban" ? (
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {OPEN_ISSUE_KANBAN_COLS.map((colStatus) => {
                    const colIssues = openIssues.filter(
                      (i) => i.status === colStatus
                    );
                    const meta = ISSUE_STATUS_META[colStatus];
                    return (
                      <div
                        key={colStatus}
                        className={`flex min-h-[240px] flex-col rounded-xl border border-slate-200 border-t-4 bg-slate-50/70 p-3 ${meta.columnClass}`}
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">
                            {meta.label.split(" ")[0]}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600">
                            {colIssues.length}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {colIssues.map((issue) => {
                            const team = teamMap.get(issue.team_id);
                            return (
                              <Link
                                key={issue.id}
                                href={
                                  issue.cycle_id
                                    ? `/projects/${issue.project_id}/cycles/${issue.cycle_id}?tab=issues&issue=${issue.id}`
                                    : "/projects"
                                }
                                className="block rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition hover:border-indigo-300"
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-[11px] font-bold text-slate-500">
                                    {issue.issue_key}
                                  </span>
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                      ISSUE_SEVERITY_META[issue.severity]
                                        .badgeClass
                                    }`}
                                  >
                                    {ISSUE_SEVERITY_META[issue.severity].label}
                                  </span>
                                </div>
                                <div className="mt-1.5 line-clamp-2 text-xs font-semibold text-slate-900">
                                  {issue.title}
                                </div>
                                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                                  <span>{team?.name ?? "기타"}</span>
                                  <span>{issue.assignee_name || "미지정"}</span>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {openIssues.map((issue) => {
                    const team = teamMap.get(issue.team_id);
                    const cycle = issue.cycle_id
                      ? cycleMap.get(issue.cycle_id)
                      : null;
                    return (
                      <Link
                        key={issue.id}
                        href={
                          issue.cycle_id
                            ? `/projects/${issue.project_id}/cycles/${issue.cycle_id}?tab=issues&issue=${issue.id}`
                            : "/projects"
                        }
                        className="block rounded-xl border border-slate-200 p-3.5 transition hover:border-rose-300 hover:bg-rose-50/20"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-500">
                              {issue.issue_key}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                ISSUE_SEVERITY_META[issue.severity].badgeClass
                              }`}
                            >
                              {ISSUE_SEVERITY_META[issue.severity].label}
                            </span>
                            {team && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: team.color }}
                                />
                                {team.name}
                              </span>
                            )}
                          </div>
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                              ISSUE_STATUS_META[issue.status].badgeClass
                            }`}
                          >
                            {ISSUE_STATUS_META[issue.status].label.split(" ")[0]}
                          </span>
                        </div>
                        <div className="mt-1.5 text-sm font-bold text-slate-900">
                          {issue.title}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between text-[11px] text-slate-500">
                          <span>
                            {cycle ? `${cycle.qa_key ?? ""} ${cycle.title}` : ""}
                          </span>
                          <span>
                            담당: {issue.assignee_name || "미지정"} ·{" "}
                            {formatDateTime(issue.updated_at)}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 탭 4: 자동화 QA 진단 실행 이력 */}
          {activeTab === "automation" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Bot className="h-4 w-4 text-violet-600" />
                  자동화 QA 진단 실행 이력 ({teamAutomationRuns.length}회)
                </h2>
                <span className="text-xs text-slate-400">
                  클릭 시 자동화 진단 상세 모달 열기
                </span>
              </div>

              {teamAutomationRuns.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  아직 실행된 자동화 QA 진단 기록이 없습니다. QA 이슈 상세 화면의{" "}
                  <strong>자동화 점검</strong> 버튼으로 실행해 보세요.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {teamAutomationRuns.map((run) => {
                    const cycle = cycleMap.get(run.cycle_id);
                    return (
                      <Link
                        key={run.id}
                        href={
                          cycle
                            ? `/projects/${cycle.project_id}/cycles/${cycle.id}?tab=automation`
                            : "/projects"
                        }
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-violet-300 hover:bg-violet-50/20"
                      >
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`flex h-12 w-12 flex-col items-center justify-center rounded-xl border font-bold ${
                              run.score >= 85
                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                : run.score >= 60
                                ? "border-amber-300 bg-amber-50 text-amber-700"
                                : "border-rose-300 bg-rose-50 text-rose-700"
                            }`}
                          >
                            <span className="text-sm">{run.score}</span>
                            <span className="text-[9px]">점</span>
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              {cycle?.qa_key && (
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                  {cycle.qa_key}
                                </span>
                              )}
                              <span className="text-sm font-bold text-slate-900">
                                {run.target_url}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              HTTP {run.summary.http_status ?? "-"} ·{" "}
                              {run.summary.response_time_ms ?? "-"}ms · 통과{" "}
                              {run.summary.passed} · 주의 {run.summary.warned} ·
                              실패 {run.summary.failed}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-slate-400">
                          {formatDateTime(run.created_at)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* 우측 1/3: 우선 조치 이슈 & 직군별 참여 현황 */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                우선 조치 필요 이슈
              </h2>
            </div>

            {openIssues.length === 0 ? (
              <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-center text-xs font-medium text-emerald-700">
                미해결 이슈가 없습니다! 배포 준비 완료 상태입니다.
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {openIssues.slice(0, 5).map((issue) => {
                  const team = teamMap.get(issue.team_id);
                  return (
                    <Link
                      key={issue.id}
                      href={
                        issue.cycle_id
                          ? `/projects/${issue.project_id}/cycles/${issue.cycle_id}?tab=issues&issue=${issue.id}`
                          : "/projects"
                      }
                      className="block rounded-xl border border-slate-200 p-3 transition hover:border-rose-300 hover:bg-rose-50/20"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-500">
                          {issue.issue_key}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            ISSUE_SEVERITY_META[issue.severity].badgeClass
                          }`}
                        >
                          {ISSUE_SEVERITY_META[issue.severity].label}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs font-semibold text-slate-800">
                        {issue.title}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: team?.color ?? "#64748b" }}
                          />
                          {team?.name ?? "기타"}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] ${
                            ISSUE_STATUS_META[issue.status].badgeClass
                          }`}
                        >
                          {ISSUE_STATUS_META[issue.status].label.split(" ")[0]}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              {isDevAdmin
                ? "전체 팀별 체크리스트 현황"
                : `${currentTeam?.name ?? "내 팀"} 체크리스트 상태 요약`}
            </h2>
            {isDevAdmin ? (
              <div className="mt-4 space-y-3">
                {teams.map((team) => {
                  const items = checklistItems.filter(
                    (i) => i.team_id === team.id
                  );
                  const stats = calculateChecklistStats(items);
                  return (
                    <div key={team.id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-semibold text-slate-700">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: team.color }}
                          />
                          {team.name}
                        </span>
                        <span className="text-slate-500">
                          통과 {stats.pass} · 실패 {stats.fail} / 총{" "}
                          {stats.total}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${stats.passRate}%`,
                            backgroundColor: team.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-emerald-50 p-3">
                  <div className="text-emerald-700">통과 (PASS)</div>
                  <div className="mt-1 text-lg font-bold text-emerald-800">
                    {overallStats.pass}건
                  </div>
                </div>
                <div className="rounded-xl bg-rose-50 p-3">
                  <div className="text-rose-700">실패 (FAIL)</div>
                  <div className="mt-1 text-lg font-bold text-rose-800">
                    {overallStats.fail}건
                  </div>
                </div>
                <div className="rounded-xl bg-blue-50 p-3">
                  <div className="text-blue-700">진행중</div>
                  <div className="mt-1 text-lg font-bold text-blue-800">
                    {overallStats.inProgress}건
                  </div>
                </div>
                <div className="rounded-xl bg-slate-100 p-3">
                  <div className="text-slate-600">대기</div>
                  <div className="mt-1 text-lg font-bold text-slate-800">
                    {overallStats.todo}건
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
