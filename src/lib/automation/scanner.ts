import * as cheerio from "cheerio";
import type { AutomationFinding, AutomationRunSummary } from "@/types/qa";

const BLOCKED_HOSTS = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "0.0.0.0",
]);

function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h === "::1" || h.endsWith(".local")) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  return false;
}

export function validateScanUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("유효한 URL 형식이 아닙니다. (예: https://yourservice.com)");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("http:// 또는 https:// 프로토콜만 자동 점검할 수 있습니다.");
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host)) {
    throw new Error("보안상 접근이 차단된 호스트 주소입니다.");
  }

  if (process.env.NODE_ENV === "production" && isPrivateHost(host)) {
    throw new Error("운영 환경에서는 내부 사설 네트워크 주소를 스캔할 수 없습니다.");
  }

  return parsed;
}

export interface HtmlAuditOutput {
  seoFinding: AutomationFinding;
  accessibilityFinding: AutomationFinding;
  trackerFinding: AutomationFinding;
  detectedTrackers: string[];
  candidateLinks: string[];
}

export function analyzeHtmlDocument(
  html: string,
  baseUrl: string
): HtmlAuditOutput {
  const $ = cheerio.load(html);

  // 1. SEO & Open Graph 메타태그 점검 (개발팀)
  const title = $("title").first().text().trim();
  const description = $('meta[name="description"]').attr("content")?.trim() ?? "";
  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() ?? "";
  const ogImage = $('meta[property="og:image"]').attr("content")?.trim() ?? "";
  const viewport = $('meta[name="viewport"]').attr("content")?.trim() ?? "";

  const missingSeo: string[] = [];
  if (!title) missingSeo.push("title");
  if (!description) missingSeo.push("meta description");
  if (!ogTitle) missingSeo.push("og:title");
  if (!ogImage) missingSeo.push("og:image");
  if (!viewport) missingSeo.push("meta viewport");

  const seoFinding: AutomationFinding = {
    rule_key: "seo_meta_tags",
    team_code: "DEV",
    category: "SEO/메타태그",
    title: "SEO 및 Open Graph 메타태그 점검",
    status:
      missingSeo.length === 0
        ? "pass"
        : missingSeo.includes("title") || missingSeo.includes("meta viewport")
        ? "fail"
        : "warn",
    detail:
      missingSeo.length === 0
        ? `title("${title.slice(0, 40)}"), description, og:title, og:image, viewport 모두 정상`
        : `누락된 태그: ${missingSeo.join(", ")} (현재 title: "${title.slice(0, 30) || "없음"}")`,
    recommendation:
      missingSeo.length > 0
        ? "검색 노출 및 공유 썸네일을 위해 누락된 메타태그를 <head>에 추가하세요."
        : undefined,
  };

  // 2. 이미지 alt 대체 텍스트 접근성 점검 (UI/UX)
  const imgs = $("img");
  let totalImgs = 0;
  let missingAltImgs = 0;
  imgs.each((_, el) => {
    totalImgs += 1;
    const alt = $(el).attr("alt");
    if (alt === undefined) {
      missingAltImgs += 1;
    }
  });

  const accessibilityFinding: AutomationFinding = {
    rule_key: "image_alt_accessibility",
    team_code: "UI_UX",
    category: "접근성",
    title: "이미지 대체 텍스트(alt) 속성 점검",
    status:
      missingAltImgs === 0
        ? "pass"
        : missingAltImgs > Math.max(2, totalImgs * 0.3)
        ? "fail"
        : "warn",
    detail:
      totalImgs === 0
        ? "초기 HTML 내 <img> 태그가 없습니다."
        : `전체 이미지 ${totalImgs}개 중 alt 속성 누락 ${missingAltImgs}개`,
    recommendation:
      missingAltImgs > 0
        ? "의미 있는 이미지에는 설명 alt 텍스트를, 장식용 이미지에는 alt=''를 지정하세요."
        : undefined,
  };

  // 3. 데이터분석 트래커(GA4, GTM, Pixel, Clarity 등) 탐지 (데이터분석)
  const detectedTrackers: string[] = [];
  const lowerHtml = html.toLowerCase();

  if (
    lowerHtml.includes("googletagmanager.com/gtm.js") ||
    /gtm-[a-z0-9]+/i.test(html)
  ) {
    detectedTrackers.push("Google Tag Manager (GTM)");
  }
  if (
    lowerHtml.includes("googletagmanager.com/gtag/js") ||
    /\bg-[a-z0-9]{6,}\b/i.test(html)
  ) {
    detectedTrackers.push("Google Analytics 4 (GA4)");
  }
  if (lowerHtml.includes("connect.facebook.net") || lowerHtml.includes("fbq(")) {
    detectedTrackers.push("Meta Pixel");
  }
  if (lowerHtml.includes("clarity.ms/tag")) {
    detectedTrackers.push("Microsoft Clarity");
  }
  if (lowerHtml.includes("wcs.naver.net")) {
    detectedTrackers.push("Naver Analytics");
  }
  if (lowerHtml.includes("t1.daumcdn.net/kas") || lowerHtml.includes("kakaoPixel")) {
    detectedTrackers.push("Kakao Pixel");
  }
  if (lowerHtml.includes("amplitude") || lowerHtml.includes("mixpanel")) {
    detectedTrackers.push("Product Analytics (Amplitude/Mixpanel)");
  }

  const trackerFinding: AutomationFinding = {
    rule_key: "analytics_trackers",
    team_code: "DA",
    category: "트래킹 설치",
    title: "GA4 / GTM 및 분석 트래커 스크립트 탐지",
    status: detectedTrackers.length > 0 ? "pass" : "warn",
    detail:
      detectedTrackers.length > 0
        ? `감지된 트래커(${detectedTrackers.length}): ${detectedTrackers.join(", ")}`
        : "초기 HTML에서 GA4/GTM 등 주요 분석 트래커가 감지되지 않았습니다. (CSR 동적 로드인 경우 Playwright 진단을 권장합니다)",
    recommendation:
      detectedTrackers.length === 0
        ? "데이터분석 팀 기준에 따라 GA4/GTM 스크립트 삽입 여부를 확인하세요."
        : undefined,
  };

  // 4. 링크 샘플링 대상 추출
  const linkSet = new Set<string>();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href")?.trim();
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      href.startsWith("javascript:")
    ) {
      return;
    }
    try {
      const resolved = new URL(href, baseUrl);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        linkSet.add(resolved.toString());
      }
    } catch {
      // 잘못된 링크 형식 무시
    }
  });

  return {
    seoFinding,
    accessibilityFinding,
    trackerFinding,
    detectedTrackers,
    candidateLinks: Array.from(linkSet).slice(0, 8),
  };
}

