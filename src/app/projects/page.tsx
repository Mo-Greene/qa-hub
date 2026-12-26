"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  FolderPlus,
  Globe,
  Kanban,
  List,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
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
  toSafeHttpUrl,
} from "@/lib/utils/format";
import type { CycleStatus, QaIssueScope } from "@/types/qa";

const QA_KANBAN_COLUMNS: CycleStatus[] = [
  "planned",
  "in_progress",
  "completed",
  "archived",
];

function getTodayDateString(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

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
    updateProject,
    deleteProject,
    createCycle,
    updateCycle,
    deleteCycle,
  } = useQa();

  const [viewMode, setViewMode] = useViewMode("qa_hub_view_pref_qa_cycles", "list");
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projKey, setProjKey] = useState("");
  const [projName, setProjName] = useState("");
  const [projUrl, setProjUrl] = useState("https://");
  const [projDesc, setProjDesc] = useState("");

  const [cycleTargetProjectId, setCycleTargetProjectId] = useState<string | null>(
    null
  );
  const [cycleScope, setCycleScope] = useState<QaIssueScope>("release");
  const [cycleTitle, setCycleTitle] = useState("");
  const [cycleVersion, setCycleVersion] = useState(() => getTodayDateString());
  const [cycleUrl, setCycleUrl] = useState("https://");
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(() =>
    teams.map((t) => t.id)
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!showProjectModal && !cycleTargetProjectId) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (cycleTargetProjectId) setCycleTargetProjectId(null);
      else if (showProjectModal) setShowProjectModal(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [cycleTargetProjectId, showProjectModal]);

  const myChecklistCycleIds = new Set(
    currentTeam
      ? checklistItems
          .filter((i) => i.team_id === currentTeam.id)
          .map((i) => i.cycle_id)
      : []
  );

  const openCycleModal = (projectId: string) => {
    const project = projects.find((p) => p.id === projectId);
    setFormError(null);
    setCycleTargetProjectId(projectId);
    setCycleScope("release");
    setCycleTitle("");
    setCycleVersion(getTodayDateString());
    setCycleUrl(project?.target_url || "https://");
    setSelectedTeamIds(
      isDevAdmin ? teams.map((t) => t.id) : currentTeam ? [currentTeam.id] : []
    );
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim() || (!editingProjectId && !projKey.trim())) return;
    setSubmitting(true);
    setFormError(null);
    try {
      if (editingProjectId) {
        await updateProject(editingProjectId, {
          name: projName,
          target_url: projUrl,
          description: projDesc,
        });
      } else {
        await createProject({
          key: projKey,
          name: projName,
          target_url: projUrl,
          description: projDesc,
        });
      }
      setShowProjectModal(false);
      setEditingProjectId(null);
      setProjKey("");
      setProjName("");
      setProjUrl("https://");
      setProjDesc("");
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "웹서비스 저장 중 오류가 발생했습니다. 프로젝트 키 중복 여부를 확인해 주세요."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cycleTargetProjectId || !cycleTitle.trim()) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const created = await createCycle({
        project_id: cycleTargetProjectId,
        scope: cycleScope,
        title: cycleTitle,
        target_url: cycleUrl,
        release_version: cycleVersion || getTodayDateString(),
        teamIds: isDevAdmin
          ? selectedTeamIds
          : currentTeam
          ? [currentTeam.id]
          : [],
      });
      setCycleTargetProjectId(null);
      router.push(`/projects/${created.project_id}/cycles/${created.id}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "QA 이슈 생성 중 오류가 발생했습니다."
      );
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
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-zinc-950">
            {currentTeam && (
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: currentTeam.color }}
              />
            )}
            {isDevAdmin
              ? "QA 이슈 (전체)"
              : currentTeam
              ? `${currentTeam.name} QA 이슈`
              : "QA 이슈"}
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            {isDevAdmin
              ? "웹서비스별 QA 목록입니다."
              : `${currentTeam?.name ?? "소속 팀"}이 참여 중인 QA 목록입니다.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex rounded-lg border border-zinc-200 bg-white p-0.5"
            title="보기 방식은 자동 저장됩니다"
          >
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                viewMode === "kanban"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-500 hover:text-zinc-800"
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
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              리스트
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setEditingProjectId(null);
              setProjKey("");
              setProjName("");
              setProjUrl("https://");
              setProjDesc("");
              setShowProjectModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-800"
          >
            <FolderPlus className="h-4 w-4" />
            새 웹서비스 등록
          </button>
        </div>
      </div>

      <div className="space-y-5">
        {projects.length === 0 && (
          <div className="rounded-lg border-2 border-dashed border-zinc-200 bg-white p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-zinc-100 text-zinc-900">
              <FolderPlus className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-zinc-900">
              등록된 웹서비스가 없습니다.
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              웹서비스를 먼저 등록해 주세요.
            </p>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowProjectModal(true);
              }}
              className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FolderPlus className="h-4 w-4" />
              웹서비스 등록
            </button>
          </div>
        )}

        {projects.map((project) => {
          const projectCycles = cycles.filter(
            (c) =>
              c.project_id === project.id &&
              (isDevAdmin ||
                !currentTeam ||
                c.owner_team_id === currentTeam.id ||
                Boolean(c.team_signoffs && currentTeam.id in c.team_signoffs) ||
                myChecklistCycleIds.has(c.id))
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
              className="rounded-lg border border-zinc-200 bg-white p-5 "
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-bold text-zinc-900">
                      {project.key}
                    </span>
                    <h2 className="text-lg font-bold text-zinc-900">
                      {project.name}
                    </h2>
                    {projectOpenIssues > 0 && (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                        미해결 이슈 {projectOpenIssues}건
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {project.description || "설명이 없습니다."}
                  </p>
                  <a
                    href={toSafeHttpUrl(project.target_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-zinc-900 hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {project.target_url}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setEditingProjectId(project.id);
                      setProjKey(project.key);
                      setProjName(project.name);
                      setProjUrl(project.target_url);
                      setProjDesc(project.description);
                      setShowProjectModal(true);
                    }}
                    className="rounded-lg border border-zinc-200 p-2 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800"
                    title="웹서비스 수정"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {isDevAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `'${project.name}' 웹서비스와 하위 QA를 모두 삭제할까요?`
                          )
                        ) {
                          deleteProject(project.id);
                        }
                      }}
                      className="rounded-lg border border-zinc-200 p-2 text-zinc-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      title="웹서비스 삭제"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openCycleModal(project.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-200/70"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    새 QA 이슈 생성
                  </button>
                </div>
              </div>

              {projectCycles.length === 0 ? (
                <div className="mt-4 rounded-md border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
                  등록된 QA가 없습니다.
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
                        className="flex min-h-[220px] flex-col rounded-md border border-zinc-200 bg-zinc-50/70 p-3"
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${CYCLE_STATUS_META[colStatus].badgeClass}`}
                          >
                            {CYCLE_STATUS_META[colStatus].label}
                          </span>
                          <span className="text-xs font-bold text-zinc-500">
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
                                className="rounded-md border border-zinc-200 bg-white p-3 shadow-2xs transition hover:border-zinc-400"
                              >
                                <Link
                                  href={`/projects/${project.id}/cycles/${cycle.id}`}
                                  className="block"
                                >
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {cycle.qa_key && (
                                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-bold text-zinc-900">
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
                                  <h3 className="mt-1.5 line-clamp-2 text-xs font-bold text-zinc-900 hover:text-zinc-900">
                                    {cycle.title}
                                  </h3>
                                  <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
                                    <span>
                                      통과 {stats.pass}/{stats.effectiveTotal}
                                    </span>
                                    <span className="font-bold text-zinc-900">
                                      {stats.passRate}%
                                    </span>
                                  </div>
                                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                                    <div
                                      className="h-full rounded-full bg-blue-600"
                                      style={{ width: `${stats.passRate}%` }}
                                    />
                                  </div>
                                </Link>
                                <div className="mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2">
                                  <span className="truncate text-[10px] text-zinc-400">
                                    {ownerTeam?.name ?? cycle.release_version}
                                  </span>
                                  <select
                                    value={cycle.status}
                                    onChange={(e) =>
                                      updateCycle(cycle.id, {
                                        status: e.target.value as CycleStatus,
                                      })
                                    }
                                    className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-600"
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
                <div className="mt-4 overflow-x-auto rounded-md border border-zinc-200">
                  <table className="min-w-full divide-y divide-zinc-200 text-left text-xs">
                    <thead className="bg-zinc-50 text-[11px] font-semibold text-zinc-500">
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
                    <tbody className="divide-y divide-zinc-100 bg-white">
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
                          <tr key={cycle.id} className="hover:bg-zinc-50/70">
                            <td className="px-3 py-3 font-bold text-zinc-900">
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
                                className="font-bold text-zinc-900 hover:text-zinc-900"
                              >
                                {cycle.title}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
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
                                  <span className="inline-flex items-center gap-1 font-medium text-zinc-700">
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
                                <div className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-100">
                                  <div
                                    className="h-full rounded-full bg-blue-600"
                                    style={{ width: `${stats.passRate}%` }}
                                  />
                                </div>
                                <span className="font-bold text-zinc-900">
                                  {stats.passRate}%
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-zinc-600">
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
                              <div className="inline-flex items-center justify-end gap-2">
                                <Link
                                  href={`/projects/${project.id}/cycles/${cycle.id}`}
                                  className="inline-flex items-center gap-1 font-semibold text-zinc-900 hover:underline"
                                >
                                  열기
                                  <ArrowRight className="h-3 w-3" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        `'${cycle.title}' QA를 삭제할까요?`
                                      )
                                    ) {
                                      deleteCycle(cycle.id);
                                    }
                                  }}
                                  className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                                  title="QA 삭제"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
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
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowProjectModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900">
                {editingProjectId ? "웹서비스 정보 수정" : "새 웹서비스 프로젝트 등록"}
              </h3>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                aria-label="닫기"
                title="닫기 (ESC)"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">
                    프로젝트 키 *
                  </label>
                  <input
                    required
                    disabled={Boolean(editingProjectId)}
                    value={projKey}
                    onChange={(e) => setProjKey(e.target.value.toUpperCase())}
                    placeholder="예: SEOUL"
                    maxLength={10}
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm uppercase outline-none focus:border-blue-600 disabled:bg-zinc-100 disabled:text-zinc-500"
                  />
                  <p className="mt-1 text-[11px] text-zinc-400">
                    이슈 번호 접두사 (SEOUL-1)
                  </p>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    웹서비스 이름 *
                  </label>
                  <input
                    required
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    placeholder="예: 서울시 LLM 서비스"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  대표 대상 URL *
                </label>
                <input
                  required
                  type="url"
                  value={projUrl}
                  onChange={(e) => setProjUrl(e.target.value)}
                  placeholder="https://staging.yourservice.com"
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  서비스 설명
                </label>
                <textarea
                  rows={2}
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder="간단한 서비스 설명"
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
              </div>

              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {editingProjectId ? "저장" : "등록하기"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 새 QA 사이클 생성 모달 */}
      {cycleTargetProjectId && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCycleTargetProjectId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-bold text-zinc-900">
                <PlayCircle className="h-5 w-5 text-zinc-900" />
                새 QA 이슈 생성
              </h3>
              <button
                type="button"
                onClick={() => setCycleTargetProjectId(null)}
                aria-label="닫기"
                title="닫기 (ESC)"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCycle} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  QA 이슈 단위 *
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCycleScope("release")}
                    className={`rounded-md border px-3 py-2 text-xs font-semibold transition ${
                      cycleScope === "release"
                        ? "border-blue-600 bg-blue-50/70 text-blue-700"
                        : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    배포 단위 QA (릴리즈)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCycleScope("project")}
                    className={`rounded-md border px-3 py-2 text-xs font-semibold transition ${
                      cycleScope === "project"
                        ? "border-blue-600 bg-blue-50/70 text-blue-700"
                        : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    프로젝트 단위 QA (신규/개편)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">
                    QA / 배포 일자
                  </label>
                  <input
                    type="date"
                    value={cycleVersion}
                    onChange={(e) => setCycleVersion(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    QA 이슈 제목 *
                  </label>
                  <input
                    required
                    value={cycleTitle}
                    onChange={(e) => setCycleTitle(e.target.value)}
                    placeholder="예: 회원가입·온보딩 개편 QA"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  이번 QA 대상 URL (스테이징/프리뷰 등) *
                </label>
                <input
                  required
                  type="url"
                  value={cycleUrl}
                  onChange={(e) => setCycleUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
              </div>

              {isDevAdmin ? (
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">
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
                              ? "border-zinc-900 bg-zinc-100 text-zinc-900"
                              : "border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50"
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
                <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-800">
                  <strong>{currentTeam?.name ?? "소속 팀"}</strong>의 표준
                  체크리스트가 함께 생성됩니다.
                </div>
              )}

              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCycleTargetProjectId(null)}
                  className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  생성
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
