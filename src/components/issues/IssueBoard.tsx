"use client";

import React, { useMemo, useState } from "react";
import {
  Kanban,
  List,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { useViewMode } from "@/lib/utils/useViewMode";
import {
  ISSUE_SEVERITY_META,
  ISSUE_STATUS_META,
  formatDateTime,
} from "@/lib/utils/format";
import type { Issue, IssueSeverity, IssueStatus } from "@/types/qa";

const KANBAN_COLUMNS: IssueStatus[] = [
  "open",
  "in_progress",
  "in_review",
  "resolved",
  "closed",
];

interface IssueBoardProps {
  issues: Issue[];
  onSelectIssue: (issue: Issue) => void;
  onOpenNewIssue: () => void;
}

export function IssueBoard({
  issues,
  onSelectIssue,
  onOpenNewIssue,
}: IssueBoardProps) {
  const { teams, user, updateIssue } = useQa();
  const [viewMode, setViewMode] = useViewMode("qa_hub_view_pref_issues", "kanban");
  const [teamFilter, setTeamFilter] = useState<string>("ALL");
  const [severityFilter, setSeverityFilter] = useState<IssueSeverity | "ALL">(
    "ALL"
  );
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState("");
  const [quickPreviewUrl, setQuickPreviewUrl] = useState<string | null>(null);
  const [draggingIssueId, setDraggingIssueId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<IssueStatus | null>(null);

  const teamMap = useMemo(
    () => new Map(teams.map((t) => [t.id, t])),
    [teams]
  );

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issues.filter((issue) => {
      if (teamFilter !== "ALL" && issue.team_id !== teamFilter) return false;
      if (severityFilter !== "ALL" && issue.severity !== severityFilter) {
        return false;
      }
      if (
        onlyMine &&
        !issue.assignee_name
          .toLowerCase()
          .includes(user.full_name.split(" ")[0].toLowerCase())
      ) {
        return false;
      }
      if (
        q &&
        !issue.title.toLowerCase().includes(q) &&
        !issue.issue_key.toLowerCase().includes(q) &&
        !issue.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [issues, onlyMine, search, severityFilter, teamFilter, user.full_name]);

  return (
    <div className="space-y-4">
      {/* 필터 & 뷰 전환 툴바 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="티켓 키(SHOP-1) 또는 제목 검색..."
              className="w-56 rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="ALL">전체 담당 팀</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as IssueSeverity | "ALL")
            }
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="ALL">모든 심각도</option>
            <option value="blocker">Blocker</option>
            <option value="critical">Critical</option>
            <option value="major">Major</option>
            <option value="minor">Minor</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
              className="rounded border-slate-300"
            />
            내 담당만
          </label>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === "kanban"
                  ? "bg-white text-indigo-700 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              칸반
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === "list"
                  ? "bg-white text-indigo-700 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              리스트
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenNewIssue}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Plus className="h-3.5 w-3.5" />
            버그/이슈 등록
          </button>
        </div>
      </div>

      {/* 칸반 뷰 */}
      {viewMode === "kanban" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {KANBAN_COLUMNS.map((colStatus) => {
            const colIssues = filteredIssues.filter(
              (i) => i.status === colStatus
            );
            const meta = ISSUE_STATUS_META[colStatus];
            return (
              <div
                key={colStatus}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStatus !== colStatus) setDragOverStatus(colStatus);
                }}
                onDragLeave={() => {
                  if (dragOverStatus === colStatus) setDragOverStatus(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedId =
                    e.dataTransfer.getData("text/plain") || draggingIssueId;
                  setDragOverStatus(null);
                  setDraggingIssueId(null);
                  if (!droppedId) return;
                  const target = issues.find((i) => i.id === droppedId);
                  if (target && target.status !== colStatus) {
                    updateIssue(droppedId, { status: colStatus });
                  }
                }}
                className={`flex min-h-[340px] flex-col rounded-2xl border border-t-4 p-3 transition ${meta.columnClass} ${
                  dragOverStatus === colStatus
                    ? "border-indigo-400 bg-indigo-50/50"
                    : "border-slate-200 bg-slate-50/70"
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    {meta.label.split(" ")[0]}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 shadow-2xs">
                    {colIssues.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colIssues.map((issue) => {
                    const team = teamMap.get(issue.team_id);
                    return (
                      <div
                        key={issue.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingIssueId(issue.id);
                          e.dataTransfer.setData("text/plain", issue.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggingIssueId(null);
                          setDragOverStatus(null);
                        }}
                        onClick={() => onSelectIssue(issue)}
                        className={`cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition hover:border-indigo-300 hover:shadow-sm ${
                          draggingIssueId === issue.id ? "opacity-50" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-500">
                            {issue.issue_key}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              ISSUE_SEVERITY_META[issue.severity].badgeClass
                            }`}
                          >
                            {ISSUE_SEVERITY_META[issue.severity].label}
                          </span>
                        </div>

                        <h4 className="mt-1.5 line-clamp-2 text-xs font-semibold text-slate-900">
                          {issue.title}
                        </h4>

                        {/* 첨부 스크린샷 미니 썸네일 (클릭 시 드로어 열지 않고 즉시 확대 확인) */}
                        {(issue.attachments?.length ?? 0) > 0 && (
                          <div
                            className="mt-2 flex gap-1.5 overflow-x-auto"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {issue.attachments!.slice(0, 3).map((att) => (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() => setQuickPreviewUrl(att.public_url)}
                                className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-50 hover:ring-2 hover:ring-indigo-400"
                                title="클릭해서 바로 확대 확인"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={att.public_url}
                                  alt={att.file_name}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            ))}
                            {issue.attachments!.length > 3 && (
                              <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-600">
                                +{issue.attachments!.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: team?.color ?? "#64748b",
                              }}
                            />
                            {team?.name ?? "기타"}
                          </span>

                          <div className="flex items-center gap-2 text-slate-400">
                            {(issue.attachments?.length ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                <Paperclip className="h-3 w-3" />
                                {issue.attachments?.length}
                              </span>
                            )}
                            {(issue.comments?.length ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                <MessageSquare className="h-3 w-3" />
                                {issue.comments?.length}
                              </span>
                            )}
                          </div>
                        </div>

                        <div
                          className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="truncate text-[10px] text-slate-400">
                            {issue.assignee_name || "담당자 미지정"}
                          </span>
                          <select
                            value={issue.status}
                            onChange={(e) =>
                              updateIssue(issue.id, {
                                status: e.target.value as IssueStatus,
                              })
                            }
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600"
                          >
                            <option value="open">접수됨</option>
                            <option value="in_progress">수정중</option>
                            <option value="in_review">재검증</option>
                            <option value="resolved">해결됨</option>
                            <option value="closed">종료</option>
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
        /* 테이블 리스트 뷰 */
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="w-24 px-3 py-3">티켓 키</th>
                <th className="w-24 px-3 py-3">심각도</th>
                <th className="w-28 px-3 py-3">담당 팀</th>
                <th className="px-3 py-3">이슈 제목</th>
                <th className="w-32 px-3 py-3">상태</th>
                <th className="w-32 px-3 py-3">담당자</th>
                <th className="w-32 px-3 py-3">수정일</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredIssues.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    등록된 이슈가 없습니다.
                  </td>
                </tr>
              ) : (
                filteredIssues.map((issue) => {
                  const team = teamMap.get(issue.team_id);
                  return (
                    <tr
                      key={issue.id}
                      onClick={() => onSelectIssue(issue)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-3 py-3 font-bold text-slate-600">
                        {issue.issue_key}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                            ISSUE_SEVERITY_META[issue.severity].badgeClass
                          }`}
                        >
                          {ISSUE_SEVERITY_META[issue.severity].label}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: team?.color ?? "#64748b" }}
                          />
                          {team?.name ?? "기타"}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          {(issue.attachments?.length ?? 0) > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setQuickPreviewUrl(
                                  issue.attachments![0].public_url
                                );
                              }}
                              className="h-8 w-11 shrink-0 overflow-hidden rounded border border-slate-200 hover:ring-2 hover:ring-indigo-400"
                              title="스크린샷 바로 확대 보기"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={issue.attachments![0].public_url}
                                alt="첨부 미리보기"
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </button>
                          )}
                          <span>{issue.title}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            ISSUE_STATUS_META[issue.status].badgeClass
                          }`}
                        >
                          {ISSUE_STATUS_META[issue.status].label.split(" ")[0]}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {issue.assignee_name || "-"}
                      </td>
                      <td className="px-3 py-3 text-slate-400">
                        {formatDateTime(issue.updated_at)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 보드에서 원클릭 즉시 확대 뷰어 */}
      {quickPreviewUrl && (
        <div
          onClick={() => setQuickPreviewUrl(null)}
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 p-6 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setQuickPreviewUrl(null)}
            className="fixed top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/30"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={quickPreviewUrl}
            alt="스크린샷 빠른 확대"
            className="max-h-[88vh] max-w-full rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
