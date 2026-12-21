"use client";

import React, { useState } from "react";
import { Bot, Plus, Trash2, Users } from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { PRIORITY_META } from "@/lib/utils/format";
import type { PriorityLevel } from "@/types/qa";

const AUTOMATION_RULES = [
  { key: "", label: "수동 점검 전용" },
  { key: "http_status_speed", label: "자동: HTTP 상태 및 응답 속도" },
  { key: "security_headers", label: "자동: 필수 HTTP 보안 헤더" },
  { key: "seo_meta_tags", label: "자동: SEO / Open Graph 메타태그" },
  { key: "image_alt_accessibility", label: "자동: 이미지 alt 접근성" },
  { key: "analytics_trackers", label: "자동: GA4 / GTM 트래커 탐지" },
  { key: "broken_links", label: "자동: 페이지 내 깨진 링크" },
  { key: "console_network_errors", label: "자동(Playwright): 콘솔·네트워크 에러" },
  { key: "responsive_viewport", label: "자동(Playwright): 반응형 뷰포트 캡처" },
  { key: "datalayer_events", label: "자동(Playwright): dataLayer 이벤트" },
];

export default function TemplatesPage() {
  const {
    currentTeam,
    isDevAdmin,
    teams,
    templates,
    createTemplate,
    deleteTemplate,
    createTeam,
  } = useQa();
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    currentTeam?.id ?? teams[0]?.id ?? ""
  );

  // 새 템플릿 폼
  const [category, setCategory] = useState("기능 점검");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [checkMethod, setCheckMethod] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [automationRuleKey, setAutomationRuleKey] = useState("");

  // 새 팀 추가 폼 (개발팀 전체 관리자 전용)
  const [showTeamForm, setShowTeamForm] = useState(false);
  const [teamCode, setTeamCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamColor, setTeamColor] = useState("#0EA5E9");
  const [teamDesc, setTeamDesc] = useState("");

  const effectiveTeamId = isDevAdmin
    ? teams.some((t) => t.id === selectedTeamId)
      ? selectedTeamId
      : teams[0]?.id ?? ""
    : currentTeam?.id ?? "";

  const activeTeam = teams.find((t) => t.id === effectiveTeamId) ?? currentTeam;
  const filteredTemplates = templates.filter(
    (t) => t.team_id === effectiveTeamId
  );

  const handleAddTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveTeamId || !title.trim()) return;
    await createTemplate({
      team_id: effectiveTeamId,
      category,
      title,
      description,
      check_method: checkMethod,
      priority,
      is_automatable: Boolean(automationRuleKey),
      automation_rule_key: automationRuleKey || null,
    });
    setTitle("");
    setDescription("");
    setCheckMethod("");
    setAutomationRuleKey("");
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || !teamCode.trim()) return;
    const created = await createTeam({
      code: teamCode,
      name: teamName,
      color: teamColor,
      description: teamDesc,
    });
    setSelectedTeamId(created.id);
    setShowTeamForm(false);
    setTeamCode("");
    setTeamName("");
    setTeamDesc("");
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
            {activeTeam && (
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: activeTeam.color }}
              />
            )}
            {isDevAdmin
              ? "전체 팀 표준 QA 체크리스트 템플릿 관리"
              : activeTeam
              ? `${activeTeam.name} 표준 QA 체크리스트 템플릿`
              : "표준 QA 체크리스트 템플릿"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isDevAdmin
              ? "개발팀 관리 권한으로 모든 직군의 표준 QA 체크리스트 템플릿과 팀 구성을 통합 관리합니다."
              : `${activeTeam?.name ?? "우리 팀"}에서 새 QA 이슈를 등록할 때 자동으로 적용되는 표준 점검 항목을 관리합니다.`}
          </p>
        </div>

        {isDevAdmin && (
          <button
            type="button"
            onClick={() => setShowTeamForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-4 w-4 text-indigo-600" />
            직군(팀) 추가
          </button>
        )}
      </div>

      {isDevAdmin && showTeamForm && (
        <form
          onSubmit={handleAddTeam}
          className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4"
        >
          <div className="text-xs font-bold text-indigo-900">
            새 QA 참여 직군(팀) 추가
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-5">
            <input
              required
              value={teamCode}
              onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
              placeholder="코드 (예: SEC)"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            <input
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="팀명 (예: 보안팀)"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            <input
              value={teamDesc}
              onChange={(e) => setTeamDesc(e.target.value)}
              placeholder="담당 QA 영역 설명"
              className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={teamColor}
                onChange={(e) => setTeamColor(e.target.value)}
                className="h-9 w-10 cursor-pointer rounded border border-slate-200 bg-white p-1"
              />
              <button
                type="submit"
                className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                추가
              </button>
            </div>
          </div>
        </form>
      )}

      {isDevAdmin && (
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {teams.map((team) => {
            const count = templates.filter((t) => t.team_id === team.id).length;
            const active = team.id === effectiveTeamId;
            return (
              <button
                key={team.id}
                type="button"
                onClick={() => setSelectedTeamId(team.id)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700 shadow-xs"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: team.color }}
                />
                {team.name}
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeTeam && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* 좌측 2/3: 표준 체크리스트 목록 */}
          <div className="space-y-3 lg:col-span-2">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <strong className="text-slate-900">{activeTeam.name}</strong>:{" "}
              {activeTeam.description || "표준 QA 점검 항목 목록입니다."}
            </div>

            {filteredTemplates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                이 팀에 등록된 표준 템플릿이 없습니다. 우측 폼에서 첫 표준 점검
                항목을 추가하세요.
              </div>
            ) : (
              filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {tpl.category}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            PRIORITY_META[tpl.priority].badgeClass
                          }`}
                        >
                          {PRIORITY_META[tpl.priority].label}
                        </span>
                        {tpl.is_automatable && (
                          <span className="inline-flex items-center gap-1 rounded bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                            <Bot className="h-3 w-3" />
                            자동화 연계
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {tpl.title}
                      </h3>
                      {tpl.description && (
                        <p className="text-xs text-slate-600">
                          {tpl.description}
                        </p>
                      )}
                      {tpl.check_method && (
                        <p className="text-[11px] text-slate-400">
                          점검 방법: {tpl.check_method}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteTemplate(tpl.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="템플릿 삭제"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* 우측 1/3: 표준 항목 추가 폼 */}
          <form
            onSubmit={handleAddTemplate}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Plus className="h-4 w-4 text-indigo-600" />
              {activeTeam.name} 표준 항목 추가
            </h3>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  카테고리
                </label>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="예: 크로스브라우징, 보안, 트래킹"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  점검 항목 제목 *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 결제 완료 페이지에서 GA4 purchase 이벤트 전송 확인"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  상세 기준
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="통과/실패 판단 기준을 구체적으로 작성하세요."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  점검 방법
                </label>
                <input
                  value={checkMethod}
                  onChange={(e) => setCheckMethod(e.target.value)}
                  placeholder="예: Chrome DevTools Network / GTM Preview"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    우선순위
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as PriorityLevel)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="critical">최우선</option>
                    <option value="high">높음</option>
                    <option value="medium">보통</option>
                    <option value="low">낮음</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    자동화 규칙 연결
                  </label>
                  <select
                    value={automationRuleKey}
                    onChange={(e) => setAutomationRuleKey(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    {AUTOMATION_RULES.map((rule) => (
                      <option key={rule.key} value={rule.key}>
                        {rule.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 w-full rounded-lg bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                표준 템플릿 저장
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
