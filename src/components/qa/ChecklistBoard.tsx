"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bot,
  Bug,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { ChecklistItemDrawer } from "@/components/qa/ChecklistItemDrawer";
import {
  CHECKLIST_STATUS_META,
  ISSUE_STATUS_META,
  PRIORITY_META,
  TEAM_SIGNOFF_META,
  calculateChecklistStats,
} from "@/lib/utils/format";
import type {
  ChecklistStatus,
  Issue,
  PriorityLevel,
  QaChecklistItem,
  TeamSignoffStatus,
} from "@/types/qa";

interface ChecklistBoardProps {
  cycleId: string;
  /** 검수자 뷰에서 내 소속 팀 체크리스트만 집중 표시할 때 전달 */
  lockedTeamId?: string | null;
  teamSignoffs?: Record<string, TeamSignoffStatus>;
  onUpdateTeamSignoff?: (teamId: string, status: TeamSignoffStatus) => void;
  onCreateIssueFromItem: (item: QaChecklistItem) => void;
  onSelectIssue?: (issue: Issue) => void;
}

export function ChecklistBoard({
  cycleId,
  lockedTeamId = null,
  teamSignoffs,
  onUpdateTeamSignoff,
  onCreateIssueFromItem,
  onSelectIssue,
}: ChecklistBoardProps) {
  const {
    teams,
    user,
    checklistItems,
    issues,
    addChecklistItems,
    updateChecklistItem,
    deleteChecklistItem,
  } = useQa();

  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    lockedTeamId ?? "ALL"
  );

  useEffect(() => {
    setSelectedTeamId(lockedTeamId ?? "ALL");
  }, [lockedTeamId]);
  const [statusFilter, setStatusFilter] = useState<ChecklistStatus | "ALL">(
    "ALL"
  );
  const [search, setSearch] = useState("");
  const [detailItem, setDetailItem] = useState<QaChecklistItem | null>(null);

  // 인라인 신규 항목 추가 상태
  const [showAddRow, setShowAddRow] = useState(false);
  const [newTeamId, setNewTeamId] = useState(teams[0]?.id ?? "");
  const [newCategory, setNewCategory] = useState("기능 점검");
  const [newTitle, setNewTitle] = useState("");
  const [newCheckMethod, setNewCheckMethod] = useState("");
  const [newPriority, setNewPriority] = useState<PriorityLevel>("medium");

  const cycleItems = useMemo(
    () => checklistItems.filter((item) => item.cycle_id === cycleId),
    [checklistItems, cycleId]
  );

  const issuesByItemId = useMemo(() => {
    const map = new Map<string, Issue[]>();
    for (const issue of issues) {
      if (issue.cycle_id === cycleId && issue.checklist_item_id) {
        const list = map.get(issue.checklist_item_id) ?? [];
        list.push(issue);
        map.set(issue.checklist_item_id, list);
      }
    }
    return map;
  }, [cycleId, issues]);

  const teamMap = useMemo(
    () => new Map(teams.map((t) => [t.id, t])),
    [teams]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cycleItems.filter((item) => {
      if (selectedTeamId !== "ALL" && item.team_id !== selectedTeamId) {
        return false;
      }
      if (statusFilter !== "ALL" && item.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.evidence_note.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [cycleItems, search, selectedTeamId, statusFilter]);

  const handleAddSingleItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const targetTeam =
      selectedTeamId !== "ALL" ? selectedTeamId : newTeamId || teams[0]?.id;
    if (!targetTeam) return;

    await addChecklistItems([
      {
        cycle_id: cycleId,
        team_id: targetTeam,
        category: newCategory.trim() || "일반",
        title: newTitle.trim(),
        check_method: newCheckMethod.trim(),
        priority: newPriority,
        assignee_name: user.full_name,
      },
    ]);
    setNewTitle("");
    setNewCheckMethod("");
    setShowAddRow(false);
  };

  return (
    <div className="space-y-4">
      {/* 로그인한 팀 전용 헤더 바 */}
      {lockedTeamId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-200 bg-white px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor: teamMap.get(lockedTeamId)?.color ?? "#6366f1",
              }}
            />
            <span className="font-bold text-zinc-900">
              {teamMap.get(lockedTeamId)?.name ?? "내 팀"} 체크리스트
            </span>
            <span className="text-zinc-400">
              ({filteredItems.length}개 항목)
            </span>
          </div>
        </div>
      ) : (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTeamId("ALL")}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              selectedTeamId === "ALL"
                ? "border-zinc-900 bg-zinc-100 text-zinc-900"
                : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            전체 ({cycleItems.length})
          </button>
          {teams.map((team) => {
            const tItems = cycleItems.filter((i) => i.team_id === team.id);
            const stats = calculateChecklistStats(tItems);
            const signoff: TeamSignoffStatus =
              teamSignoffs?.[team.id] ?? "pending";
            const active = selectedTeamId === team.id;
            const signoffIcon =
              signoff === "approved"
                ? "✓"
                : signoff === "rejected"
                ? "!"
                : signoff === "in_progress"
                ? "●"
                : "";

            return (
              <button
                key={team.id}
                type="button"
                onClick={() => setSelectedTeamId(team.id)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-zinc-900 bg-zinc-100 text-zinc-900"
                    : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: team.color }}
                />
                {team.name}
                <span className="text-[11px] opacity-75">
                  {stats.pass}/{stats.effectiveTotal}
                </span>
                {signoffIcon && (
                  <span
                    className={`rounded px-1 text-[10px] font-bold ${
                      signoff === "approved"
                        ? "bg-emerald-100 text-emerald-700"
                        : signoff === "rejected"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                    title={`팀 검수 상태: ${TEAM_SIGNOFF_META[signoff].label}`}
                  >
                    {signoffIcon}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 특정 팀을 선택했을 때만 해당 팀 검수 상태(Sign-off) 전환 표시 */}
        {selectedTeamId !== "ALL" && onUpdateTeamSignoff && (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1">
            <span className="text-[11px] font-semibold text-zinc-600">
              {teamMap.get(selectedTeamId)?.name} 검수:
            </span>
            <select
              value={teamSignoffs?.[selectedTeamId] ?? "pending"}
              onChange={(e) =>
                onUpdateTeamSignoff(
                  selectedTeamId,
                  e.target.value as TeamSignoffStatus
                )
              }
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold outline-none ${
                TEAM_SIGNOFF_META[teamSignoffs?.[selectedTeamId] ?? "pending"]
                  .badgeClass
              }`}
            >
              <option value="pending">대기</option>
              <option value="in_progress">QA 진행중</option>
              <option value="approved">검수 완료 (Sign-off)</option>
              <option value="rejected">이슈/반려</option>
            </select>
          </div>
        )}
      </div>
      )}

      {/* 툴바: 검색, 상태 필터, 항목 추가 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="점검 항목 또는 증적 검색..."
              className="w-56 rounded-lg border border-zinc-200 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-zinc-900"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ChecklistStatus | "ALL")
            }
            className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-700 outline-none focus:border-zinc-900"
          >
            <option value="ALL">모든 상태</option>
            <option value="todo">대기</option>
            <option value="in_progress">진행중</option>
            <option value="pass">통과 (PASS)</option>
            <option value="fail">실패 (FAIL)</option>
            <option value="blocked">보류</option>
            <option value="na">해당없음</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddRow((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" />
            항목 추가
          </button>
        </div>
      </div>

      {/* 빠른 항목 추가 폼 */}
      {showAddRow && (
        <form
          onSubmit={handleAddSingleItem}
          className="grid grid-cols-1 gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-12"
        >
          <select
            value={selectedTeamId !== "ALL" ? selectedTeamId : newTeamId}
            onChange={(e) => setNewTeamId(e.target.value)}
            disabled={selectedTeamId !== "ALL"}
            className="sm:col-span-2 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs disabled:bg-zinc-100 disabled:text-zinc-500"
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="카테고리"
            className="sm:col-span-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
          />
          <input
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="점검 항목 제목"
            className="sm:col-span-5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
          />
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
            className="sm:col-span-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs"
          >
            <option value="critical">최우선</option>
            <option value="high">높음</option>
            <option value="medium">보통</option>
            <option value="low">낮음</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            추가 저장
          </button>
          <input
            value={newCheckMethod}
            onChange={(e) => setNewCheckMethod(e.target.value)}
            placeholder="(선택) 확인 방법 / 통과 기준"
            className="sm:col-span-12 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
          />
        </form>
      )}

      {/* 시트 스타일 실행 테이블 */}
      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white ">
        <table className="min-w-full divide-y divide-zinc-200 text-left text-xs">
          <thead className="bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="w-24 whitespace-nowrap px-3 py-3">팀</th>
              <th className="w-28 whitespace-nowrap px-3 py-3">카테고리</th>
              <th className="min-w-[240px] px-3 py-3">QA 점검 항목</th>
              <th className="w-32 min-w-[128px] whitespace-nowrap px-3 py-3">상태</th>
              <th className="w-32 whitespace-nowrap px-3 py-3">담당자</th>
              <th className="min-w-[190px] px-3 py-3">증적 / 확인 메모</th>
              <th className="w-36 whitespace-nowrap px-3 py-3 text-right">이슈 연동</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filteredItems.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-10 text-center text-xs text-zinc-400"
                >
                  표시할 항목이 없습니다.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => {
                const team = teamMap.get(item.team_id);
                const statusMeta = CHECKLIST_STATUS_META[item.status];
                const linkedIssues = issuesByItemId.get(item.id) ?? [];
                return (
                  <tr
                    key={item.id}
                    className={`transition hover:bg-zinc-50/70 ${
                      item.status === "fail" ? "bg-rose-50/30" : ""
                    }`}
                  >
                    <td className="px-3 py-3 align-top">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-zinc-700"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: team?.color ?? "#64748b" }}
                        />
                        {team?.name ?? "기타"}
                      </span>
                    </td>

                    <td className="px-3 py-3 align-top">
                      <div className="font-medium text-zinc-700">
                        {item.category}
                      </div>
                      <span
                        className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          PRIORITY_META[item.priority].badgeClass
                        }`}
                      >
                        {PRIORITY_META[item.priority].label}
                      </span>
                    </td>

                    <td className="px-3 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="text-left font-semibold text-zinc-900 hover:text-zinc-900 hover:underline"
                          title="상세 기준 수정 및 증적 스크린샷 첨부"
                        >
                          {item.title}
                        </button>
                        {(item.evidence_images?.length ?? 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700"
                            title="첨부된 증적 스크린샷 보기"
                          >
                            <ImageIcon className="h-2.5 w-2.5" />
                            {item.evidence_images?.length}
                          </button>
                        )}
                        {item.ai_generated && (
                          <span className="inline-flex items-center rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                            AI
                          </span>
                        )}
                        {item.automation_rule_key && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                            <Bot className="h-2.5 w-2.5" />
                            자동
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                          {item.description}
                        </p>
                      )}
                      {item.check_method && (
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          방법: {item.check_method}
                        </p>
                      )}
                      {linkedIssues.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {linkedIssues.map((linked) => (
                            <button
                              key={linked.id}
                              type="button"
                              onClick={() => onSelectIssue?.(linked)}
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition hover:opacity-80 ${
                                ISSUE_STATUS_META[linked.status].badgeClass
                              }`}
                              title={`${linked.issue_key}: ${linked.title}`}
                            >
                              <Bug className="h-2.5 w-2.5" />
                              {linked.issue_key}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 align-top">
                      <select
                        aria-label={`${item.title} 상태`}
                        value={item.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as ChecklistStatus;
                          updateChecklistItem(item.id, {
                            status: nextStatus,
                            assignee_name: item.assignee_name || user.full_name,
                          });
                        }}
                        className={`w-full min-w-[116px] rounded-lg border px-2 py-1 text-xs font-semibold outline-none ${statusMeta.badgeClass}`}
                      >
                        <option value="todo">대기</option>
                        <option value="in_progress">진행중</option>
                        <option value="pass">통과 (PASS)</option>
                        <option value="fail">실패 (FAIL)</option>
                        <option value="blocked">보류</option>
                        <option value="na">해당없음</option>
                      </select>
                    </td>

                    <td className="px-3 py-3 align-top">
                      <input
                        key={`assignee-${item.id}-${item.assignee_name}`}
                        defaultValue={item.assignee_name}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                            e.currentTarget.blur();
                          }
                        }}
                        onBlur={(e) => {
                          if (e.target.value !== item.assignee_name) {
                            updateChecklistItem(item.id, {
                              assignee_name: e.target.value,
                            });
                          }
                        }}
                        placeholder="담당자 입력"
                        className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs text-zinc-700 outline-none hover:border-zinc-200 focus:border-zinc-900 focus:bg-white"
                      />
                    </td>

                    <td className="px-3 py-3 align-top">
                      <input
                        key={`note-${item.id}-${item.evidence_note}`}
                        defaultValue={item.evidence_note}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                            e.currentTarget.blur();
                          }
                        }}
                        onBlur={(e) => {
                          if (e.target.value !== item.evidence_note) {
                            updateChecklistItem(item.id, {
                              evidence_note: e.target.value,
                            });
                          }
                        }}
                        placeholder="확인 메모 입력"
                        className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs text-zinc-700 outline-none hover:border-zinc-200 focus:border-zinc-900 focus:bg-white"
                      />
                    </td>

                    <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onCreateIssueFromItem(item)}
                          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            item.status === "fail"
                              ? "bg-rose-600 text-white hover:bg-rose-700"
                              : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
                          }`}
                          title="이 항목으로 버그/이슈 티켓 생성"
                        >
                          <Bug className="h-3 w-3 shrink-0" />
                          이슈 등록
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm("이 체크리스트 항목을 삭제할까요?")) {
                              deleteChecklistItem(item.id);
                            }
                          }}
                          className="rounded-lg p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                          title="항목 삭제"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ChecklistItemDrawer
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onCreateIssueFromItem={onCreateIssueFromItem}
      />
    </div>
  );
}
