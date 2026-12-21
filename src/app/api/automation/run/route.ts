import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiRequestAuthorized } from "@/lib/supabase/server";
import { runLightWebScan } from "@/lib/automation/scanner";
import { runPlaywrightDeepScan } from "@/lib/automation/browserScanner";

const RunSchema = z.object({
  cycleId: z.string().min(1),
  targetUrl: z.string().min(4),
  engine: z.enum(["light", "playwright"]).default("light"),
});

export async function POST(request: Request) {
  try {
    if (!(await isApiRequestAuthorized())) {
      return NextResponse.json(
        { error: "로그인이 필요한 요청입니다." },
        { status: 401 }
      );
    }
    const body = await request.json();
    const parsed = RunSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "점검할 URL과 실행 옵션을 정확히 입력해 주세요." },
        { status: 400 }
      );
    }

    const { cycleId, targetUrl, engine } = parsed.data;

    if (engine === "playwright") {
      const result = await runPlaywrightDeepScan(targetUrl);
      return NextResponse.json({
        id: `run-${Date.now()}`,
        cycle_id: cycleId,
        target_url: targetUrl,
        engine: result.usedEngine,
        status: "completed",
        score: result.score,
        summary: result.summary,
        findings: result.findings,
        screenshots: result.screenshots,
        created_at: new Date().toISOString(),
      });
    }

    const light = await runLightWebScan(targetUrl);
    return NextResponse.json({
      id: `run-${Date.now()}`,
      cycle_id: cycleId,
      target_url: targetUrl,
      engine: "light",
      status: "completed",
      score: light.score,
      summary: light.summary,
      findings: light.findings,
      screenshots: [],
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "자동화 QA 실행 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
