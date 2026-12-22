export interface CompressedImageResult {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

const MAX_DIMENSION = 1600;
const QUALITY = 0.82;

/**
 * 윈도우 캡처(PNG 2~5MB)를 브라우저에서 ~30ms 내에 WebP로 경량화합니다.
 * 업로드·저장·렌더링 속도를 대폭 높여 Flow보다 훨씬 빠른 체감 속도를 제공합니다.
 */
export async function compressScreenshotFile(
  file: File
): Promise<CompressedImageResult> {
  const originalBytes = file.size;

  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    const fallbackUrl = await fileToDataUrl(file);
    return {
      file,
      previewUrl: fallbackUrl,
      originalBytes,
      compressedBytes: file.size,
    };
  }

  try {
    const bitmap = await loadImageElement(file);
    const ratio = Math.min(
      1,
      MAX_DIMENSION / Math.max(bitmap.width || 1, bitmap.height || 1)
    );
    const width = Math.max(1, Math.round(bitmap.width * ratio));
    const height = Math.max(1, Math.round(bitmap.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      const fallbackUrl = await fileToDataUrl(file);
      return {
        file,
        previewUrl: fallbackUrl,
        originalBytes,
        compressedBytes: file.size,
      };
    }

    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", QUALITY)
    );

    if (!blob || blob.size >= file.size) {
      const fallbackUrl = await fileToDataUrl(file);
      return {
        file,
        previewUrl: fallbackUrl,
        originalBytes,
        compressedBytes: file.size,
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || `capture-${Date.now()}`;
    const compressedFile = new File([blob], `${baseName}.webp`, {
      type: "image/webp",
    });
    const previewUrl = await fileToDataUrl(compressedFile);

    return {
      file: compressedFile,
      previewUrl,
      originalBytes,
      compressedBytes: compressedFile.size,
    };
  } catch {
    const fallbackUrl = await fileToDataUrl(file);
    return {
      file,
      previewUrl: fallbackUrl,
      originalBytes,
      compressedBytes: file.size,
    };
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("이미지를 읽을 수 없습니다."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
