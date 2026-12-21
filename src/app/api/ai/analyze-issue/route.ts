import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiRequestAuthorized } from "@/lib/supabase/server";
import { generateJsonWithAi } from "@/lib/ai/provider";

const RequestSchema = z.object({
  memo: z.string().min(3, "정리할 버그 메모를 3자 이상 입력해 주세요."),
  targetUrl: z.string().optional().default(""),
  teams: z.array(z.object({ code: z.string(), name: z.string() })).default([]),
});

interface StructuredIssue {
  title: string;
  description: string;
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
  severity: "blocker" | "critical" | "major" | "minor";
  recommended_team_code: string;
}

function buildFallbackIssue(memo: string, targetUrl: string): StructuredIssue {
  const lower = memo.toLowerCase();
  let teamCode = "DEV";
  if (lower.includes("ga") || lower.includes("gtm") || lower.includes("datalayer") || lower.includes("utm")) {
    teamCode = "DA";
  } else if (lower.includes("로그") || lower.includes("적재") || lower.includes("쿼리") || lower.includes("파이프라인")) {
    teamCode = "DE";
  } else if (lower.includes("레이아웃") || lower.includes("겹침") || lower.includes("모바일") || lower.includes("디자인") || lower.includes("폰트")) {
    teamCode = "UI_UX";
  } else if (lower.includes("문구") || lower.includes("오타") || lower.includes("약관") || lower.includes("정책")) {
    teamCode = "PM";
  }

  const severity: StructuredIssue["severity"] =
    lower.includes("결제") || lower.includes("500") || lower.includes("로그인 불가")
      ? "blocker"
      : lower.includes("에러") || lower.includes("안됨") || lower.includes("누락")
      ? "critical"
      : "major";

  const firstLine = memo.split("\n")[0].trim().slice(0, 70);

  return {
    title: firstLine || "웹서비스 동작 이상 확인 필요",
    description: `QA 중 제보된 내용 요약: ${memo.trim()}`,
    steps_to_reproduce: `1. ${targetUrl || "대상 웹서비스"} 페이지에 접속\n2. 해당 기능 및 조건 수행\n3. 오류/이상 현상 재현 확인`,
    expected_result: "기획 및 표준 QA 기준에 따라 오류 없이 정상 동작해야 함",
    actual_result: memo.trim(),
    severity,
    recommended_team_code: teamCode,
  };
}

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
        { error: parsed.error.issues[0]?.message || "입력값이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    const { memo, targetUrl, teams } = parsed.data;
    const teamList = teams.map((t) => `${t.code}(${t.name})`).join(", ");

    const systemPrompt = `당신은 Jira 버그 티켓을 작성하는 시니어 QA 엔지니어입니다.
사용자가 자유롭게 입력한 버그 메모나 에러 로그를 바탕으로 명확한 한국어 Jira 버그 리포트 JSON을 생성하세요.
반드시 아래 JSON 형식만 출력하세요:
{
  "title": "명확하고 간결한 이슈 제목",
  "description": "원인 추정 및 배경 설명",
  "steps_to_reproduce": "1. ...\\n2. ...\\n3. ...",
  "expected_result": "정상적으로 기대되는 동작",
  "actual_result": "실제로 발생한 문제 현상",
  "severity": "blocker | critical | major | minor",
  "recommended_team_code": "가장 적합한 담당 팀 코드"
}`;

    const userPrompt = `대상 URL: ${targetUrl || "미지정"}
가능한 팀 코드: ${teamList || "UI_UX, DEV, DA, DE, PM"}
버그 메모/로그:
${memo}`;

    const aiResult = await generateJsonWithAi<StructuredIssue>(
      systemPrompt,
      userPrompt
    );

    if (aiResult && aiResult.title) {
      return NextResponse.json({ source: "gemini", ...aiResult });
    }

    return NextResponse.json({
      source: "fallback",
      ...buildFallbackIssue(memo, targetUrl),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "AI 버그 구조화 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
