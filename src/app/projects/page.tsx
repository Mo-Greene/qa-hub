"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  FolderPlus,
  Globe,
  Kanban,
  List,
  PlayCircle,
  Plus,
  X,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { useViewMode } from "@/lib/utils/useViewMode";
import {
  CYCLE_STATUS_META,
  QA_SCOPE_META,
  TEAM_SIGNOFF_META,
  calculateChecklistStats,
  formatShortDate,
} from "@/lib/utils/format";
import type { CycleStatus, QaIssueScope } from "@/types/qa";

const QA_KANBAN_COLUMNS: CycleStatus[] = [
  "planned",
  "in_progress",
  "completed",
  "archived",
];

export default function ProjectsPage() {
  const router = useRouter();
  const {
    currentTeam,
    isDevAdmin,
    teams,
    projects,
    cycles,
    checklistItems,
    issues,
    createProject,
    createCycle,
    updateCycle,
  } = useQa();

  const [viewMode, setViewMode] = useViewMode("qa_hub_view_pref_qa_cycles", "list");
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projKey, setProjKey] = useState("");
  const [projName, setProjName] = useState("");
  const [projUrl, setProjUrl] = useState("https://");
  const [projDesc, setProjDesc] = useState("");

  const [cycleTargetProjectId, setCycleTargetProjectId] = useState<string | null>(
    null
  );
  const [cycleScope, setCycleScope] = useState<QaIssueScope>("release");
  const [cycleTitle, setCycleTitle] = useState("");
  const [cycleVersion, setCycleVersion] = useState("v1.0.0");
  const [cycleUrl, setCycleUrl] = useState("https://");
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(() =>
    teams.map((t) => t.id)
  );
  const [submitting, setSubmitting] = useState(false);

  const openCycleModal = (projectId: string) => {
    const project = projects.find((p) => p.id === projectId);
    setCycleTargetProjectId(projectId);
    setCycleScope("release");
    setCycleTitle("");
    setCycleVersion("v1.0.0");
    setCycleUrl(project?.target_url || "https://");
    setSelectedTeamIds(
      isDevAdmin ? teams.map((t) => t.id) : currentTeam ? [currentTeam.id] : []
    );
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim() || !projKey.trim()) return;
    setSubmitting(true);
    try {
      await createProject({
        key: projKey,
        name: projName,
        target_url: projUrl,
        description: projDesc,
      });
      setShowProjectModal(false);
      setProjKey("");
      setProjName("");
      setProjUrl("https://");
      setProjDesc("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cycleTargetProjectId || !cycleTitle.trim()) return;
    setSubmitting(true);
    try {
      const created = await createCycle({
        project_id: cycleTargetProjectId,
        scope: cycleScope,
        title: cycleTitle,
        target_url: cycleUrl,
        release_version: cycleVersion,
        teamIds: isDevAdmin
          ? selectedTeamIds
          : currentTeam
          ? [currentTeam.id]
          : [],
      });
      setCycleTargetProjectId(null);
      router.push(`/projects/${created.project_id}/cycles/${created.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleTeam = (teamId: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId)
        ? prev.filter((id) => id !== teamId)
        : [...prev, teamId]
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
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
              ? "전체 QA 이슈 보드 (개발팀 통합 관리)"
              : currentTeam
              ? `${currentTeam.name} QA 이슈 보드`
              : "QA 이슈 보드"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isDevAdmin
              ? "모든 팀에서 등록한 프로젝트·배포 단위 QA 이슈와 진행 현황을 통합 조회·관리합니다."
              : `${currentTeam?.name ?? "우리 팀"}에서 등록한 프로젝트·배포 단위 QA 이슈와 ${
                  currentTeam?.name ?? "우리 팀"
                } 전용 체크리스트만 표시됩니다.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex rounded-lg border border-slate-200 bg-white p-0.5"
            title="보기 방식은 자동 저장됩니다"
          >
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                viewMode === "kanban"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              칸반
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                viewMode === "list"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              리스트
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowProjectModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <FolderPlus className="h-4 w-4" />
            새 웹서비스 등록
          </button>
        </div>
      </div>

      <div className="space-y-5">
        {projects.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <FolderPlus className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">
              등록된 웹서비스가 아직 없습니다
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              실제 QA를 진행할 웹서비스를 먼저 등록한 뒤, 프로젝트·배포 단위 QA
              이슈를 생성해 보세요.
            </p>
            <button
              type="button"
              onClick={() => setShowProjectModal(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              <FolderPlus className="h-4 w-4" />
              첫 웹서비스 등록하기
            </button>
          </div>
        )}

        {projects.map((project) => {
          const projectCycles = cycles.filter(
            (c) =>
              c.project_id === project.id &&
              (isDevAdmin || !currentTeam || c.owner_team_id === currentTeam.id)
          );
          const projectCycleIds = new Set(projectCycles.map((c) => c.id));
          const projectOpenIssues = issues.filter(
            (i) =>
              i.project_id === project.id &&
              (isDevAdmin ||
                !currentTeam ||
                i.team_id === currentTeam.id ||
                (i.cycle_id ? projectCycleIds.has(i.cycle_id) : false)) &&
              i.status !== "resolved" &&
              i.status !== "closed"
          ).length;

          return (
            <div
              key={project.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                      {project.key}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900">
                      {project.name}
                    </h2>
                    {projectOpenIssues > 0 && (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                        미해결 이슈 {projectOpenIssues}건
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {project.description || "설명이 없습니다."}
                  </p>
                  <a
                    href={project.target_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {project.target_url}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => openCycleModal(project.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  새 QA 이슈 생성
                </button>
              </div>

              {projectCycles.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  {currentTeam?.name ?? "우리 팀"}에서 이 웹서비스에 등록한 QA
                  이슈가 아직 없습니다. 우측 상단의{" "}
                  <strong>새 QA 이슈 생성</strong> 버튼을 눌러 등록해 보세요.
                </div>
              ) : viewMode === "kanban" ? (
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {QA_KANBAN_COLUMNS.map((colStatus) => {
                    const colCycles = projectCycles.filter(
                      (c) => c.status === colStatus
                    );
                    return (
                      <div
                        key={colStatus}
                        className="flex min-h-[220px] flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${CYCLE_STATUS_META[colStatus].badgeClass}`}
                          >
                            {CYCLE_STATUS_META[colStatus].label}
                          </span>
                          <span className="text-xs font-bold text-slate-500">
                            {colCycles.length}
                          </span>
                        </div>
                        <div className="space-y-2.5">
                          {colCycles.map((cycle) => {
                            const stats = calculateChecklistStats(
                              checklistItems.filter(
                                (i) =>
                                  i.cycle_id === cycle.id &&
                                  (isDevAdmin ||
                                    !currentTeam ||
                                    i.team_id === currentTeam.id)
                              )
                            );
                            const ownerTeam = cycle.owner_team_id
                              ? teamMap.get(cycle.owner_team_id)
                              : null;
                            return (
                              <div
                                key={cycle.id}
                                className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition hover:border-indigo-300"
                              >
                                <Link
                                  href={`/projects/${project.id}/cycles/${cycle.id}`}
                                  className="block"
                                >
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {cycle.qa_key && (
                                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                        {cycle.qa_key}
                                      </span>
                                    )}
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                        QA_SCOPE_META[cycle.scope ?? "release"]
                                          .badgeClass
                                      }`}
                                    >
                                      {
                                        QA_SCOPE_META[cycle.scope ?? "release"]
                                          .label
                                      }
                                    </span>
                                  </div>
                                  <h3 className="mt-1.5 line-clamp-2 text-xs font-bold text-slate-900 hover:text-indigo-700">
                                    {cycle.title}
                                  </h3>
                                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                                    <span>
                                      통과 {stats.pass}/{stats.effectiveTotal}
                                    </span>
                                    <span className="font-bold text-indigo-600">
                                      {stats.passRate}%
                                    </span>
                                  </div>
                                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className="h-full rounded-full bg-indigo-600"
                                      style={{ width: `${stats.passRate}%` }}
                                    />
                                  </div>
                                </Link>
                                <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                                  <span className="truncate text-[10px] text-slate-400">
                                    {ownerTeam?.name ?? cycle.release_version}
                                  </span>
                                  <select
                                    value={cycle.status}
                                    onChange={(e) =>
                                      updateCycle(cycle.id, {
                                        status: e.target.value as CycleStatus,
                                      })
                                    }
                                    className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600"
                                  >
                                    <option value="planned">예정</option>
                                    <option value="in_progress">진행중</option>
                                    <option value="completed">완료</option>
                                    <option value="archived">보관</option>
                                  </select>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500">
                      <tr>
                        <th className="w-20 px-3 py-2.5">키</th>
                        <th className="w-28 px-3 py-2.5">단위</th>
                        <th className="px-3 py-2.5">QA 이슈 제목</th>
                        {isDevAdmin && <th className="w-28 px-3 py-2.5">등록 팀</th>}
                        <th className="w-28 px-3 py-2.5">진행률</th>
                        <th className="w-24 px-3 py-2.5">결함</th>
                        <th className="w-28 px-3 py-2.5">상태</th>
                        <th className="w-24 px-3 py-2.5 text-right">이동</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {projectCycles.map((cycle) => {
                        const stats = calculateChecklistStats(
                          checklistItems.filter(
                            (i) =>
                              i.cycle_id === cycle.id &&
                              (isDevAdmin ||
                                !currentTeam ||
                                i.team_id === currentTeam.id)
                          )
                        );
                        const cycleIssues = issues.filter(
                          (i) =>
                            i.cycle_id === cycle.id &&
                            (isDevAdmin ||
                              !currentTeam ||
                              i.team_id === currentTeam.id)
                        ).length;
                        const ownerTeam = cycle.owner_team_id
                          ? teamMap.get(cycle.owner_team_id)
                          : null;
                        const mySignoff =
                          currentTeam && cycle.team_signoffs?.[currentTeam.id];

                        return (
                          <tr key={cycle.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-3 font-bold text-indigo-700">
                              {cycle.qa_key || "-"}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                  QA_SCOPE_META[cycle.scope ?? "release"]
                                    .badgeClass
                                }`}
                              >
                                {QA_SCOPE_META[cycle.scope ?? "release"].label}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <Link
                                href={`/projects/${project.id}/cycles/${cycle.id}`}
                                className="font-bold text-slate-900 hover:text-indigo-700"
                              >
                                {cycle.title}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                                <span>{cycle.release_version}</span>
                                <span>·</span>
                                <span>{formatShortDate(cycle.started_at)}</span>
                                {!isDevAdmin && mySignoff && currentTeam && (
                                  <span
                                    className={`rounded border px-1.5 py-0.2 text-[10px] font-semibold ${TEAM_SIGNOFF_META[mySignoff].badgeClass}`}
                                  >
                                    {TEAM_SIGNOFF_META[mySignoff].label}
                                  </span>
                                )}
                              </div>
                            </td>
                            {isDevAdmin && (
                              <td className="px-3 py-3">
                                {ownerTeam ? (
                                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                                    <span
                                      className="h-2 w-2 rounded-full"
                                      style={{ backgroundColor: ownerTeam.color }}
                                    />
                                    {ownerTeam.name}
                                  </span>
                                ) : (
                                  "-"
                                )}
                              </td>
                            )}
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-indigo-600"
                                    style={{ width: `${stats.passRate}%` }}
                                  />
                                </div>
                                <span className="font-bold text-indigo-600">
                                  {stats.passRate}%
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              {cycleIssues}건
                            </td>
                            <td className="px-3 py-3">
                              <select
                                value={cycle.status}
                                onChange={(e) =>
                                  updateCycle(cycle.id, {
                                    status: e.target.value as CycleStatus,
                                  })
                                }
                                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none ${CYCLE_STATUS_META[cycle.status].badgeClass}`}
                              >
                                <option value="planned">예정</option>
                                <option value="in_progress">QA 진행중</option>
                                <option value="completed">QA 완료</option>
                                <option value="archived">보관됨</option>
                              </select>
                            </td>
                            <td className="px-3 py-3 text-right">
                              <Link
                                href={`/projects/${project.id}/cycles/${cycle.id}`}
                                className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                              >
                                열기
                                <ArrowRight className="h-3 w-3" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 새 웹서비스 프로젝트 모달 */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                새 웹서비스 프로젝트 등록
              </h3>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    프로젝트 키 *
                  </label>
                  <input
                    required
                    value={projKey}
                    onChange={(e) => setProjKey(e.target.value.toUpperCase())}
                    placeholder="예: PAY"
                    maxLength={10}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm uppercase outline-none focus:border-indigo-500"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    이슈 번호 접두사 (PAY-1)
                  </p>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    웹서비스 이름 *
                  </label>
                  <input
                    required
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    placeholder="예: 사내 결제/정산 어드민"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  대표 대상 URL *
                </label>
                <input
                  required
                  type="url"
                  value={projUrl}
                  onChange={(e) => setProjUrl(e.target.value)}
                  placeholder="https://staging.yourservice.com"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  서비스 설명
                </label>
                <textarea
                  rows={2}
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder="서비스의 핵심 기능 및 QA 목적을 간단히 적어주세요."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  등록하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 새 QA 사이클 생성 모달 */}
      {cycleTargetProjectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <PlayCircle className="h-5 w-5 text-indigo-600" />
                새 QA 이슈 생성
              </h3>
              <button
                type="button"
                onClick={() => setCycleTargetProjectId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCycle} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  QA 이슈 단위 *
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCycleScope("release")}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      cycleScope === "release"
                        ? "border-violet-500 bg-violet-50 text-violet-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    배포 단위 QA (릴리즈)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCycleScope("project")}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      cycleScope === "project"
                        ? "border-sky-500 bg-sky-50 text-sky-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    프로젝트 단위 QA (신규/개편)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    버전 / 마일스톤 *
                  </label>
                  <input
                    required
                    value={cycleVersion}
                    onChange={(e) => setCycleVersion(e.target.value)}
                    placeholder="v2.5.0"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    QA 이슈 제목 *
                  </label>
                  <input
                    required
                    value={cycleTitle}
                    onChange={(e) => setCycleTitle(e.target.value)}
                    placeholder="예: v2.5.0 회원가입·온보딩 개편 QA"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  이번 QA 대상 URL (스테이징/프리뷰 등) *
                </label>
                <input
                  required
                  type="url"
                  value={cycleUrl}
                  onChange={(e) => setCycleUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {isDevAdmin ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    표준 체크리스트를 불러올 직군(팀) 선택
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {teams.map((team) => {
                      const checked = selectedTeamIds.includes(team.id);
                      return (
                        <button
                          key={team.id}
                          type="button"
                          onClick={() => toggleTeam(team.id)}
                          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            checked
                              ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                              : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: team.color }}
                          />
                          {team.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-800">
                  생성 시 <strong>{currentTeam?.name ?? "내 팀"}</strong> 명의로
                  등록되며, <strong>{currentTeam?.name ?? "내 팀"}</strong>의
                  표준 체크리스트가 자동으로 세팅됩니다.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCycleTargetProjectId(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  QA 이슈 생성 및 시작
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
