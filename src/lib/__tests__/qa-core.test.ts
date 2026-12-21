import { describe, expect, it } from "vitest";
import {
  analyzeHtmlDocument,
  auditSecurityHeaders,
  validateScanUrl,
} from "@/lib/automation/scanner";
import { isEmailDomainAllowed } from "@/lib/supabase/config";
import { calculateChecklistStats } from "@/lib/utils/format";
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
    expect(isEmailDomainAllowed("kim@mycompany.co.kr", "mycompany.co.kr")).toBe(
      true
    );
    expect(isEmailDomainAllowed("kim@gmail.com", "mycompany.co.kr")).toBe(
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
});