export function auditSecurityHeaders(
  headers: Headers,
  isHttps: boolean
): AutomationFinding {
  const missing: string[] = [];
  const present: string[] = [];

  const checkList: Array<{ key: string; label: string; httpsOnly?: boolean }> = [
    { key: "content-security-policy", label: "CSP" },
    { key: "strict-transport-security", label: "HSTS", httpsOnly: true },
    { key: "x-content-type-options", label: "X-Content-Type-Options" },
    { key: "x-frame-options", label: "X-Frame-Options" },
    { key: "referrer-policy", label: "Referrer-Policy" },
  ];

  for (const item of checkList) {
    if (item.httpsOnly && !isHttps) continue;
    if (headers.get(item.key)) {
      present.push(item.label);
    } else {
      missing.push(item.label);
    }
  }

  const status: AutomationFinding["status"] =
    missing.length === 0
      ? "pass"
      : missing.length >= 3
      ? "fail"
      : "warn";

  return {
    rule_key: "security_headers",
    team_code: "DEV",
    category: "보안 헤더",
    title: "필수 HTTP 보안 헤더 적용 점검",
    status,
    detail:
      missing.length === 0
        ? `적용 완료: ${present.join(", ")}`
        : `적용(${present.length}): ${present.join(", ") || "없음"} · 누락(${missing.length}): ${missing.join(", ")}`,
    recommendation:
      missing.length > 0
        ? "웹 서버 또는 Next.js headers 설정에 누락된 보안 헤더를 추가하세요."
        : undefined,
  };
}

export function calculateScore(findings: AutomationFinding[]): number {
  if (findings.length === 0) return 0;
  let points = 0;
  for (const f of findings) {
    if (f.status === "pass") points += 100;
    else if (f.status === "warn") points += 60;
    else points += 15;
  }
  return Math.round(points / findings.length);
}

export interface LightScanResult {
  score: number;
  summary: AutomationRunSummary;
  findings: AutomationFinding[];
}

