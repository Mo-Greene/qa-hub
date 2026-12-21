"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  Globe,
  Loader2,
  Play,
  XCircle,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { formatDateTime } from "@/lib/utils/format";
import type { AutomationFinding, AutomationRun } from "@/types/qa";

interface AutomationPanelProps {
  cycleId: string;
  defaultUrl: string;
  onCreateIssueFromFinding: (finding: AutomationFinding, targetUrl: string) => void;
}

export function AutomationPanel({
  cycleId,
  defaultUrl,
  onCreateIssueFromFinding,
}: AutomationPanelProps) {
  const {
    teams,
    automationRuns,
    saveAutomationRun,
    applyAutomationFindingsToCycle,
  } = useQa();

  const [targetUrl, setTargetUrl] = useState(defaultUrl);
  const [engine, setEngine] = useState<"light" | "playwright">("light");
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [applyNotice, setApplyNotice] = useState<string | null>(null);

  const cycleRuns = useMemo(
    () => automationRuns.filter((r) => r.cycle_id === cycleId),
    [automationRuns, cycleId]
  );

  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const activeRun: AutomationRun | null =
    cycleRuns.find((r) => r.id === selectedRunId) ?? cycleRuns[0] ?? null;

  const teamByCode = useMemo(
    () => new Map(teams.map((t) => [t.code, t])),
    [teams]
  );

  const handleRunScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUrl.trim()) return;
    setRunning(true);
    setErrorMsg(null);
    setApplyNotice(null);

    try {
      const res = await fetch("/api/automation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cycleId,
          targetUrl: targetUrl.trim(),
          engine,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "자동화 QA 실행에 실패했습니다.");
        return;
      }
      const saved = await saveAutomationRun(data as AutomationRun);
      setSelectedRunId(saved.id);
    } catch {
      setErrorMsg("자동화 QA API 호출 중 네트워크 오류가 발생했습니다.");
    } finally {
      setRunning(false);
    }
  };

  const handleApplyToChecklist = async () => {
    if (!activeRun) return;
    const count = await applyAutomationFindingsToCycle(
      cycleId,
      activeRun.findings
    );
    setApplyNotice(
      count > 0
        ? `자동화 규칙이 연결된 체크리스트 ${count}개 항목에 점검 결과와 증적을 자동 반영했습니다.`
        : "현재 사이클에 자동화 규칙 키가 매칭되는 체크리스트 항목이 없습니다."
    );
  };

  return (
    <div className="space-y-5">
      {/* 실행 패널 */}
      <form
        onSubmit={handleRunScan}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Bot className="h-5 w-5 text-violet-600" />
              웹서비스 자동화 QA 진단
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              대상 URL을 스캔해 HTTP 상태·속도, 보안 헤더, SEO/OG, 이미지 alt
              접근성, GA4/GTM 트래커, 깨진 링크(및 Playwright 브라우저 진단)를
              자동으로 점검합니다.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              required
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://staging.yourservice.com"
              className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-violet-500"
            />
          </div>

          <select
            value={engine}
            onChange={(e) =>
              setEngine(e.target.value as "light" | "playwright")
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-violet-500"
          >
            <option value="light">고속 웹 스캐너 (기본 · 수 초 소요)</option>
            <option value="playwright">
              Playwright 브라우저 심층 진단 (콘솔·반응형 캡처·dataLayer)
            </option>
          </select>

          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-violet-700 disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                진단 실행 중...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                자동 QA 실행
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}
      </form>

      {/* 결과 리포트 */}
      {activeRun ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-2 ${
                    activeRun.score >= 85
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : activeRun.score >= 60
                      ? "border-amber-300 bg-amber-50 text-amber-700"
                      : "border-rose-300 bg-rose-50 text-rose-700"
                  }`}
                >
                  <span className="text-xl font-extrabold">
                    {activeRun.score}
                  </span>
                  <span className="text-[10px] font-semibold">QA 점수</span>
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {activeRun.target_url}
                    </span>
                    <span className="rounded bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                      {activeRun.engine === "playwright"
                        ? "Playwright 심층"
                        : "고속 웹 스캐너"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>
                      HTTP {activeRun.summary.http_status ?? "-"} ·{" "}
                      {activeRun.summary.response_time_ms ?? "-"}ms
                    </span>
                    <span className="text-emerald-600 font-semibold">
                      통과 {activeRun.summary.passed}
                    </span>
                    <span className="text-amber-600 font-semibold">
                      주의 {activeRun.summary.warned}
                    </span>
                    <span className="text-rose-600 font-semibold">
                      실패 {activeRun.summary.failed}
                    </span>
                    <span>실행: {formatDateTime(activeRun.created_at)}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleApplyToChecklist}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <ClipboardCheck className="h-4 w-4" />
                체크리스트에 자동 반영
              </button>
            </div>

            {activeRun.summary.engine_note && (
              <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                {activeRun.summary.engine_note}
              </div>
            )}

            {applyNotice && (
              <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-medium text-indigo-800">
                {applyNotice}
              </div>
            )}

            {/* 세부 점검 결과 */}
            <div className="mt-4 space-y-2.5">
              {activeRun.findings.map((finding, idx) => {
                const team = teamByCode.get(finding.team_code);
                return (
                  <div
                    key={`${finding.rule_key}-${idx}`}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5 ${
                      finding.status === "fail"
                        ? "border-rose-200 bg-rose-50/40"
                        : finding.status === "warn"
                        ? "border-amber-200 bg-amber-50/30"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {finding.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      ) : finding.status === "warn" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                      )}

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                            {team?.name ?? finding.team_code}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {finding.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {finding.detail}
                        </p>
                        {finding.recommendation && (
                          <p className="mt-1 text-[11px] font-medium text-indigo-700">
                            권장 조치: {finding.recommendation}
                          </p>
                        )}
                      </div>
                    </div>

                    {finding.status !== "pass" && (
                      <button
                        type="button"
                        onClick={() =>
                          onCreateIssueFromFinding(finding, activeRun.target_url)
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700"
                      >
                        <Bug className="h-3.5 w-3.5" />
                        이슈 등록
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Playwright 반응형 캡처 스크린샷 */}
            {activeRun.screenshots.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-bold text-slate-800">
                  Playwright 자동 반응형 캡처
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {activeRun.screenshots.map((shot, idx) => (
                    <div
                      key={`${shot.viewport}-${idx}`}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <div className="border-b border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                        {shot.label}
                      </div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={shot.data_url}
                        alt={shot.label}
                        className="max-h-72 w-full object-contain bg-slate-100"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 이전 실행 이력 */}
          {cycleRuns.length > 1 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-bold text-slate-700">
                이전 자동화 진단 이력 ({cycleRuns.length}회)
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {cycleRuns.map((run) => (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => setSelectedRunId(run.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                      run.id === activeRun.id
                        ? "border-violet-500 bg-violet-50 font-semibold text-violet-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {formatDateTime(run.created_at)} · {run.score}점 (
                    {run.engine})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          아직 이 QA 사이클에서 자동화 진단을 실행하지 않았습니다. 상단에서 URL을
          확인하고 <strong>자동 QA 실행</strong>을 눌러보세요.
        </div>
      )}
    </div>
  );
}
