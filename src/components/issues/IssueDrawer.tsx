"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Send,
  Wand2,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { formatDateTime } from "@/lib/utils/format";
import { compressScreenshotFile, formatBytes } from "@/lib/utils/image";
import type { Issue, IssueSeverity, IssueStatus } from "@/types/qa";

interface PendingImage {
  id: string;
  file: File;
  previewUrl: string;
  sizeLabel: string;
}

export interface IssuePrefill {
  project_id: string;
  cycle_id?: string | null;
  checklist_item_id?: string | null;
  team_id?: string;
  title?: string;
  description?: string;
  actual_result?: string;
  url?: string;
  severity?: IssueSeverity;
}

interface IssueDrawerProps {
  open: boolean;
  issue: Issue | null;
  prefill?: IssuePrefill | null;
  onClose: () => void;
}

export function IssueDrawer({
  open,
  issue,
  prefill,
  onClose,
}: IssueDrawerProps) {
  const {
    teams,
    projects,
    issues,
    activityLogs,
    user,
    createIssue,
    updateIssue,
    deleteIssue,
    addIssueComment,
    addIssueAttachment,
    removeIssueAttachment,
  } = useQa();

  const liveIssue = issue ? issues.find((i) => i.id === issue.id) ?? issue : null;
  const isNew = !liveIssue;

  const [projectId, setProjectId] = useState(
    prefill?.project_id || projects[0]?.id || ""
  );
  const [teamId, setTeamId] = useState(prefill?.team_id || teams[0]?.id || "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [actual, setActual] = useState("");
  const [severity, setSeverity] = useState<IssueSeverity>("major");
  const [status, setStatus] = useState<IssueStatus>("open");
  const [assignee, setAssignee] = useState("");
  const [envUrl, setEnvUrl] = useState("");
  const [envBrowser, setEnvBrowser] = useState("Chrome");
  const [envViewport, setEnvViewport] = useState("1440x900");

  const [rawAiMemo, setRawAiMemo] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const [commentText, setCommentText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [pasteToast, setPasteToast] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(false);

  const liveIssueRef = useRef(liveIssue);
  liveIssueRef.current = liveIssue;
  const prefillRef = useRef(prefill);
  prefillRef.current = prefill;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const teamsRef = useRef(teams);
  teamsRef.current = teams;

  const issueIdKey = issue?.id ?? null;

  useEffect(() => {
    if (!open) return;
    setAiNotice(null);
    setSaveError(null);
    setRawAiMemo("");
    setPendingImages([]);
    setPasteToast(null);
    setLightboxIndex(null);
    setLightboxZoom(false);

    const target = liveIssueRef.current;
    const currentPrefill = prefillRef.current;

    if (target) {
      setProjectId(target.project_id);
      setTeamId(target.team_id);
      setTitle(target.title);
      setDescription(target.description);
      setSteps(target.steps_to_reproduce);
      setExpected(target.expected_result);
      setActual(target.actual_result);
      setSeverity(target.severity);
      setStatus(target.status);
      setAssignee(target.assignee_name);
      setEnvUrl(target.environment?.url || "");
      setEnvBrowser(target.environment?.browser || "Chrome");
      setEnvViewport(target.environment?.viewport || "1440x900");
    } else {
      setProjectId(currentPrefill?.project_id || projectsRef.current[0]?.id || "");
      setTeamId(currentPrefill?.team_id || teamsRef.current[0]?.id || "");
      setTitle(currentPrefill?.title || "");
      setDescription(currentPrefill?.description || "");
      setSteps("1. \n2. \n3. ");
      setExpected("");
      setActual(currentPrefill?.actual_result || "");
      setSeverity(currentPrefill?.severity || "major");
      setStatus("open");
      setAssignee("");
      setEnvUrl(currentPrefill?.url || "");
      setEnvBrowser("Chrome");
      setEnvViewport("1440x900");
    }
  }, [open, issueIdKey]);

  const galleryImages = isNew
    ? pendingImages.map((p) => ({
        id: p.id,
        url: p.previewUrl,
        name: p.file.name,
        meta: p.sizeLabel,
      }))
    : (liveIssue?.attachments ?? []).map((a) => ({
        id: a.id,
        url: a.public_url,
        name: a.file_name,
        meta: a.uploaded_by,
      }));

  // ESC 키로 드로어 닫기 (라이트박스가 열려 있을 때는 라이트박스가 우선 처리)
  useEffect(() => {
    if (!open || lightboxIndex !== null) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [lightboxIndex, onClose, open]);

  // 키보드(ESC, 좌/우 화살표)로 스크린샷 빠르게 넘기기
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(galleryImages.length, 1)
        );
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + Math.max(galleryImages.length, 1)) %
              Math.max(galleryImages.length, 1)
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [galleryImages.length, lightboxIndex]);

  const ingestImageFiles = useCallback(
    async (files: File[], targetField?: "description" | "steps" | "actual") => {
      const imageFiles = files.filter((f) => f.type.startsWith("image/"));
      if (imageFiles.length === 0) return;

      const baseCount = isNew
        ? pendingImages.length
        : liveIssue?.attachments?.length ?? 0;

      const tags: string[] = [];
      let totalSaved = "";

      for (let i = 0; i < imageFiles.length; i += 1) {
        const raw = imageFiles[i];
        const namedFile =
          raw.name && raw.name !== "image.png"
            ? raw
            : new File([raw], `캡처_${baseCount + i + 1}.png`, {
                type: raw.type || "image/png",
              });

        const compressed = await compressScreenshotFile(namedFile);
        totalSaved = `${formatBytes(compressed.originalBytes)} → ${formatBytes(
          compressed.compressedBytes
        )}`;
        tags.push(`[스크린샷 #${baseCount + i + 1}]`);

        if (isNew) {
          setPendingImages((prev) => [
            ...prev,
            {
              id: `pending-${Date.now()}-${i}`,
              file: compressed.file,
              previewUrl: compressed.previewUrl,
              sizeLabel: formatBytes(compressed.compressedBytes),
            },
          ]);
        } else if (liveIssue) {
          await addIssueAttachment(liveIssue.id, compressed.file, {
            skipCompress: true,
            previewUrl: compressed.previewUrl,
          });
        }
      }

      // 이슈 본문/재현경로/실제결과 입력 중 Ctrl+V 했으면 본문에 바로 참조 태그 삽입
      const marker = tags.join(" ");
      if (targetField === "description") {
        setDescription((prev) => (prev ? `${prev}\n${marker}` : marker));
      } else if (targetField === "steps") {
        setSteps((prev) => (prev ? `${prev}\n${marker}` : marker));
      } else if (targetField === "actual") {
        setActual((prev) => (prev ? `${prev}\n${marker}` : marker));
      }

      setPasteToast(`이미지 ${imageFiles.length}장 첨부됨 (${totalSaved})`);
      setTimeout(() => setPasteToast(null), 2600);
    },
    [addIssueAttachment, isNew, liveIssue, pendingImages.length]
  );

  if (!open) return null;

  const handleAiStructure = async () => {
    const memo = rawAiMemo.trim() || title.trim() || actual.trim();
    if (!memo) {
      setAiNotice("정리할 버그 메모나 에러 로그를 먼저 입력해 주세요.");
      return;
    }
    setAiLoading(true);
    setAiNotice(null);
    try {
      const res = await fetch("/api/ai/analyze-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memo,
          targetUrl: envUrl,
          teams: teams.map((t) => ({ code: t.code, name: t.name })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiNotice(data.error || "AI 이슈 정리에 실패했습니다.");
        return;
      }
      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (data.steps_to_reproduce) setSteps(data.steps_to_reproduce);
      if (data.expected_result) setExpected(data.expected_result);
      if (data.actual_result) setActual(data.actual_result);
      if (data.severity) setSeverity(data.severity);
      if (data.recommended_team_code) {
        const matched = teams.find(
          (t) => t.code === data.recommended_team_code
        );
        if (matched) setTeamId(matched.id);
      }
      setAiNotice(
        data.source === "fallback"
          ? "기본 규칙으로 정리했습니다."
          : "내용을 정리했습니다."
      );
    } catch {
      setAiNotice("AI 분석 요청 중 네트워크 오류가 발생했습니다.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId || !teamId) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (isNew) {
        const created = await createIssue({
          project_id: projectId,
          cycle_id: prefill?.cycle_id ?? null,
          checklist_item_id: prefill?.checklist_item_id ?? null,
          team_id: teamId,
          title,
          description,
          steps_to_reproduce: steps,
          expected_result: expected,
          actual_result: actual,
          severity,
          status,
          assignee_name: assignee,
          reporter_name: user.full_name,
          environment: {
            url: envUrl,
            browser: envBrowser,
            viewport: envViewport,
          },
        });
        for (const img of pendingImages) {
          try {
            await addIssueAttachment(created.id, img.file, {
              skipCompress: true,
              previewUrl: img.previewUrl,
            });
          } catch {
            // 이슈는 이미 생성되었으므로 일부 첨부 실패로 중복 생성되지 않도록 중단하지 않음
          }
        }
        onClose();
      } else {
        await updateIssue(liveIssue.id, {
          team_id: teamId,
          title,
          description,
          steps_to_reproduce: steps,
          expected_result: expected,
          actual_result: actual,
          severity,
          status,
          assignee_name: assignee,
          environment: {
            url: envUrl,
            browser: envBrowser,
            viewport: envViewport,
          },
        });
        onClose();
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "이슈 저장 중 오류가 발생했습니다."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await ingestImageFiles(Array.from(files));
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length === 0) return;
    e.preventDefault();
    const targetName = (e.target as HTMLElement)?.getAttribute?.("data-field") as
      | "description"
      | "steps"
      | "actual"
      | null;
    await ingestImageFiles(files, targetName ?? "description");
  };

  const handleAddComment = async () => {
    if (!liveIssue || !commentText.trim()) return;
    await addIssueComment(liveIssue.id, commentText);
    setCommentText("");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? "버그 / 결함 티켓 등록" : "이슈 상세 및 수정"}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-zinc-900/40 backdrop-blur-xs"
      onPaste={handlePaste}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
      >
        {/* 헤더 */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
              {liveIssue ? liveIssue.issue_key : "새 이슈"}
            </span>
            <h3 className="text-base font-bold text-zinc-900">
              {isNew ? "버그 / 결함 티켓 등록" : "이슈 상세 및 수정"}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {!isNew && (
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm("이 이슈 티켓을 삭제할까요?")) {
                    await deleteIssue(liveIssue.id);
                    onClose();
                  }
                }}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                title="이슈 삭제"
                aria-label="이슈 삭제"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              title="닫기 (ESC)"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 본문 스크롤 + 하단 고정 푸터 분리 (댓글 영역 겹침 방지) */}
        <form
          onSubmit={handleSave}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* AI 버그 리포트 구조화 도우미 */}
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                <Wand2 className="h-3.5 w-3.5 text-zinc-700" />
                메모 자동 정리
              </span>
              <button
                type="button"
                onClick={handleAiStructure}
                disabled={aiLoading}
                className="rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {aiLoading ? "정리 중..." : "자동 정리"}
              </button>
            </div>
            <textarea
              rows={2}
              value={rawAiMemo}
              onChange={(e) => setRawAiMemo(e.target.value)}
              placeholder="버그 메모나 에러 로그를 붙여넣으면 제목·재현 경로·심각도를 채워줍니다."
              className="mt-2 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-zinc-900"
            />
            {aiNotice && (
              <p className="mt-1.5 text-[11px] font-medium text-zinc-900">
                {aiNotice}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {isNew && (
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-semibold text-zinc-600">
                  프로젝트
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.key} · {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-zinc-600">
                담당 팀
              </label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-600">
                심각도
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as IssueSeverity)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
              >
                <option value="blocker">Blocker (배포 불가)</option>
                <option value="critical">Critical (치명적)</option>
                <option value="major">Major (주요)</option>
                <option value="minor">Minor (경미)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-600">
                상태
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as IssueStatus)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
              >
                <option value="open">접수됨 (Open)</option>
                <option value="in_progress">수정중 (In Progress)</option>
                <option value="in_review">재검증 대기 (In Review)</option>
                <option value="resolved">해결됨 (Resolved)</option>
                <option value="closed">종료 (Closed)</option>
              </select>
            </div>

            <div className={isNew ? "col-span-2 sm:col-span-4" : ""}>
              <label className="block text-[11px] font-semibold text-zinc-600">
                담당자
              </label>
              <input
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="예: 박서준 (개발팀)"
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              이슈 제목 *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="이슈 제목을 입력하세요"
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-zinc-700">
                상세 설명
              </label>
            </div>
            <textarea
              data-field="description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="문제 내용을 입력하세요. (이미지 Ctrl+V 붙여넣기 가능)"
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              재현 경로 (Steps to Reproduce)
            </label>
            <textarea
              data-field="steps"
              rows={3}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              placeholder="1. 접속 경로&#10;2. 클릭/입력 동작&#10;3. 오류 발생 확인"
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs outline-none focus:border-zinc-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-emerald-700">
                기대 결과 (Expected)
              </label>
              <textarea
                rows={2}
                value={expected}
                onChange={(e) => setExpected(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-rose-700">
                실제 결과 (Actual)
              </label>
              <textarea
                data-field="actual"
                rows={2}
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          {/* 발생 환경 */}
          <div className="grid grid-cols-1 gap-2 rounded-md bg-zinc-50 p-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-600">
                발생 URL
              </label>
              <input
                value={envUrl}
                onChange={(e) => setEnvUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-600">
                브라우저 / OS
              </label>
              <input
                value={envBrowser}
                onChange={(e) => setEnvBrowser(e.target.value)}
                placeholder="Chrome 134 / macOS"
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-zinc-600">
                뷰포트
              </label>
              <input
                value={envViewport}
                onChange={(e) => setEnvViewport(e.target.value)}
                placeholder="390x844 또는 1440x900"
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* 스크린샷 첨부 — Win+Shift+S 후 Ctrl+V 즉시 첨부 · 드래그&드롭 · 즉시 썸네일 */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setDragActive(false);
              await ingestImageFiles(Array.from(e.dataTransfer.files));
            }}
            className={`space-y-3 rounded-md border-2 border-dashed p-3.5 transition ${
              dragActive
                ? "border-zinc-900 bg-zinc-100/70"
                : "border-zinc-200 bg-zinc-50/50"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-zinc-800">
                  스크린샷 ({galleryImages.length}장)
                </div>
                <p className="text-[11px] text-zinc-500">
                  이미지 붙여넣기(Ctrl+V) 또는 드래그&드롭으로 첨부할 수
                  있습니다.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 shadow-2xs hover:bg-zinc-100">
                <ImagePlus className="h-3.5 w-3.5" />
                파일 선택
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => handleFileUpload(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>

            {pasteToast && (
              <div className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                {pasteToast}
              </div>
            )}

            {galleryImages.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {galleryImages.map((img, idx) => (
                  <div
                    key={img.id}
                    className="group relative overflow-hidden rounded-md border border-zinc-200 bg-white shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxIndex(idx);
                        setLightboxZoom(false);
                      }}
                      className="relative block w-full overflow-hidden"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.name}
                        loading="lazy"
                        className="h-28 w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute top-1.5 left-1.5 rounded bg-zinc-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        #{idx + 1}
                      </span>
                      <span className="absolute right-1.5 bottom-1.5 rounded-full bg-zinc-900/70 p-1 text-white opacity-0 transition group-hover:opacity-100">
                        <ZoomIn className="h-3.5 w-3.5" />
                      </span>
                    </button>
                    <div className="flex items-center justify-between px-2 py-1 text-[10px] text-zinc-600">
                      <span className="truncate">
                        {img.name}
                        {img.meta ? ` · ${img.meta}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxIndex(null);
                          if (isNew) {
                            setPendingImages((prev) =>
                              prev.filter((p) => p.id !== img.id)
                            );
                          } else if (liveIssue) {
                            removeIssueAttachment(liveIssue.id, img.id);
                          }
                        }}
                        className="ml-1 text-rose-500 hover:text-rose-700"
                        title="삭제"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 상태 변경 이력 (기존 이슈) */}
          {!isNew && (() => {
            const issueHistory = activityLogs.filter(
              (l) => l.target_type === "issue" && l.target_id === liveIssue.id
            );
            if (issueHistory.length === 0) return null;
            return (
              <div className="space-y-2 border-t border-zinc-200 pt-4">
                <div className="text-xs font-bold text-zinc-800">
                  상태 변경 이력 ({issueHistory.length})
                </div>
                <div className="space-y-1.5">
                  {issueHistory.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-1.5 text-[11px]"
                    >
                      <span className="text-zinc-700">
                        {log.before_value ? `${log.before_value} → ` : ""}
                        <strong>{log.after_value || log.action}</strong>
                      </span>
                      <span className="text-zinc-400">
                        {log.actor_name} · {formatDateTime(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 댓글 영역 (기존 이슈) */}
          {!isNew && (
            <div className="space-y-3 border-t border-zinc-200 pt-4">
              <div className="text-xs font-bold text-zinc-800">
                팀원 코멘트 ({liveIssue.comments?.length ?? 0})
              </div>
              <div className="space-y-2">
                {(liveIssue.comments ?? []).map((cmt) => (
                  <div
                    key={cmt.id}
                    className="rounded-md border border-zinc-100 bg-zinc-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-zinc-800">
                        {cmt.author_name}
                      </span>
                      <span className="text-zinc-400">
                        {formatDateTime(cmt.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-zinc-700">
                      {cmt.content}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      handleAddComment();
                    }
                  }}
                  placeholder="댓글 입력..."
                  className="flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-zinc-900"
                />
                <button
                  type="button"
                  onClick={handleAddComment}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-900"
                >
                  <Send className="h-3.5 w-3.5" />
                  등록
                </button>
              </div>
            </div>
          )}

          {saveError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {saveError}
            </div>
          )}
          </div>

          {/* 하단 고정 저장 버튼 (스크롤 영역 바깥) */}
          <div className="flex shrink-0 justify-end gap-2 border-t border-zinc-200 bg-white px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {saving ? "저장 중..." : isNew ? "등록" : "저장"}
            </button>
          </div>
        </form>
      </div>

      {/* 초고속 전체 화면 라이트박스 뷰어 (좌/우 화살표, ESC, 확대 토글) */}
      {lightboxIndex !== null && galleryImages[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-60 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mb-3 flex w-full max-w-5xl items-center justify-between text-xs text-white"
          >
            <div className="flex items-center gap-2">
              <span className="rounded bg-white/15 px-2 py-0.5 font-bold">
                {lightboxIndex + 1} / {galleryImages.length}
              </span>
              <span className="font-medium">
                {galleryImages[lightboxIndex].name}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => !z)}
                className="rounded-lg bg-white/15 px-2.5 py-1 font-semibold hover:bg-white/25"
              >
                {lightboxZoom ? "화면에 맞추기" : "원본 크기 보기"}
              </button>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25"
                title="닫기 (ESC)"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[82vh] w-full max-w-5xl items-center justify-center overflow-auto"
          >
            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (lightboxIndex - 1 + galleryImages.length) %
                      galleryImages.length
                  )
                }
                className="fixed left-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/30"
                title="이전 사진 (←)"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={galleryImages[lightboxIndex].url}
              alt={galleryImages[lightboxIndex].name}
              onClick={() => setLightboxZoom((z) => !z)}
              className={`cursor-zoom-in rounded-md shadow-2xl ${
                lightboxZoom
                  ? "max-w-none cursor-zoom-out"
                  : "max-h-[80vh] max-w-full object-contain"
              }`}
            />

            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex + 1) % galleryImages.length)
                }
                className="fixed right-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/30"
                title="다음 사진 (→)"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>
          <p className="mt-2 text-[11px] text-white/60">
            키보드 ← / → 사진 넘기기 · 클릭 확대/축소 · ESC 닫기
          </p>
        </div>
      )}
    </div>
  );
}
