import {
  calculateScore,
  runLightWebScan,
  validateScanUrl,
} from "@/lib/automation/scanner";
import type {
  AutomationFinding,
  AutomationRunSummary,
  AutomationScreenshot,
} from "@/types/qa";

export interface PlaywrightScanResult {
  score: number;
  summary: AutomationRunSummary;
  findings: AutomationFinding[];
  screenshots: AutomationScreenshot[];
  usedEngine: "playwright" | "light";
}

interface PlaywrightModule {
  chromium: {
    launch: (opts: { headless: boolean }) => Promise<{
      newContext: (opts: { viewport: { width: number; height: number } }) => Promise<{
        newPage: () => Promise<{
          on: (event: string, cb: (...args: unknown[]) => void) => void;
          goto: (url: string, opts: { waitUntil: string; timeout: number }) => Promise<unknown>;
          evaluate: <T>(fn: () => T) => Promise<T>;
          screenshot: (opts: { type: "png"; fullPage: boolean }) => Promise<Buffer>;
        }>;
        close: () => Promise<void>;
      }>;
      close: () => Promise<void>;
    }>;
  };
}

async function tryLoadPlaywright(): Promise<PlaywrightModule | null> {
  try {
    // Next.js 번들러 정적 분석을 우회해 선택적 설치된 playwright를 런타임 로드
    const dynamicImport = new Function("mod", "return import(mod)") as (
      mod: string
    ) => Promise<PlaywrightModule>;
    return await dynamicImport("playwright");
  } catch {
    return null;
  }
}

