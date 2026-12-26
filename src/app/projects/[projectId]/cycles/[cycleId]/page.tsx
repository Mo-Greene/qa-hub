"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  Bug,
  CheckSquare,
  ExternalLink,
  History,
  Wand2,
  X,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { ChecklistBoard } from "@/components/qa/ChecklistBoard";
import { IssueBoard } from "@/components/issues/IssueBoard";
import { IssueDrawer, type IssuePrefill } from "@/components/issues/IssueDrawer";
import { AutomationPanel } from "@/components/qa/AutomationPanel";
import { AiAssistantPanel } from "@/components/qa/AiAssistantPanel";
import {
  CYCLE_STATUS_META,
  QA_SCOPE_META,
  TEAM_SIGNOFF_META,
  calculateChecklistStats,
  formatDateTime,
  formatShortDate,
  toSafeHttpUrl,
} from "@/lib/utils/format";
import type {
  AutomationFinding,
  CycleStatus,
  Issue,
  QaChecklistItem,
  TeamSignoffStatus,
} from "@/types/qa";

type WorkspaceTab = "checklist" | "issues";
type ToolModal = "automation" | "ai" | "history" | null;

function CycleWorkspaceContent() {
  const params = useParams<{ projectId: string; cycleId: string }>();
  const searchParams = useSearchParams();

  const {
    currentTeam,
    isDevAdmin,
    projects,
    cycles,
    teams,
    checklistItems,
    issues,
    automationRuns,
    activityLogs,
    updateCycle,
  } = useQa();

  const project = projects.find((p) => p.id === params.projectId);
  const cycle = cycles.find((c) => c.id === params.cycleId);
  const myTeam = currentTeam;

  const rawTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    rawTab === "issues" ? "issues" : "checklist"
  );
  const [activeModal, setActiveModal] = useState<ToolModal>(
    rawTab === "automation" ? "automation" : rawTab === "ai" ? "ai" : null
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [issuePrefill, setIssuePrefill] = useState<IssuePrefill | null>(null);
  const handledQueryIssueRef = useRef<string | null>(null);

  const cycleItems = useMemo(
    () => checklistItems.filter((i) => i.cycle_id === params.cycleId),
    [checklistItems, params.cycleId]
  );

  const cycleIssues = useMemo(
    () => issues.filter((i) => i.cycle_id === params.cycleId),
    [issues, params.cycleId]
  );

  const cycleRuns = useMemo(
    () => automationRuns.filter((r) => r.cycle_id === params.cycleId),
    [automationRuns, params.cycleId]
  );

  const cycleLogs = useMemo(
    () => activityLogs.filter((l) => l.cycle_id === params.cycleId),
    [activityLogs, params.cycleId]
  );

  useEffect(() => {
    const issueId = searchParams.get("issue");
    if (!issueId || handledQueryIssueRef.current === issueId) return;
    const found = cycleIssues.find((i) => i.id === issueId);
    if (found) {
      handledQueryIssueRef.current = issueId;
      setSelectedIssue(found);
      setDrawerOpen(true);
    }
  }, [cycleIssues, searchParams]);

  useEffect(() => {
    if (!activeModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveModal(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal]);

  if (!project || !cycle) {
    return (
      <div className="mx-auto max-w-3xl rounded-lg border border-zinc-200 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-zinc-700">
          QA를 찾을 수 없습니다.
        </p>
        <Link
          href="/projects"
          className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          프로젝트 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const visibleItems =
    isDevAdmin || !myTeam
      ? cycleItems
      : cycleItems.filter((i) => i.team_id === myTeam.id);
  const myTeamStats = calculateChecklistStats(visibleItems);
  const visibleIssues =
    isDevAdmin || !myTeam
      ? cycleIssues
      : cycleIssues.filter((i) => i.team_id === myTeam.id);
  const myOpenIssueCount = visibleIssues.filter(
    (i) => i.status !== "resolved" && i.status !== "closed"
  ).length;
  const mySignoff: TeamSignoffStatus = myTeam
    ? cycle.team_signoffs?.[myTeam.id] ?? "pending"
    : "pending";

  const handleCreateIssueFromChecklist = (item: QaChecklistItem) => {
    setSelectedIssue(null);
    setIssuePrefill({
      project_id: project.id,
      cycle_id: cycle.id,
      checklist_item_id: item.id,
      team_id: item.team_id,
      title: `[QA 실패] ${item.title}`,
      description: item.description,
      actual_result: item.evidence_note || "체크리스트 검증 중 실패 확인",
      url: cycle.target_url,
      severity: item.priority === "critical" ? "critical" : "major",
    });
    setDrawerOpen(true);
  };

  const handleCreateIssueFromFinding = (
    finding: AutomationFinding,
    targetUrl: string
  ) => {
    const matchedTeam = teams.find((t) => t.code === finding.team_code);
    setActiveModal(null);
    setSelectedIssue(null);
    setIssuePrefill({
      project_id: project.id,
      cycle_id: cycle.id,
      team_id: matchedTeam?.id ?? teams[0]?.id,
      title: `[자동화 QA] ${finding.title}`,
      description: finding.recommendation || finding.detail,
      actual_result: finding.detail,
      url: targetUrl,
      severity: finding.status === "fail" ? "critical" : "major",
    });
    setDrawerOpen(true);
  };

  const handleUpdateTeamSignoff = (
    teamId: string,
    status: TeamSignoffStatus
  ) => {
    updateCycle(cycle.id, {
      team_signoffs: {
        ...(cycle.team_signoffs ?? {}),
        [teamId]: status,
      },
    });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {/* 로그인한 팀 전용 슬림 헤더 */}
      <div className="rounded-lg border border-zinc-200 bg-white px-5 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {project.key}
              </Link>
              <span className="text-zinc-300">/</span>
              {cycle.qa_key && (
                <span className="rounded bg-blue-700 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                  {cycle.qa_key}
                </span>
              )}
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                  QA_SCOPE_META[cycle.scope ?? "release"].badgeClass
                }`}
              >
                {QA_SCOPE_META[cycle.scope ?? "release"].label}
              </span>
              {myTeam && (
                <span className="inline-flex items-center gap-1.5 rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: myTeam.color }}
                  />
                  {isDevAdmin ? "개발팀 · 전체 관리" : `${myTeam.name} 전용`}
                </span>
              )}
              <h1 className="truncate text-lg font-bold tracking-tight text-zinc-950">
                {cycle.title}
              </h1>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <a
                href={toSafeHttpUrl(cycle.target_url)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-800 hover:underline"
              >
                {cycle.target_url}
                <ExternalLink className="h-3 w-3" />
              </a>
              <span className="text-zinc-300">·</span>
              <span>{cycle.release_version}</span>
              <span className="text-zinc-300">·</span>
              <span>시작 {formatShortDate(cycle.started_at)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveModal("automation")}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <Bot className="h-3.5 w-3.5 text-zinc-500" />
              자동화 점검
              {cycleRuns.length > 0 && (
                <span className="rounded bg-zinc-100 px-1 text-[10px] font-semibold text-zinc-700">
                  {cycleRuns[0].score}점
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("ai")}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <Wand2 className="h-3.5 w-3.5 text-zinc-500" />
              AI 도우미
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("history")}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <History className="h-3.5 w-3.5 text-zinc-500" />
              변경 이력
              {cycleLogs.length > 0 && (
                <span className="rounded bg-zinc-100 px-1 text-[10px] font-semibold text-zinc-600">
                  {cycleLogs.length}
                </span>
              )}
            </button>

            {myTeam && (
              <label className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                <span className="hidden sm:inline">팀 검수</span>
                <select
                  aria-label="팀 검수 상태"
                  value={mySignoff}
                  onChange={(e) =>
                    handleUpdateTeamSignoff(
                      myTeam.id,
                      e.target.value as TeamSignoffStatus
                    )
                  }
                  className={`rounded-md border px-2 py-1.5 text-xs font-semibold outline-none ${TEAM_SIGNOFF_META[mySignoff].badgeClass}`}
                >
                  <option value="pending">대기</option>
                  <option value="in_progress">QA 진행중</option>
                  <option value="approved">검수 완료</option>
                  <option value="rejected">이슈/반려</option>
                </select>
              </label>
            )}

            <label className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
              <span className="hidden sm:inline">전체 QA</span>
              <select
                aria-label="전체 QA 상태"
                value={cycle.status}
                onChange={(e) =>
                  updateCycle(cycle.id, {
                    status: e.target.value as CycleStatus,
                  })
                }
                className={`rounded-md border px-2 py-1.5 text-xs font-semibold outline-none ${
                  CYCLE_STATUS_META[cycle.status].badgeClass
                }`}
              >
                <option value="planned">예정</option>
                <option value="in_progress">진행중</option>
                <option value="completed">완료</option>
                <option value="archived">보관</option>
              </select>
            </label>
          </div>
        </div>

        {/* 2개 핵심 언더라인 탭 + 내 팀 진행률 */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab("checklist")}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition ${
                activeTab === "checklist"
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              {isDevAdmin
                ? "전체 팀 체크리스트"
                : myTeam
                ? `${myTeam.name} 체크리스트`
                : "체크리스트"}
              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600 tabular-nums">
                {myTeamStats.pass}/{myTeamStats.effectiveTotal}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("issues")}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition ${
                activeTab === "issues"
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <Bug className="h-3.5 w-3.5" />
              {isDevAdmin
                ? "전체 결함"
                : myTeam
                ? `${myTeam.name} 결함`
                : "결함"}
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  myOpenIssueCount > 0
                    ? "bg-rose-50 text-rose-700"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {visibleIssues.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 py-2 text-xs">
            <span className="text-zinc-500 tabular-nums">
              통과 <strong className="text-emerald-700">{myTeamStats.pass}</strong>{" "}
              · 실패 <strong className="text-rose-700">{myTeamStats.fail}</strong>
            </span>
            <div className="flex h-1.5 w-28 overflow-hidden rounded-full bg-zinc-100">
              {myTeamStats.effectiveTotal > 0 && (
                <>
                  <div
                    className="bg-emerald-600"
                    style={{
                      width: `${
                        (myTeamStats.pass / myTeamStats.effectiveTotal) * 100
                      }%`,
                    }}
                  />
                  <div
                    className="bg-rose-500"
                    style={{
                      width: `${
                        (myTeamStats.fail / myTeamStats.effectiveTotal) * 100
                      }%`,
                    }}
                  />
                </>
              )}
            </div>
            <span className="font-bold text-zinc-900 tabular-nums">
              {myTeamStats.passRate}%
            </span>
          </div>
        </div>
      </div>

      {/* 탭 본문: 개발팀은 전체 팀 관리, 타 팀은 내 팀 체크리스트 & 결함만 표시 */}
      {activeTab === "checklist" && (
        <ChecklistBoard
          cycleId={cycle.id}
          lockedTeamId={isDevAdmin ? null : myTeam?.id ?? null}
          teamSignoffs={cycle.team_signoffs}
          onUpdateTeamSignoff={handleUpdateTeamSignoff}
          onCreateIssueFromItem={handleCreateIssueFromChecklist}
          onSelectIssue={(issue) => {
            setSelectedIssue(issue);
            setIssuePrefill(null);
            setDrawerOpen(true);
          }}
        />
      )}

      {activeTab === "issues" && (
        <IssueBoard
          issues={visibleIssues}
          onSelectIssue={(issue) => {
            setSelectedIssue(issue);
            setIssuePrefill(null);
            setDrawerOpen(true);
          }}
          onOpenNewIssue={() => {
            setSelectedIssue(null);
            setIssuePrefill({
              project_id: project.id,
              cycle_id: cycle.id,
              team_id: isDevAdmin ? undefined : myTeam?.id,
              url: cycle.target_url,
            });
            setDrawerOpen(true);
          }}
        />
      )}

      {/* 자동화 점검 / AI 도우미 모달 */}
      {activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-zinc-200 bg-[#fafafa] shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-950">
                {activeModal === "automation" ? (
                  <>
                    <Bot className="h-4 w-4 text-zinc-700" />
                    자동화 점검
                  </>
                ) : activeModal === "ai" ? (
                  <>
                    <Wand2 className="h-4 w-4 text-zinc-700" />
                    AI 도우미
                  </>
                ) : (
                  <>
                    <History className="h-4 w-4 text-zinc-600" />
                    변경 이력 ({cycleLogs.length})
                  </>
                )}
              </div>
              <button
                type="button"
                aria-label="닫기"
                title="닫기 (ESC)"
                onClick={() => setActiveModal(null)}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {activeModal === "automation" ? (
                <AutomationPanel
                  cycleId={cycle.id}
                  defaultUrl={cycle.target_url}
                  onCreateIssueFromFinding={handleCreateIssueFromFinding}
                />
              ) : activeModal === "ai" ? (
                <AiAssistantPanel project={project} cycle={cycle} />
              ) : cycleLogs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-200 bg-white p-10 text-center text-xs text-zinc-400">
                  기록된 변경 이력이 없습니다.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white">
                  {cycleLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-zinc-800">
                          {log.action}
                        </span>
                        {(log.before_value || log.after_value) && (
                          <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-zinc-500">
                            {log.before_value && (
                              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-600">
                                {log.before_value}
                              </span>
                            )}
                            {log.before_value && log.after_value && (
                              <span>→</span>
                            )}
                            {log.after_value && (
                              <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-semibold text-white">
                                {log.after_value}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] text-zinc-400">
                        {log.actor_name} · {formatDateTime(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 공통 이슈 생성/상세 드로어 */}
      <IssueDrawer
        open={drawerOpen}
        issue={selectedIssue}
        prefill={issuePrefill}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}

export default function CycleWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-xs text-zinc-500">
          불러오는 중...
        </div>
      }
    >
      <CycleWorkspaceContent />
    </Suspense>
  );
}
