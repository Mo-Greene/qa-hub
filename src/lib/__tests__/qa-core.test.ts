import { describe, expect, it } from "vitest";
import {
  analyzeHtmlDocument,
  auditSecurityHeaders,
  validateScanUrl,
} from "@/lib/automation/scanner";
import { isEmailDomainAllowed } from "@/lib/supabase/config";
import {
  calculateChecklistStats,
  calculateDowntimeMinutes,
  toSafeHttpUrl,
} from "@/lib/utils/format";
import { formatWebhookMessage } from "@/lib/notifications/webhook";
import type { QaChecklistItem } from "@/types/qa";

describe("자동화 QA 스캐너 분석 로직", () => {
  it("유효하지 않거나 차단된 URL을 거부한다", () => {
    expect(() => validateScanUrl("ftp://example.com")).toThrow();
    expect(() => validateScanUrl("http://169.254.169.254/latest")).toThrow();
    expect(validateScanUrl("https://example.com/shop").hostname).toBe(
      "example.com"
    );
  });

  it("HTML에서 SEO, 이미지 alt, GA4/GTM 트래커를 정확히 탐지한다", () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>사내 커머스</title>
          <meta name="description" content="공식 스토어" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta property="og:title" content="사내 커머스" />
          <meta property="og:image" content="https://example.com/og.png" />
          <script src="https://www.googletagmanager.com/gtm.js?id=GTM-ABCD123"></script>
          <script src="https://www.googletagmanager.com/gtag/js?id=G-12345678"></script>
        </head>
        <body>
          <img src="/hero.png" alt="메인 배너" />
          <img src="/missing.png" />
          <a href="/checkout">결제</a>
        </body>
      </html>
    `;

    const result = analyzeHtmlDocument(html, "https://example.com");
    expect(result.seoFinding.status).toBe("pass");
    expect(result.accessibilityFinding.status).toBe("warn");
    expect(result.trackerFinding.status).toBe("pass");
    expect(result.detectedTrackers).toContain("Google Tag Manager (GTM)");
    expect(result.detectedTrackers).toContain("Google Analytics 4 (GA4)");
    expect(result.candidateLinks).toContain("https://example.com/checkout");
  });

  it("필수 보안 헤더 누락 여부를 판별한다", () => {
    const fullHeaders = new Headers({
      "content-security-policy": "default-src 'self'",
      "strict-transport-security": "max-age=31536000",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin",
    });
    expect(auditSecurityHeaders(fullHeaders, true).status).toBe("pass");

    const emptyHeaders = new Headers();
    expect(auditSecurityHeaders(emptyHeaders, true).status).toBe("fail");
  });
});

describe("사내 Google 로그인 도메인 검증 및 통계 계산", () => {
  it("허용 도메인이 설정되면 해당 회사 이메일만 통과시킨다", () => {
    expect(isEmailDomainAllowed("kim@whitescan.com", "whitescan.com")).toBe(
      true
    );
    expect(isEmailDomainAllowed("KIM@WHITESCAN.COM", "@whitescan.com")).toBe(
      true
    );
    expect(isEmailDomainAllowed("kim@gmail.com", "whitescan.com")).toBe(
      false
    );
    expect(isEmailDomainAllowed("anyone@gmail.com", null)).toBe(true);
  });

  it("N/A 항목을 제외하고 체크리스트 통과율을 계산한다", () => {
    const items = [
      { status: "pass" },
      { status: "pass" },
      { status: "fail" },
      { status: "na" },
    ] as QaChecklistItem[];

    const stats = calculateChecklistStats(items);
    expect(stats.effectiveTotal).toBe(3);
    expect(stats.passRate).toBe(67);
  });

  it("안전한 http/https URL만 외부 링크로 허용한다", () => {
    expect(toSafeHttpUrl("https://example.com/qa")).toBe("https://example.com/qa");
    expect(toSafeHttpUrl("javascript:alert(1)")).toBe("#");
    expect(toSafeHttpUrl("data:text/html,test")).toBe("#");
    expect(toSafeHttpUrl("")).toBe("#");
  });

  it("장애 발생일시와 조치완료일시로 장애시간(분)을 자동 계산한다", () => {
    expect(calculateDowntimeMinutes("2026-12-09 09:10", "2026-12-09 09:50")).toBe(40);
    expect(calculateDowntimeMinutes("2026-12-09T09:10", "2026-12-09T09:00")).toBeNull();
    expect(calculateDowntimeMinutes("2026-12-09 09:10", "")).toBeNull();
  });

  it("웹훅 알림 메시지를 이벤트 유형에 맞게 포맷한다", () => {
    const msg = formatWebhookMessage({
      event: "incident_created",
      title: "서울시 LLM · 로그인",
      summary: "504 Gateway Timeout 발생",
      actor: "박서준",
      url: "https://seoul.whitellm.ai/",
    });
    expect(msg.title).toBe("[장애 접수] 서울시 LLM · 로그인");
    expect(msg.text).toContain("504 Gateway Timeout 발생");
    expect(msg.text).toContain("작성자: 박서준");
  });
});