async function fetchWithValidatedRedirects(
  initialUrl: URL,
  init: RequestInit,
  maxRedirects = 5
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = initialUrl;

  for (let i = 0; i <= maxRedirects; i += 1) {
    const response = await fetch(currentUrl.toString(), {
      ...init,
      redirect: "manual",
    });

    const isRedirect =
      response.status >= 300 &&
      response.status < 400 &&
      response.headers.get("location");

    if (!isRedirect) {
      return { response, finalUrl: currentUrl.toString() };
    }

    const location = response.headers.get("location")!;
    const resolved = new URL(location, currentUrl).toString();
    currentUrl = validateScanUrl(resolved);
  }

  throw new Error("리다이렉트 횟수가 너무 많아 스캔을 중단했습니다.");
}

export async function runLightWebScan(rawUrl: string): Promise<LightScanResult> {
  const url = validateScanUrl(rawUrl);
  const start = performance.now();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  let response: Response;
  let finalUrl: string;
  try {
    const fetched = await fetchWithValidatedRedirects(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "QA-Hub-Scanner/1.0 (+internal-qa)",
        Accept: "text/html,application/xhtml+xml,*/*",
      },
    });
    response = fetched.response;
    finalUrl = fetched.finalUrl;
  } finally {
    clearTimeout(timer);
  }

  const responseTimeMs = Math.round(performance.now() - start);
  const html = await response.text();

  const httpFinding: AutomationFinding = {
    rule_key: "http_status_speed",
    team_code: "DEV",
    category: "HTTP/가용성",
    title: "HTTP 응답 상태 및 초기 응답 속도(TTFB)",
    status:
      response.status >= 400
        ? "fail"
        : responseTimeMs > 2500
        ? "fail"
        : responseTimeMs > 1500
        ? "warn"
        : "pass",
    detail: `HTTP ${response.status} · 응답 시간 ${responseTimeMs}ms (권장 1500ms 이내)`,
    recommendation:
      response.status >= 400
        ? "대상 URL이 정상 2xx 응답을 반환하는지 서버 로그를 확인하세요."
        : responseTimeMs > 1500
        ? "초기 응답 속도가 느립니다. 캐싱 또는 서버 응답 지연을 점검하세요."
        : undefined,
  };

  const securityFinding = auditSecurityHeaders(
    response.headers,
    url.protocol === "https:"
  );
  const htmlAudit = analyzeHtmlDocument(html, finalUrl || url.toString());

  // 링크 샘플링 검사 (최대 6건 병렬)
  const brokenLinks: string[] = [];
  const sampleLinks = htmlAudit.candidateLinks.slice(0, 6);
  await Promise.all(
    sampleLinks.map(async (linkUrl) => {
      try {
        const safeLinkUrl = validateScanUrl(linkUrl);
        const linkController = new AbortController();
        const t = setTimeout(() => linkController.abort(), 4500);
        try {
          const { response: res } = await fetchWithValidatedRedirects(
            safeLinkUrl,
            {
              method: "HEAD",
              signal: linkController.signal,
            },
            3
          );
          if (res.status >= 400 && res.status !== 405 && res.status !== 403) {
            brokenLinks.push(`${res.status} ${linkUrl}`);
          }
        } finally {
          clearTimeout(t);
        }
      } catch {
        // 외부 사이트 타임아웃이나 차단 호스트는 오탐 방지를 위해 실패로 단정하지 않음
      }
    })
  );

  const linkFinding: AutomationFinding = {
    rule_key: "broken_links",
    team_code: "DEV",
    category: "링크 무결성",
    title: "주요 링크 상태 샘플링 점검",
    status: brokenLinks.length === 0 ? "pass" : "fail",
    detail:
      brokenLinks.length === 0
        ? `샘플링 검사한 주요 링크 ${sampleLinks.length}건 중 404/5xx 깨진 링크 없음`
        : `깨진 링크 ${brokenLinks.length}건 감지: ${brokenLinks.join(", ")}`,
    recommendation:
      brokenLinks.length > 0
        ? "깨진 링크 경로를 수정하거나 정상 페이지로 리다이렉트 처리하세요."
        : undefined,
  };

  const findings: AutomationFinding[] = [
    httpFinding,
    securityFinding,
    htmlAudit.seoFinding,
    htmlAudit.accessibilityFinding,
    htmlAudit.trackerFinding,
    linkFinding,
  ];

  const passed = findings.filter((f) => f.status === "pass").length;
  const warned = findings.filter((f) => f.status === "warn").length;
  const failed = findings.filter((f) => f.status === "fail").length;

  return {
    score: calculateScore(findings),
    summary: {
      http_status: response.status,
      response_time_ms: responseTimeMs,
      passed,
      warned,
      failed,
      detected_trackers: htmlAudit.detectedTrackers,
    },
    findings,
  };
}
