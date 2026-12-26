"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Globe,
  Pencil,
  Plus,
  Search,
  Siren,
  Trash2,
  X,
} from "lucide-react";
import { useQa, type CreateIncidentLogInput } from "@/lib/data/QaContext";
import {
  INCIDENT_DETECTION_META,
  INCIDENT_STATUS_META,
  PREVENTION_STATUS_META,
  calculateDowntimeMinutes,
  toSafeHttpUrl,
} from "@/lib/utils/format";
import type {
  IncidentDetectionChannel,
  IncidentDetectionType,
  IncidentLog,
  IncidentStatus,
} from "@/types/qa";

const DETECTION_CHANNELS: IncidentDetectionChannel[] = [
  "기관 연락",
  "사용자 신고",
  "모니터링 알람",
  "내부 점검",
  "기타",
];

function nowLocalInputValue(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatIncidentTime(raw?: string | null): string {
  if (!raw) return "-";
  return raw.replace("T", " ").slice(0, 16);
}

function toDatetimeInput(raw?: string | null): string {
  if (!raw) return "";
  return raw.trim().replace(" ", "T").slice(0, 16);
}

function escapeCsvCell(value: string | number): string {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function IncidentsPage() {
  const {
    user,
    incidentPlatforms,
    incidentLogs,
    createIncidentPlatform,
    updateIncidentPlatform,
    deleteIncidentPlatform,
    createIncidentLog,
    updateIncidentLog,
    deleteIncidentLog,
  } = useQa();

  // "SUMMARY" = 전체 요약 + 전사이트 로그, 그 외 = 특정 플랫폼 ID 탭
  const [selectedTab, setSelectedTab] = useState<string>("SUMMARY");
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | "ALL">("ALL");
  const [detectionFilter, setDetectionFilter] = useState<
    IncidentDetectionType | "ALL"
  >("ALL");

  // 플랫폼 관리 모달 (추가·수정·삭제)
  const [showPlatformModal, setShowPlatformModal] = useState(false);
  const [newPlatformName, setNewPlatformName] = useState("");
  const [newPlatformUrl, setNewPlatformUrl] = useState("https://");
  const [editingPlatformId, setEditingPlatformId] = useState<string | null>(null);
  const [editPlatformName, setEditPlatformName] = useState("");
  const [editPlatformUrl, setEditPlatformUrl] = useState("");
  const [platformError, setPlatformError] = useState<string | null>(null);

  // 장애 로그 등록/수정 모달
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<IncidentLog | null>(null);
  const [form, setForm] = useState<CreateIncidentLogInput>({
    platform_id: "",
    occurred_at: nowLocalInputValue(),
    detected_at: nowLocalInputValue(),
    detection_type: "external",
    detection_channel: "기관 연락",
    detector_name: "",
    target_system: "",
    symptom: "",
    root_cause: "",
    resolution_action: "",
    resolver_name: "",
    resolved_at: "",
    status: "received",
    prevention_action: "",
    prevention_owner: "",
    prevention_due_date: "",
    prevention_status: "not_started",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!logModalOpen && !showPlatformModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (logModalOpen) setLogModalOpen(false);
      else if (showPlatformModal) setShowPlatformModal(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [logModalOpen, showPlatformModal]);

  const platformMap = useMemo(
    () => new Map(incidentPlatforms.map((p) => [p.id, p])),
    [incidentPlatforms]
  );

  const activePlatform =
    selectedTab !== "SUMMARY" ? platformMap.get(selectedTab) ?? null : null;

  // 플랫폼별 요약 통계 (구글 시트 '요약' 탭과 동일한 집계 기준)
  const summaryRows = useMemo(() => {
    return incidentPlatforms.map((platform) => {
      const logs = incidentLogs.filter((l) => l.platform_id === platform.id);
      const externalCount = logs.filter(
        (l) => l.detection_type === "external"
      ).length;
      const internalCount = logs.filter(
        (l) => l.detection_type === "internal"
      ).length;
      const typedTotal = externalCount + internalCount;
      const externalRatio =
        typedTotal > 0 ? Math.round((externalCount / typedTotal) * 100) : null;
      const openCount = logs.filter(
        (l) => l.status === "received" || l.status === "in_progress"
      ).length;
      const latestOccurred =
        logs
          .map((l) => l.occurred_at)
          .filter(Boolean)
          .sort()
          .reverse()[0] ?? "";

      return {
        platform,
        total: logs.length,
        externalCount,
        internalCount,
        externalRatio,
        openCount,
        latestOccurred,
      };
    });
  }, [incidentLogs, incidentPlatforms]);

  const totals = useMemo(() => {
    const total = summaryRows.reduce((s, r) => s + r.total, 0);
    const externalCount = summaryRows.reduce((s, r) => s + r.externalCount, 0);
    const internalCount = summaryRows.reduce((s, r) => s + r.internalCount, 0);
    const typedTotal = externalCount + internalCount;
    const externalRatio =
      typedTotal > 0 ? Math.round((externalCount / typedTotal) * 100) : null;
    const openCount = summaryRows.reduce((s, r) => s + r.openCount, 0);
    const latestOccurred =
      summaryRows
        .map((r) => r.latestOccurred)
        .filter(Boolean)
        .sort()
        .reverse()[0] ?? "";

    return {
      total,
      externalCount,
      internalCount,
      externalRatio,
      openCount,
      latestOccurred,
    };
  }, [summaryRows]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidentLogs
      .filter((log) => {
        if (selectedTab !== "SUMMARY" && log.platform_id !== selectedTab) {
          return false;
        }
        if (statusFilter !== "ALL" && log.status !== statusFilter) return false;
        if (
          detectionFilter !== "ALL" &&
          log.detection_type !== detectionFilter
        ) {
          return false;
        }
        if (q) {
          const platName = platformMap.get(log.platform_id)?.name ?? "";
          const haystack = [
            platName,
            log.target_system,
            log.symptom,
            log.root_cause,
            log.resolution_action,
            log.detector_name,
            log.resolver_name,
            log.prevention_action,
            log.notes,
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.occurred_at || b.created_at).localeCompare(
          a.occurred_at || a.created_at
        )
      );
  }, [
    detectionFilter,
    incidentLogs,
    platformMap,
    search,
    selectedTab,
    statusFilter,
  ]);

  const openNewLogModal = (defaultPlatformId?: string) => {
    if (incidentPlatforms.length === 0) {
      setPlatformError("장애 일지를 기록하려면 먼저 대상 플랫폼을 1개 이상 추가해 주세요.");
      setShowPlatformModal(true);
      return;
    }
    setEditingLog(null);
    setFormError(null);
    const nowStr = nowLocalInputValue();
    setForm({
      platform_id:
        defaultPlatformId ||
        (selectedTab !== "SUMMARY"
          ? selectedTab
          : incidentPlatforms[0]?.id ?? ""),
      occurred_at: nowStr,
      detected_at: nowStr,
      detection_type: "external",
      detection_channel: "기관 연락",
      detector_name: "",
      target_system: "",
      symptom: "",
      root_cause: "",
      resolution_action: "",
      resolver_name: user.full_name,
      resolved_at: "",
      status: "received",
      prevention_action: "",
      prevention_owner: "",
      prevention_due_date: "",
      prevention_status: "not_started",
      notes: "",
    });
    setLogModalOpen(true);
  };

  const openEditLogModal = (log: IncidentLog) => {
    setEditingLog(log);
    setFormError(null);
    setForm({
      platform_id: log.platform_id,
      occurred_at: toDatetimeInput(log.occurred_at),
      detected_at: toDatetimeInput(log.detected_at),
      detection_type: log.detection_type,
      detection_channel: log.detection_channel,
      detector_name: log.detector_name,
      target_system: log.target_system,
      symptom: log.symptom,
      root_cause: log.root_cause,
      resolution_action: log.resolution_action,
      resolver_name: log.resolver_name,
      resolved_at: toDatetimeInput(log.resolved_at),
      status: log.status,
      prevention_action: log.prevention_action,
      prevention_owner: log.prevention_owner,
      prevention_due_date: log.prevention_due_date,
      prevention_status: log.prevention_status,
      notes: log.notes,
    });
    setLogModalOpen(true);
  };

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.platform_id || !form.symptom.trim()) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const normalized: CreateIncidentLogInput = {
        ...form,
        occurred_at: formatIncidentTime(form.occurred_at),
        detected_at: form.detected_at ? formatIncidentTime(form.detected_at) : "",
        resolved_at: form.resolved_at ? formatIncidentTime(form.resolved_at) : "",
      };
      if (editingLog) {
        await updateIncidentLog(editingLog.id, normalized);
      } else {
        await createIncidentLog(normalized);
      }
      setLogModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "장애 일지 저장 중 오류가 발생했습니다."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlatformName.trim()) return;
    setPlatformError(null);
    try {
      await createIncidentPlatform({
        name: newPlatformName,
        service_url: newPlatformUrl === "https://" ? "" : newPlatformUrl,
      });
      setNewPlatformName("");
      setNewPlatformUrl("https://");
    } catch (err) {
      setPlatformError(
        err instanceof Error
          ? err.message
          : "플랫폼 추가 중 오류가 발생했습니다. 이름 중복을 확인해 주세요."
      );
    }
  };

  const handleSavePlatformEdit = async (platformId: string) => {
    if (!editPlatformName.trim()) return;
    setPlatformError(null);
    try {
      await updateIncidentPlatform(platformId, {
        name: editPlatformName,
        service_url: editPlatformUrl === "https://" ? "" : editPlatformUrl,
      });
      setEditingPlatformId(null);
    } catch (err) {
      setPlatformError(
        err instanceof Error
          ? err.message
          : "플랫폼 수정 중 오류가 발생했습니다."
      );
    }
  };

  const handleDeletePlatform = async (platformId: string, name: string) => {
    const count = incidentLogs.filter((l) => l.platform_id === platformId).length;
    const message =
      count > 0
        ? `'${name}' 플랫폼과 연결된 장애 기록 ${count}건이 함께 삭제됩니다. 계속할까요?`
        : `'${name}' 플랫폼을 삭제할까요?`;
    if (!window.confirm(message)) return;
    setPlatformError(null);
    try {
      await deleteIncidentPlatform(platformId);
      if (selectedTab === platformId) setSelectedTab("SUMMARY");
      if (editingPlatformId === platformId) setEditingPlatformId(null);
    } catch (err) {
      setPlatformError(
        err instanceof Error
          ? err.message
          : "플랫폼 삭제 중 오류가 발생했습니다."
      );
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "No",
      "플랫폼",
      "발생일시",
      "확인일시",
      "확인구분",
      "발견경로",
      "발견자",
      "대상 시스템/서비스",
      "장애내용",
      "원인",
      "조치내용",
      "조치자",
      "조치완료일시",
      "장애시간(분)",
      "상태",
      "재발방지 조치",
      "재발방지 담당자",
      "재발방지 완료기한",
      "이행여부",
      "비고",
    ];
    const rows = filteredLogs.map((log, idx) => {
      const downtime = calculateDowntimeMinutes(log.occurred_at, log.resolved_at);
      return [
        filteredLogs.length - idx,
        platformMap.get(log.platform_id)?.name ?? "",
        log.occurred_at,
        log.detected_at,
        INCIDENT_DETECTION_META[log.detection_type]?.label ?? "",
        log.detection_channel,
        log.detector_name,
        log.target_system,
        log.symptom,
        log.root_cause,
        log.resolution_action,
        log.resolver_name,
        log.resolved_at,
        downtime ?? "",
        INCIDENT_STATUS_META[log.status].label,
        log.prevention_action,
        log.prevention_owner,
        log.prevention_due_date,
        PREVENTION_STATUS_META[log.prevention_status].label,
        log.notes,
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csv = "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `플랫폼_장애일지_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const previewDowntime = calculateDowntimeMinutes(
    form.occurred_at,
    form.resolved_at
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* 상단 헤더 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-zinc-950">
              <Siren className="h-5 w-5 text-rose-600" />
              사이트 장애일지
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            플랫폼별 장애 발생 및 조치 이력을 기록합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV 내보내기
          </button>
          <button
            type="button"
            onClick={() => {
              setPlatformError(null);
              setShowPlatformModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <Globe className="h-3.5 w-3.5 text-zinc-900" />
            플랫폼 관리
          </button>
          <button
            type="button"
            onClick={() => openNewLogModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
          >
            <Plus className="h-4 w-4" />
            장애 일지 기록
          </button>
        </div>
      </div>

      {/* 플랫폼 탭 바 */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-200 pb-3">
        <button
          type="button"
          onClick={() => setSelectedTab("SUMMARY")}
          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
            selectedTab === "SUMMARY"
              ? "border-blue-700 bg-blue-700 text-white"
              : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          전체 요약 ({totals.total})
        </button>
        {summaryRows.map(({ platform, total, openCount }) => (
          <button
            key={platform.id}
            type="button"
            onClick={() => setSelectedTab(platform.id)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
              selectedTab === platform.id
                ? "border-blue-600 bg-blue-50/70 text-blue-700"
                : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {platform.name}
            <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600">
              {total}
            </span>
            {openCount > 0 && (
              <span className="h-2 w-2 rounded-full bg-rose-500" title={`미처리 ${openCount}건`} />
            )}
          </button>
        ))}
      </div>

      {/* 요약 탭: 플랫폼 장애 현황 자동 집계표 (접기/펼치기 지원) */}
      {selectedTab === "SUMMARY" && (
        <section className="rounded-lg border border-zinc-200 bg-white p-4 ">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-sm font-bold text-zinc-900">
                플랫폼 장애 현황 요약
              </h2>
              <span className="hidden text-[11px] text-zinc-400 sm:inline">
                외부 확인 비율 = 외부(기관) ÷ (외부 + 내부)
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs tabular-nums">
              <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                미처리 {totals.openCount}건
              </span>
              <button
                type="button"
                onClick={() => setSummaryExpanded((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
              >
                {summaryExpanded ? (
                  <>
                    요약 접기
                    <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    요약 펼치기
                    <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {summaryExpanded && (
          <div className="mt-3 overflow-x-auto rounded-md border border-zinc-200">
            <table className="min-w-full divide-y divide-zinc-200 text-left text-xs tabular-nums">
              <thead className="bg-zinc-50 text-[11px] font-semibold text-zinc-600">
                <tr>
                  <th className="px-3 py-2.5">플랫폼</th>
                  <th className="px-3 py-2.5 text-right">전체 건수</th>
                  <th className="px-3 py-2.5 text-right">외부(기관) 확인</th>
                  <th className="px-3 py-2.5 text-right">내부 확인</th>
                  <th className="px-3 py-2.5 text-right">외부 확인 비율</th>
                  <th className="px-3 py-2.5 text-right">미처리(접수·처리중)</th>
                  <th className="px-3 py-2.5">최근 발생일시</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white">
                {summaryRows.map((row) => (
                  <tr
                    key={row.platform.id}
                    onClick={() => setSelectedTab(row.platform.id)}
                    className="cursor-pointer transition hover:bg-zinc-50"
                  >
                    <td className="px-3 py-2.5 font-semibold text-zinc-900">
                      <div className="flex items-center gap-2">
                        <span>{row.platform.name}</span>
                        {row.platform.service_url && (
                          <a
                            href={toSafeHttpUrl(row.platform.service_url)}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-zinc-400 hover:text-zinc-900"
                            title={row.platform.service_url}
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-zinc-800">
                      {row.total}
                    </td>
                    <td className="px-3 py-2.5 text-right text-rose-700">
                      {row.externalCount}
                    </td>
                    <td className="px-3 py-2.5 text-right text-zinc-900">
                      {row.internalCount}
                    </td>
                    <td className="px-3 py-2.5 text-right text-zinc-600">
                      {row.externalRatio !== null ? `${row.externalRatio}%` : "-"}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span
                        className={
                          row.openCount > 0
                            ? "font-bold text-rose-600"
                            : "text-zinc-500"
                        }
                      >
                        {row.openCount}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-zinc-500">
                      {row.latestOccurred ? formatIncidentTime(row.latestOccurred) : "-"}
                    </td>
                  </tr>
                ))}
                <tr className="bg-zinc-50 font-bold text-zinc-900">
                  <td className="px-3 py-2.5">합계</td>
                  <td className="px-3 py-2.5 text-right">{totals.total}</td>
                  <td className="px-3 py-2.5 text-right text-rose-700">
                    {totals.externalCount}
                  </td>
                  <td className="px-3 py-2.5 text-right text-zinc-900">
                    {totals.internalCount}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {totals.externalRatio !== null ? `${totals.externalRatio}%` : "-"}
                  </td>
                  <td className="px-3 py-2.5 text-right text-rose-600">
                    {totals.openCount}
                  </td>
                  <td className="px-3 py-2.5 text-zinc-500">
                    {totals.latestOccurred
                      ? formatIncidentTime(totals.latestOccurred)
                      : "-"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          )}
        </section>
      )}

      {/* 개별 플랫폼 탭 헤더 */}
      {activePlatform && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-5 py-3.5 ">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              {activePlatform.name} 장애 일지
            </h2>
            {activePlatform.service_url && (
              <a
                href={toSafeHttpUrl(activePlatform.service_url)}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-zinc-900 hover:underline"
              >
                <Globe className="h-3.5 w-3.5" />
                {activePlatform.service_url}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={() => openNewLogModal(activePlatform.id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Plus className="h-3.5 w-3.5" />
            기록 추가
          </button>
        </div>
      )}

      {/* 필터 툴바 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="대상 서비스, 장애내용, 원인, 조치자 검색..."
              className="w-64 rounded-lg border border-zinc-200 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-blue-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as IncidentStatus | "ALL")
            }
            className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-700"
          >
            <option value="ALL">모든 상태</option>
            <option value="received">접수</option>
            <option value="in_progress">처리중</option>
            <option value="resolved">완료</option>
            <option value="monitoring">모니터링</option>
          </select>

          <select
            value={detectionFilter}
            onChange={(e) =>
              setDetectionFilter(e.target.value as IncidentDetectionType | "ALL")
            }
            className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-700"
          >
            <option value="ALL">전체 확인구분</option>
            <option value="external">외부(기관)</option>
            <option value="internal">내부</option>
          </select>
        </div>

        <span className="text-xs text-zinc-500">
          총 <strong className="text-zinc-800">{filteredLogs.length}</strong>건
        </span>
      </div>

      {/* 장애 로그 시트형 테이블 (1280px 노트북 기준 가로 스크롤 최소화) */}
      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white ">
        <table className="min-w-[960px] w-full divide-y divide-zinc-200 text-left text-xs">
          <thead className="bg-zinc-50 text-[11px] font-semibold text-zinc-500">
            <tr>
              <th className="w-10 whitespace-nowrap px-2.5 py-3">No</th>
              {selectedTab === "SUMMARY" && (
                <th className="w-28 whitespace-nowrap px-2.5 py-3">플랫폼</th>
              )}
              <th className="w-32 whitespace-nowrap px-2.5 py-3">발생일시</th>
              <th className="w-24 whitespace-nowrap px-2.5 py-3">확인·경로</th>
              <th className="min-w-[210px] px-2.5 py-3">대상 / 장애내용·원인</th>
              <th className="min-w-[160px] px-2.5 py-3">조치내용 / 조치자</th>
              <th className="w-20 whitespace-nowrap px-2.5 py-3 text-right">장애시간</th>
              <th className="w-24 whitespace-nowrap px-2.5 py-3">상태</th>
              <th className="w-12 whitespace-nowrap px-2.5 py-3 text-right">관리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filteredLogs.length === 0 ? (
              <tr>
                <td
                  colSpan={selectedTab === "SUMMARY" ? 9 : 8}
                  className="px-4 py-12 text-center text-xs text-zinc-400"
                >
                  기록된 장애 일지가 없습니다.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log, idx) => {
                const platform = platformMap.get(log.platform_id);
                const downtime = calculateDowntimeMinutes(
                  log.occurred_at,
                  log.resolved_at
                );
                const statusMeta = INCIDENT_STATUS_META[log.status];
                const detectionMeta = INCIDENT_DETECTION_META[log.detection_type];

                return (
                  <tr
                    key={log.id}
                    onClick={() => openEditLogModal(log)}
                    className="cursor-pointer transition hover:bg-zinc-50/80"
                  >
                    <td className="px-2.5 py-3 align-top font-bold text-zinc-400">
                      {filteredLogs.length - idx}
                    </td>
                    {selectedTab === "SUMMARY" && (
                      <td className="px-2.5 py-3 align-top font-semibold text-zinc-800">
                        {platform?.name ?? "-"}
                      </td>
                    )}
                    <td className="px-2.5 py-3 align-top tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-zinc-800">
                        {formatIncidentTime(log.occurred_at)}
                      </div>
                      {log.detected_at && (
                        <div className="mt-0.5 text-[10px] text-zinc-400">
                          확인 {formatIncidentTime(log.detected_at).slice(5)}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-3 align-top">
                      <span
                        className={`inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold ${detectionMeta.badgeClass}`}
                      >
                        {detectionMeta.label}
                      </span>
                      {log.detection_channel && (
                        <div className="mt-1 text-[11px] text-zinc-500">
                          {log.detection_channel}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-3 align-top">
                      {log.target_system && (
                        <span className="mb-1 inline-block rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                          {log.target_system}
                        </span>
                      )}
                      <div className="font-semibold text-zinc-900">
                        {log.symptom}
                      </div>
                      {log.root_cause && (
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          원인: {log.root_cause}
                        </p>
                      )}
                    </td>
                    <td className="px-2.5 py-3 align-top">
                      <div className="text-zinc-700">
                        {log.resolution_action || "-"}
                      </div>
                      {(log.resolver_name || log.resolved_at) && (
                        <div className="mt-1 text-[10px] text-zinc-400">
                          {log.resolver_name || "담당 미지정"}
                          {log.resolved_at
                            ? ` · ${formatIncidentTime(log.resolved_at).slice(5)}`
                            : ""}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-3 text-right align-top font-bold tabular-nums whitespace-nowrap text-zinc-800">
                      {downtime !== null ? `${downtime}분` : "-"}
                    </td>
                    <td
                      className="px-2.5 py-3 align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label="장애 처리 상태"
                        value={log.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as IncidentStatus;
                          const patch: Partial<IncidentLog> = {
                            status: nextStatus,
                          };
                          if (nextStatus === "resolved" && !log.resolved_at) {
                            patch.resolved_at = formatIncidentTime(
                              nowLocalInputValue()
                            );
                          }
                          updateIncidentLog(log.id, patch);
                        }}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none ${statusMeta.badgeClass}`}
                      >
                        <option value="received">접수</option>
                        <option value="in_progress">처리중</option>
                        <option value="resolved">완료</option>
                        <option value="monitoring">모니터링</option>
                      </select>
                    </td>
                    <td
                      className="px-2.5 py-3 text-right align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("이 장애 일지 기록을 삭제할까요?")) {
                            deleteIncidentLog(log.id);
                          }
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                        title="기록 삭제"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 장애 일지 등록 / 수정 모달 */}
      {logModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLogModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/45 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Siren className="h-5 w-5 text-rose-600" />
                <h3 className="text-base font-bold text-zinc-900">
                  {editingLog ? "장애 일지 수정" : "새 장애 일지 기록"}
                </h3>
                {previewDowntime !== null && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                    자동 계산 장애시간: {previewDowntime}분
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                aria-label="닫기"
                title="닫기 (ESC)"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveLog}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs"
            >
              {/* 기본 정보 */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-zinc-700">
                    플랫폼 *
                  </label>
                  <select
                    required
                    value={form.platform_id}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, platform_id: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-2 outline-none focus:border-blue-600"
                  >
                    {incidentPlatforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-zinc-700">
                    대상 시스템/서비스
                  </label>
                  <input
                    value={form.target_system}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, target_system: e.target.value }))
                    }
                    placeholder="예: 민원포털 로그인, 지도 API"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-700">
                    상태
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        status: e.target.value as IncidentStatus,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-2 outline-none focus:border-blue-600"
                  >
                    <option value="received">접수</option>
                    <option value="in_progress">처리중</option>
                    <option value="resolved">완료</option>
                    <option value="monitoring">모니터링</option>
                  </select>
                </div>
              </div>

              {/* 시간 및 발견 정보 */}
              <div className="grid grid-cols-1 gap-3 rounded-md bg-zinc-50 p-3.5 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-zinc-700">
                    발생일시 *
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={form.occurred_at}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, occurred_at: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    확인일시
                  </label>
                  <input
                    type="datetime-local"
                    value={form.detected_at}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, detected_at: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    조치완료일시
                  </label>
                  <input
                    type="datetime-local"
                    value={form.resolved_at}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, resolved_at: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-zinc-700">
                    확인구분
                  </label>
                  <select
                    value={form.detection_type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        detection_type: e.target.value as IncidentDetectionType,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 outline-none focus:border-blue-600"
                  >
                    <option value="external">외부(기관)</option>
                    <option value="internal">내부</option>
                    <option value="">미지정</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    발견경로
                  </label>
                  <select
                    value={form.detection_channel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        detection_channel: e.target
                          .value as IncidentDetectionChannel,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 outline-none focus:border-blue-600"
                  >
                    <option value="">선택</option>
                    {DETECTION_CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    발견자
                  </label>
                  <input
                    value={form.detector_name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, detector_name: e.target.value }))
                    }
                    placeholder="예: 기관 담당자 이OO"
                    className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* 장애 내용 · 원인 · 조치 */}
              <div>
                <label className="block font-semibold text-zinc-700">
                  장애내용 *
                </label>
                <textarea
                  required
                  rows={2}
                  value={form.symptom}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, symptom: e.target.value }))
                  }
                  placeholder="예: 로그인 시 504 Gateway Timeout 발생"
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-zinc-700">
                    원인
                  </label>
                  <textarea
                    rows={2}
                    value={form.root_cause}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, root_cause: e.target.value }))
                    }
                    placeholder="예: 인증 서버 DB 커넥션 풀 고갈"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    조치내용
                  </label>
                  <textarea
                    rows={2}
                    value={form.resolution_action}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        resolution_action: e.target.value,
                      }))
                    }
                    placeholder="예: 커넥션 풀 상향(50→200) 후 WAS 재기동"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-zinc-700">
                    조치자
                  </label>
                  <input
                    value={form.resolver_name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, resolver_name: e.target.value }))
                    }
                    placeholder="예: 김철수"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700">
                    비고
                  </label>
                  <input
                    value={form.notes}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="추가 공유 사항"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3">
                <button
                  type="button"
                  onClick={() => setLogModalOpen(false)}
                  className="rounded-lg border border-zinc-200 px-4 py-2 font-semibold text-zinc-600 hover:bg-zinc-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-rose-600 px-5 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {submitting
                    ? "저장 중..."
                    : editingLog
                    ? "수정 저장"
                    : "장애 일지 등록"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 플랫폼 관리 모달 (목록 · 추가 · 수정 · 삭제) */}
      {showPlatformModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setShowPlatformModal(false);
            setEditingPlatformId(null);
            setPlatformError(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-zinc-950">
                  장애일지 플랫폼 관리
                </h3>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  대상 사이트를 추가하거나 이름·URL을 수정·삭제할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPlatformModal(false);
                  setEditingPlatformId(null);
                  setPlatformError(null);
                }}
                aria-label="닫기"
                title="닫기 (ESC)"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {/* 새 플랫폼 추가 폼 */}
              <form
                onSubmit={handleCreatePlatform}
                className="rounded-md border border-zinc-200 bg-zinc-50/70 p-3.5"
              >
                <div className="mb-2 text-[11px] font-bold text-zinc-800">
                  새 플랫폼 추가
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    required
                    value={newPlatformName}
                    onChange={(e) => setNewPlatformName(e.target.value)}
                    placeholder="플랫폼명 * (예: 부산시 스마트시티)"
                    className="sm:col-span-5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
                  />
                  <input
                    type="url"
                    value={newPlatformUrl}
                    onChange={(e) => setNewPlatformUrl(e.target.value)}
                    placeholder="https://..."
                    className="sm:col-span-5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    추가
                  </button>
                </div>
              </form>

              {platformError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {platformError}
                </div>
              )}

              {/* 등록된 플랫폼 목록 */}
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-zinc-500">
                  <span>등록된 플랫폼 ({incidentPlatforms.length})</span>
                </div>

                {incidentPlatforms.length === 0 ? (
                  <div className="rounded-md border border-dashed border-zinc-200 p-6 text-center text-zinc-400">
                    등록된 플랫폼이 없습니다. 위에서 플랫폼을 추가해 주세요.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-100 rounded-md border border-zinc-200">
                    {incidentPlatforms.map((plat) => {
                      const count = incidentLogs.filter(
                        (l) => l.platform_id === plat.id
                      ).length;
                      const isEditing = editingPlatformId === plat.id;

                      return (
                        <div key={plat.id} className="p-3">
                          {isEditing ? (
                            <div className="space-y-2">
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  value={editPlatformName}
                                  onChange={(e) =>
                                    setEditPlatformName(e.target.value)
                                  }
                                  placeholder="플랫폼명 *"
                                  className="rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
                                />
                                <input
                                  type="url"
                                  value={editPlatformUrl}
                                  onChange={(e) =>
                                    setEditPlatformUrl(e.target.value)
                                  }
                                  placeholder="https://..."
                                  className="rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
                                />
                              </div>
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPlatformId(null);
                                    setPlatformError(null);
                                  }}
                                  className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
                                >
                                  취소
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSavePlatformEdit(plat.id)}
                                  className="rounded-md bg-blue-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                                >
                                  저장
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="truncate font-semibold text-zinc-900">
                                    {plat.name}
                                  </span>
                                  <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 tabular-nums">
                                    기록 {count}건
                                  </span>
                                </div>
                                {plat.service_url && (
                                  <div className="mt-0.5 truncate text-[11px] text-zinc-400">
                                    {plat.service_url}
                                  </div>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPlatformError(null);
                                    setEditingPlatformId(plat.id);
                                    setEditPlatformName(plat.name);
                                    setEditPlatformUrl(plat.service_url || "");
                                  }}
                                  title="플랫폼 수정"
                                  aria-label="플랫폼 수정"
                                  className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeletePlatform(plat.id, plat.name)
                                  }
                                  title="플랫폼 삭제"
                                  aria-label="플랫폼 삭제"
                                  className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t border-zinc-200 bg-zinc-50 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setShowPlatformModal(false);
                  setEditingPlatformId(null);
                  setPlatformError(null);
                }}
                className="rounded-md border border-zinc-200 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
