"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bug, ImagePlus, Trash2, X } from "lucide-react";
import { useQa } from "@/lib/data/QaContext";
import { compressScreenshotFile } from "@/lib/utils/image";
import { formatDateTime } from "@/lib/utils/format";
import type {
  ChecklistStatus,
  PriorityLevel,
  QaChecklistItem,
} from "@/types/qa";

interface ChecklistItemDrawerProps {
  item: QaChecklistItem | null;
  onClose: () => void;
  onCreateIssueFromItem: (item: QaChecklistItem) => void;
}

export function ChecklistItemDrawer({
  item,
  onClose,
  onCreateIssueFromItem,
}: ChecklistItemDrawerProps) {
  const {
    checklistItems,
    user,
    updateChecklistItem,
    addChecklistEvidenceImage,
    removeChecklistEvidenceImage,
  } = useQa();

  const liveItem = item
    ? checklistItems.find((i) => i.id === item.id) ?? item
    : null;
  const liveItemRef = useRef(liveItem);
  liveItemRef.current = liveItem;

  const [category, setCategory] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [checkMethod, setCheckMethod] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [status, setStatus] = useState<ChecklistStatus>("todo");
  const [assignee, setAssignee] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const itemIdKey = item?.id ?? null;

  useEffect(() => {
    const target = liveItemRef.current;
    if (!target) return;
    setCategory(target.category);
    setTitle(target.title);
    setDescription(target.description);
    setCheckMethod(target.check_method);
    setPriority(target.priority);
    setStatus(target.status);
    setAssignee(target.assignee_name);
    setEvidenceNote(target.evidence_note);
    setPreviewUrl(null);
    setErrorMsg(null);
  }, [itemIdKey]);

  useEffect(() => {
    if (!itemIdKey) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (previewUrl) {
        setPreviewUrl(null);
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [itemIdKey, onClose, previewUrl]);

  const handleUploadFiles = useCallback(
    async (files: File[]) => {
      if (!liveItem) return;
      const imageFiles = files.filter((f) => f.type.startsWith("image/"));
      if (imageFiles.length === 0) return;

      setUploading(true);
      setErrorMsg(null);
      try {
        for (let i = 0; i < imageFiles.length; i += 1) {
          const raw = imageFiles[i];
          const named =
            raw.name && raw.name !== "image.png"
              ? raw
              : new File([raw], `증적_${Date.now()}_${i + 1}.png`, {
                  type: raw.type || "image/png",
                });
          const compressed = await compressScreenshotFile(named);
          await addChecklistEvidenceImage(liveItem.id, compressed.file, {
            skipCompress: true,
            previewUrl: compressed.previewUrl,
          });
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "이미지 첨부 중 오류가 발생했습니다."
        );
      } finally {
        setUploading(false);
      }
    },
    [addChecklistEvidenceImage, liveItem]
  );

  if (!liveItem) return null;

  const images = liveItem.evidence_images ?? [];

  const buildCurrentPatch = () => ({
    category: category.trim() || "일반",
    title: title.trim() || liveItem.title,
    description: description.trim(),
    check_method: checkMethod.trim(),
    priority,
    status,
    assignee_name: assignee.trim() || user.full_name,
    evidence_note: evidenceNote.trim(),
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateChecklistItem(liveItem.id, buildCurrentPatch());
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "저장 중 오류가 발생했습니다."
      );
    } finally {
      setSaving(false);
    }
  };

  // 결함 등록 클릭 시 방금 수정한 메모/상태가 유실되지 않도록 먼저 자동 저장 후 전달
  const handleCreateIssueWithSave = async () => {
    const patch = buildCurrentPatch();
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateChecklistItem(liveItem.id, patch);
      onClose();
      onCreateIssueFromItem({ ...liveItem, ...patch });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "저장 중 오류가 발생했습니다."
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (const clip of Array.from(items)) {
      if (clip.type.startsWith("image/")) {
        const f = clip.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length === 0) return;
    e.preventDefault();
    await handleUploadFiles(files);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="점검 항목 상세 및 증적"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-zinc-900/40 backdrop-blur-xs"
      onPaste={handlePaste}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-6 py-4">
          <h3 className="text-base font-bold text-zinc-900">
            점검 항목 상세 및 증적
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleCreateIssueWithSave}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
            >
              <Bug className="h-3.5 w-3.5" />
              결함 등록
            </button>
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

        <form
          onSubmit={handleSave}
          className="flex min-h-0 flex-1 flex-col text-xs"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-zinc-700">카테고리</label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-700">우선순위</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 outline-none focus:border-zinc-900"
              >
                <option value="critical">최우선</option>
                <option value="high">높음</option>
                <option value="medium">보통</option>
                <option value="low">낮음</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-zinc-700">검수 상태</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ChecklistStatus)}
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 outline-none focus:border-zinc-900"
              >
                <option value="todo">대기</option>
                <option value="in_progress">진행중</option>
                <option value="pass">통과 (PASS)</option>
                <option value="fail">실패 (FAIL)</option>
                <option value="blocked">보류</option>
                <option value="na">해당없음</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700">항목 제목 *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block font-semibold text-zinc-700">통과 기준</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="통과/실패 판단 기준"
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label className="block font-semibold text-zinc-700">확인 방법</label>
            <input
              value={checkMethod}
              onChange={(e) => setCheckMethod(e.target.value)}
              placeholder="확인 절차 또는 테스트 방법"
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-zinc-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-zinc-700">담당자</label>
              <input
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="담당자 이름"
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-zinc-900"
              />
            </div>
            <div className="flex items-end text-[11px] text-zinc-400">
              최근 수정: {formatDateTime(liveItem.updated_at)}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700">
              검수 메모 / 확인 결과
            </label>
            <textarea
              rows={3}
              value={evidenceNote}
              onChange={(e) => setEvidenceNote(e.target.value)}
              placeholder="직접 확인한 결과, 테스트 계정/URL, 특이사항을 기록하세요."
              className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 outline-none focus:border-zinc-900"
            />
          </div>

          {/* 검수 증적 스크린샷 */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={async (e) => {
              e.preventDefault();
              await handleUploadFiles(Array.from(e.dataTransfer.files));
            }}
            className="space-y-3 rounded-md border-2 border-dashed border-zinc-200 bg-zinc-50/50 p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-zinc-800">
                  증적 스크린샷 ({images.length})
                </div>
                <p className="text-[11px] text-zinc-500">
                  이미지 붙여넣기(Ctrl+V) 또는 드래그&드롭으로 첨부할 수 있습니다.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-zinc-900 hover:bg-zinc-100">
                <ImagePlus className="h-3.5 w-3.5" />
                {uploading ? "첨부 중..." : "파일 선택"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploading}
                  onChange={(e) => {
                    if (e.target.files) {
                      handleUploadFiles(Array.from(e.target.files));
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-md border border-zinc-200 bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewUrl(img.public_url)}
                      className="block w-full overflow-hidden"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.public_url}
                        alt={img.file_name}
                        loading="lazy"
                        className="h-24 w-full object-cover"
                      />
                    </button>
                    <div className="flex items-center justify-between px-2 py-1 text-[10px] text-zinc-600">
                      <span className="truncate">{img.file_name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          removeChecklistEvidenceImage(liveItem.id, img.id)
                        }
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

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              {errorMsg}
            </div>
          )}
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-zinc-200 bg-white px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-4 py-2 font-semibold text-zinc-600 hover:bg-zinc-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-900 px-5 py-2 font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {saving ? "저장 중..." : "저장"}
            </button>
          </div>
        </form>
      </div>

      {previewUrl && (
        <div
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 p-6"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="증적 이미지 확대"
            className="max-h-[88vh] max-w-full rounded-md shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
