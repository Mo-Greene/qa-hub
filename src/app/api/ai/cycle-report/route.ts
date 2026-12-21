import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiRequestAuthorized } from "@/lib/supabase/server";
import { generateTextWithAi } from "@/lib/ai/provider";

const RequestSchema = z.object({
  projectName: z.string(),
  cycleTitle: z.string(),
  releaseVersion: z.string(),
  targetUrl: z.string(),
  stats: z.object({
    total: z.number(),
    pass: z.number(),
    fail: z.number(),
    blocked: z.number(),
    passRate: z.number(),
  }),
  teamBreakdown: z.array(
    z.object({
      teamName: z.string(),
      total: z.number(),
      pass: z.number(),
      fail: z.number(),
    })
  ),
  openIssues: z.array(
    z.object({
      issue_key: z.string(),
      title: z.string(),
      severity: z.string(),
      status: z.string(),
      teamName: z.string(),
    })
  ),
  latestAutomationScore: z.number().nullable().optional(),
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
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "리포트 생성에 필요한 QA 사이클 데이터가 부족합니다." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const blockers = d.openIssues.filter(
      (i) => i.severity === "blocker" || i.severity === "critical"
    );

    const systemPrompt = `당신은 사내 웹서비스 QA 총괄 매니저입니다.
주어진 QA 수행 데이터(직군별 통과 현황, 미해결 이슈, 자동화 점수)를 바탕으로 사내 공유용 릴리즈 QA 최종 요약 리포트를 마크다운 형식으로 깔끔하게 작성하세요.
포함 섹션:
1. 배포 판정 (Go / 조건부 Go / No-Go) 및 핵심 근거
2. 직군별 QA 수행 요약
3. 배포 전 필수 조치 이슈 (Blocker/Critical 중심)
4. 향후 QA 개선 제안`;

    const userPrompt = JSON.stringify(d, null, 2);
    const aiText = await generateTextWithAi(systemPrompt, userPrompt);

    if (aiText) {
      return NextResponse.json({ source: "gemini", report: aiText });
    }

    const decision =
      blockers.length > 0
        ? "🔴 No-Go (배포 보류 권장)"
        : d.stats.fail > 0 || d.openIssues.length > 0
        ? "🟡 조건부 Go (잔여 이슈 확인 후 배포)"
        : "🟢 Go (배포 승인 가능)";

    const teamLines = d.teamBreakdown
      .map(
        (t) =>
          `- **${t.teamName}**: 통과 ${t.pass} / 전체 ${t.total}${
            t.fail > 0 ? ` (실패 ${t.fail}건)` : ""
          }`
      )
      .join("\n");

    const issueLines =
      d.openIssues.length === 0
        ? "- 미해결 이슈 없음"
        : d.openIssues
            .map(
              (i) =>
                `- [${i.issue_key}] (${i.severity.toUpperCase()} / ${i.teamName}) ${i.title}`
            )
            .join("\n");

    const fallbackReport = `### ${d.projectName} · ${d.cycleTitle} (${d.releaseVersion}) QA 결과 리포트

**1. 배포 판정: ${decision}**
- 대상 URL: ${d.targetUrl}
- 전체 체크리스트 통과율: **${d.stats.passRate}%** (통과 ${d.stats.pass} / 실패 ${d.stats.fail} / 보류 ${d.stats.blocked} / 총 ${d.stats.total})
- 미해결 이슈: 총 ${d.openIssues.length}건 (Blocker/Critical ${blockers.length}건)${
      d.latestAutomationScore !== null && d.latestAutomationScore !== undefined
        ? `\n- 최근 자동화 QA 점수: **${d.latestAutomationScore}점 / 100점**`
        : ""
    }

**2. 직군별 QA 수행 현황**
${teamLines}

**3. 미해결 주요 이슈**
${issueLines}

**4. 다음 액션**
${
  blockers.length > 0
    ? "- Blocker/Critical 이슈 해결 및 재검증 완료 후 배포를 진행하세요."
    : "- 잔여 항목 최종 확인 후 릴리즈를 진행하고 본 QA 사이클을 완료 처리하세요."
}`;

    return NextResponse.json({ source: "fallback", report: fallbackReport });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "QA 리포트 생성 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