export async function runPlaywrightDeepScan(
  rawUrl: string
): Promise<PlaywrightScanResult> {
  const url = validateScanUrl(rawUrl);
  const light = await runLightWebScan(url.toString());

  const pw = await tryLoadPlaywright();
  if (!pw) {
    return {
      score: light.score,
      findings: light.findings,
      screenshots: [],
      usedEngine: "light",
      summary: {
        ...light.summary,
        engine_note:
          "Playwright가 아직 설치되지 않아 고속 웹 스캐너 결과로 대체했습니다. 브라우저 심층 진단(콘솔 에러·반응형 캡처·dataLayer)을 활성화하려면 'npm i -D playwright && npx playwright install chromium'을 실행하세요.",
      },
    };
  }

  let browser: Awaited<ReturnType<PlaywrightModule["chromium"]["launch"]>> | null =
    null;

  try {
    browser = await pw.chromium.launch({ headless: true });

    const consoleErrors: string[] = [];
    const networkErrors: string[] = [];
    const screenshots: AutomationScreenshot[] = [];

    // 1. 데스크톱(1440x900) 점검
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const desktopPage = await desktopCtx.newPage();

    desktopPage.on("console", (msg: unknown) => {
      const m = msg as { type: () => string; text: () => string };
      if (m.type() === "error") consoleErrors.push(m.text().slice(0, 180));
    });
    desktopPage.on("pageerror", (err: unknown) => {
      consoleErrors.push(String(err).slice(0, 180));
    });
    desktopPage.on("response", (res: unknown) => {
      const r = res as { status: () => number; url: () => string };
      if (r.status() >= 400) {
        networkErrors.push(`${r.status()} ${r.url().slice(0, 120)}`);
      }
    });

    await desktopPage.goto(url.toString(), {
      waitUntil: "networkidle",
      timeout: 15000,
    });

    const desktopMetrics = await desktopPage.evaluate(() => {
      const w = window as unknown as { dataLayer?: unknown[] };
      const overflow =
        document.documentElement.scrollWidth > window.innerWidth + 4;
      const events = Array.isArray(w.dataLayer)
        ? w.dataLayer
            .map((entry) => {
              if (entry && typeof entry === "object" && "event" in entry) {
                return String((entry as { event: unknown }).event);
              }
              return null;
            })
            .filter((v): v is string => Boolean(v))
        : [];
      return { overflow, events };
    });

    const desktopShot = await desktopPage.screenshot({
      type: "png",
      fullPage: false,
    });
    screenshots.push({
      label: "Desktop (1440x900)",
      viewport: "1440x900",
      data_url: `data:image/png;base64,${desktopShot.toString("base64")}`,
    });
    await desktopCtx.close();

    // 2. 모바일(390x844) 반응형 점검
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto(url.toString(), {
      waitUntil: "networkidle",
      timeout: 15000,
    });

    const mobileOverflow = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 4
    );
    const mobileShot = await mobilePage.screenshot({
      type: "png",
      fullPage: false,
    });
    screenshots.push({
      label: "Mobile (390x844)",
      viewport: "390x844",
      data_url: `data:image/png;base64,${mobileShot.toString("base64")}`,
    });
    await mobileCtx.close();

    const extraFindings: AutomationFinding[] = [
      {
        rule_key: "console_network_errors",
        team_code: "DEV",
        category: "런타임 에러",
        title: "브라우저 콘솔 및 네트워크 4xx/5xx 에러 점검",
        status:
          consoleErrors.length === 0 && networkErrors.length === 0
            ? "pass"
            : "fail",
        detail:
          consoleErrors.length === 0 && networkErrors.length === 0
            ? "콘솔 에러 0건 · 네트워크 실패 요청 0건"
            : `콘솔 에러 ${consoleErrors.length}건 · 네트워크 실패 ${networkErrors.length}건`,
        recommendation:
          consoleErrors.length > 0 || networkErrors.length > 0
            ? "개발자도구 콘솔/네트워크 탭에서 실패한 스크립트 및 API 요청을 조치하세요."
            : undefined,
      },
      {
        rule_key: "responsive_viewport",
        team_code: "UI_UX",
        category: "반응형/뷰포트",
        title: "데스크톱(1440px)·모바일(390px) 가로 넘침 및 렌더링 캡처",
        status: !desktopMetrics.overflow && !mobileOverflow ? "pass" : "fail",
        detail:
          !desktopMetrics.overflow && !mobileOverflow
            ? "데스크톱·모바일 모두 가로 스크롤 넘침 없음 (캡처 2장 저장)"
            : `가로 오버플로우 감지 — 데스크톱: ${desktopMetrics.overflow ? "발생" : "정상"}, 모바일: ${mobileOverflow ? "발생" : "정상"}`,
        recommendation:
          desktopMetrics.overflow || mobileOverflow
            ? "고정 너비(width) 요소나 flex/grid 오버플로우 스타일을 수정하세요."
            : undefined,
      },
      {
        rule_key: "datalayer_events",
        team_code: "DA",
        category: "이벤트 수집",
        title: "브라우저 window.dataLayer 초기화 및 이벤트 스냅샷",
        status: desktopMetrics.events.length > 0 ? "pass" : "warn",
        detail:
          desktopMetrics.events.length > 0
            ? `감지된 dataLayer 이벤트: ${Array.from(new Set(desktopMetrics.events)).join(", ")}`
            : "페이지 초기 로드 시 window.dataLayer 이벤트가 감지되지 않았습니다.",
      },
    ];

    const mergedFindings = [...light.findings, ...extraFindings];
    const passed = mergedFindings.filter((f) => f.status === "pass").length;
    const warned = mergedFindings.filter((f) => f.status === "warn").length;
    const failed = mergedFindings.filter((f) => f.status === "fail").length;

    return {
      score: calculateScore(mergedFindings),
      findings: mergedFindings,
      screenshots,
      usedEngine: "playwright",
      summary: {
        ...light.summary,
        passed,
        warned,
        failed,
        console_errors: consoleErrors.slice(0, 10),
        network_errors: networkErrors.slice(0, 10),
        datalayer_events: Array.from(new Set(desktopMetrics.events)),
        engine_note: "Playwright Chromium 실렌더링 심층 진단이 완료되었습니다.",
      },
    };
  } catch (err) {
    return {
      score: light.score,
      findings: light.findings,
      screenshots: [],
      usedEngine: "light",
      summary: {
        ...light.summary,
        engine_note: `Playwright 실행 중 오류가 발생해 고속 스캐너 결과로 대체했습니다: ${
          err instanceof Error ? err.message : "알 수 없는 오류"
        }`,
      },
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => undefined);
    }
  }
}
