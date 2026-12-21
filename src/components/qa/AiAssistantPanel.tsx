"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  FileText,
  Loader2,
  PlusCircle,
  Sparkles,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { PRIORITY_META, calculateChecklistStats } from "@/lib/utils/format";
import type { PriorityLevel, Project, QaCycle } from "@/types/qa";

interface GeneratedChecklistDraft {
  team_code: string;
  category: string;
  title: string;
  description: string;
  check_method: string;
  priority: PriorityLevel;
}

interface AiAssistantPanelProps {
  project: Project;
  cycle: QaCycle;
}

export function AiAssistantPanel({ project, cycle }: AiAssistantPanelProps) {
  const {
    teams,
    checklistItems,
    issues,
    automationRuns,
    addChecklistItems,
    updateCycle,
  } = useQa();

  const [featureSpec, setFeatureSpec] = useState("");
  const [generatingList, setGeneratingList] = useState(false);
  const [generatedItems, setGeneratedItems] = useState<
    GeneratedChecklistDraft[]
  >([]);
  const [listNotice, setListNotice] = useState<string | null>(null);

  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportText, setReportText] = useState(cycle.ai_summary || "");
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const teamByCode = useMemo(
    () => new Map(teams.map((t) => [t.code, t])),
    [teams]
  );
  const teamById = useMemo(
    () => new Map(teams.map((t) => [t.id, t])),
    [teams]
  );

  const handleGenerateChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!featureSpec.trim()) return;
    setGeneratingList(true);
    setListNotice(null);

    try {
      const res = await fetch("/api/ai/generate-checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUrl: cycle.target_url,
          featureSpec,
          teams: teams.map((t) => ({ code: t.code, name: t.name })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setListNotice(data.error || "AI 체크리스트 생성에 실패했습니다.");
        return;
      }
      setGeneratedItems(data.items ?? []);
      setListNotice(
        data.source === "gemini"
          ? `Gemini AI가 5개 직군 관점의 맞춤형 체크리스트 ${data.items.length}건을 생성했습니다.`
          : `GEMINI_API_KEY가 미설정되어 기본 직군 템플릿 로직으로 ${data.items.length}건을 제안했습니다. (.env.local에 키를 입력하면 AI 정밀 분석이 활성화됩니다)`
      );
    } catch {
      setListNotice("AI 체크리스트 생성 API 호출 중 오류가 발생했습니다.");
    } finally {
      setGeneratingList(false);
    }
  };

  const handleInsertGeneratedItems = async () => {
    if (generatedItems.length === 0) return;
    const fallbackTeamId = teams[0]?.id;
    if (!fallbackTeamId) return;

    await addChecklistItems(
      generatedItems.map((item) => ({
        cycle_id: cycle.id,
        team_id: teamByCode.get(item.team_code)?.id ?? fallbackTeamId,
        category: item.category,
        title: item.title,
        description: item.description,
        check_method: item.check_method,
        priority: item.priority,
        ai_generated: true,
      }))
    );
    setListNotice(
      `${generatedItems.length}개 항목을 현재 QA 사이클 체크리스트에 추가했습니다!`
    );
    setGeneratedItems([]);
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    setReportNotice(null);

    const cycleItems = checklistItems.filter((i) => i.cycle_id === cycle.id);
    const stats = calculateChecklistStats(cycleItems);
    const teamBreakdown = teams
      .map((team) => {
        const tItems = cycleItems.filter((i) => i.team_id === team.id);
        const tStats = calculateChecklistStats(tItems);
        return {
          teamName: team.name,
          total: tStats.total,
          pass: tStats.pass,
          fail: tStats.fail,
        };
      })
      .filter((t) => t.total > 0);

    const openIssues = issues
      .filter(
        (i) =>
          i.cycle_id === cycle.id &&
          i.status !== "resolved" &&
          i.status !== "closed"
      )
      .map((i) => ({
        issue_key: i.issue_key,
        title: i.title,
        severity: i.severity,
        status: i.status,
        teamName: teamById.get(i.team_id)?.name ?? "기타",
      }));

    const latestRun = automationRuns.find((r) => r.cycle_id === cycle.id);

    try {
      const res = await fetch("/api/ai/cycle-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: project.name,
          cycleTitle: cycle.title,
          releaseVersion: cycle.release_version,
          targetUrl: cycle.target_url,
          stats: {
            total: stats.total,
            pass: stats.pass,
            fail: stats.fail,
            blocked: stats.blocked,
            passRate: stats.passRate,
          },
          teamBreakdown,
          openIssues,
          latestAutomationScore: latestRun?.score ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReportNotice(data.error || "리포트 생성에 실패했습니다.");
        return;
      }
      setReportText(data.report || "");
      await updateCycle(cycle.id, { ai_summary: data.report || "" });
      setReportNotice(
        data.source === "gemini"
          ? "Gemini AI가 릴리즈 QA 요약 리포트를 생성하고 사이클에 저장했습니다."
          : "현재 QA 지표를 집계해 배포 Go/No-Go 요약 리포트를 작성 및 저장했습니다."
      );
    } catch {
      setReportNotice("리포트 생성 요청 중 오류가 발생했습니다.");
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleCopyReport = async () => {
    if (!reportText) return;
    await navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 좌측: AI 직군별 체크리스트 자동 생성기 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Sparkles className="h-5 w-5 text-indigo-600" />
          AI 팀별 QA 체크리스트 생성기
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          이번 배포의 기획 요약, PR 변경사항, 신규 화면 설명을 붙여넣으면
          UI/UX · 개발 · 데이터분석 · 데이터엔지니어링 · 사업관리 관점의 맞춤형
          테스트 케이스를 자동 생성합니다.
        </p>

        <form onSubmit={handleGenerateChecklist} className="mt-4 space-y-3">
          <textarea
            required
            rows={5}
            value={featureSpec}
            onChange={(e) => setFeatureSpec(e.target.value)}
            placeholder="예: 결제 페이지에 카카오페이/네이버페이 간편결제 옵션을 추가했습니다. 쿠폰 적용 시 최종 금액이 실시간 재계산되며, 결제 시작/완료 시 GA4 begin_checkout 및 purchase 이벤트가 발송되어야 합니다."
            className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={generatingList}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {generatingList ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                AI가 직군별 체크리스트를 설계 중...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                팀별 맞춤형 QA 체크리스트 생성
              </>
            )}
          </button>
        </form>

        {listNotice && (
          <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-800">
            {listNotice}
          </div>
        )}

        {generatedItems.length > 0 && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                생성된 제안 항목 ({generatedItems.length}건)
              </span>
              <button
                type="button"
                onClick={handleInsertGeneratedItems}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                현재 사이클에 모두 추가
              </button>
            </div>

            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {generatedItems.map((item, idx) => {
                const team = teamByCode.get(item.team_code);
                return (
                  <div
                    key={`${item.team_code}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200">
                        {team?.name ?? item.team_code}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {item.category}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          PRIORITY_META[item.priority]?.badgeClass ??
                          PRIORITY_META.medium.badgeClass
                        }`}
                      >
                        {PRIORITY_META[item.priority]?.label ?? "보통"}
                      </span>
                    </div>
                    <div className="mt-1 font-bold text-slate-900">
                      {item.title}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 우측: AI 릴리즈 QA 요약 & Go/No-Go 리포트 */}
      <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileText className="h-5 w-5 text-emerald-600" />
              릴리즈 QA 결과 리포트 (Go / No-Go)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              현재 사이클의 팀별 통과율, 자동화 점수, 미해결 이슈를 종합해
              슬랙/노션/경영진 공유용 QA 완료 리포트를 생성합니다.
            </p>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={generatingReport}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {generatingReport ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                리포트 집계 및 작성 중...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                AI QA 리포트 생성 및 저장
              </>
            )}
          </button>

          {reportText && (
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  복사됨
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  복사
                </>
              )}
            </button>
          )}
        </div>

        {reportNotice && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            {reportNotice}
          </div>
        )}

        <div className="mt-4 flex-1">
          {reportText ? (
            <textarea
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              onBlur={() => updateCycle(cycle.id, { ai_summary: reportText })}
              rows={15}
              className="h-full min-h-[280px] w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
            />
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
              상단의 <strong>AI QA 리포트 생성 및 저장</strong> 버튼을 누르면
              현재 QA 진행 현황을 바탕으로 배포 가능 여부 리포트가 작성됩니다.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
