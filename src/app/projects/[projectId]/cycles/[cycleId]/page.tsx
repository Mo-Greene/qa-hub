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
  Sparkles,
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

  if (!project || !cycle) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-slate-700">
          QA를 찾을 수 없습니다.
        </p>
        <Link
          href="/projects"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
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
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-indigo-600"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {project.key}
              </Link>
              <span className="text-slate-300">/</span>
              {cycle.qa_key && (
                <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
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
                <span className="inline-flex items-center gap-1.5 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: myTeam.color }}
                  />
                  {isDevAdmin ? "개발팀 · 전체 관리" : `${myTeam.name} 전용`}
                </span>
              )}
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
                {cycle.title}
              </h1>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <a
                href={toSafeHttpUrl(cycle.target_url)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
              >
                {cycle.target_url}
                <ExternalLink className="h-3 w-3" />
              </a>
              <span>·</span>
              <span>{cycle.release_version}</span>
              <span>·</span>
              <span>시작 {formatShortDate(cycle.started_at)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModal("automation")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100"
            >
              <Bot className="h-3.5 w-3.5" />
              자동화 점검
              {cycleRuns.length > 0 && (
                <span className="rounded bg-white px-1 text-[10px] font-bold text-violet-700">
                  {cycleRuns[0].score}점
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("ai")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI 도우미
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("history")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <History className="h-3.5 w-3.5" />
              변경 이력
              {cycleLogs.length > 0 && (
                <span className="rounded bg-slate-100 px-1 text-[10px] font-bold text-slate-600">
                  {cycleLogs.length}
                </span>
              )}
            </button>

            {myTeam && (
              <select
                value={mySignoff}
                onChange={(e) =>
                  handleUpdateTeamSignoff(
                    myTeam.id,
                    e.target.value as TeamSignoffStatus
                  )
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${TEAM_SIGNOFF_META[mySignoff].badgeClass}`}
              >
                <option value="pending">대기</option>
                <option value="in_progress">QA 진행중</option>
                <option value="approved">검수 완료</option>
                <option value="rejected">이슈/반려</option>
              </select>
            )}

            <select
              value={cycle.status}
              onChange={(e) =>
                updateCycle(cycle.id, {
                  status: e.target.value as CycleStatus,
                })
              }
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${
                CYCLE_STATUS_META[cycle.status].badgeClass
              }`}
            >
              <option value="planned">예정</option>
              <option value="in_progress">진행중</option>
              <option value="completed">완료</option>
              <option value="archived">보관</option>
            </select>
          </div>
        </div>

        {/* 2개 핵심 탭 + 내 팀 진행률 */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("checklist")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "checklist"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              {isDevAdmin
                ? "전체 팀 체크리스트"
                : myTeam
                ? `${myTeam.name} 체크리스트`
                : "체크리스트"}
              <span
                className={`rounded-full px-1.5 text-[10px] font-bold ${
                  activeTab === "checklist"
                    ? "bg-white/20 text-white"
                    : "bg-white text-slate-700"
                }`}
              >
                {myTeamStats.pass}/{myTeamStats.effectiveTotal}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("issues")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "issues"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              <Bug className="h-3.5 w-3.5" />
              {isDevAdmin
                ? "전체 결함"
                : myTeam
                ? `${myTeam.name} 결함`
                : "결함"}
              <span
                className={`rounded-full px-1.5 text-[10px] font-bold ${
                  activeTab === "issues"
                    ? "bg-white/20 text-white"
                    : myOpenIssueCount > 0
                    ? "bg-rose-100 text-rose-700"
                    : "bg-white text-slate-700"
                }`}
              >
                {visibleIssues.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="text-slate-500">
              통과 <strong className="text-emerald-600">{myTeamStats.pass}</strong>{" "}
              · 실패 <strong className="text-rose-600">{myTeamStats.fail}</strong>
            </span>
            <div className="flex h-2 w-28 overflow-hidden rounded-full bg-slate-100">
              {myTeamStats.effectiveTotal > 0 && (
                <>
                  <div
                    className="bg-emerald-500"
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
            <span className="font-bold text-indigo-600">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                {activeModal === "automation" ? (
                  <>
                    <Bot className="h-4 w-4 text-violet-600" />
                    자동화 점검
                  </>
                ) : activeModal === "ai" ? (
                  <>
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    AI 도우미
                  </>
                ) : (
                  <>
                    <History className="h-4 w-4 text-slate-600" />
                    변경 이력 ({cycleLogs.length})
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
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
                <div className="rounded-xl border border-dashed border-slate-200 bg-white p-10 text-center text-xs text-slate-400">
                  기록된 변경 이력이 없습니다.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                  {cycleLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-slate-800">
                          {log.action}
                        </span>
                        {(log.before_value || log.after_value) && (
                          <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-slate-500">
                            {log.before_value && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                                {log.before_value}
                              </span>
                            )}
                            {log.before_value && log.after_value && (
                              <span>→</span>
                            )}
                            {log.after_value && (
                              <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">
                                {log.after_value}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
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
        <div className="p-10 text-center text-xs text-slate-500">
          불러오는 중...
        </div>
      }
    >
      <CycleWorkspaceContent />
    </Suspense>
  );
}
