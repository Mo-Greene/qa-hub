import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiRequestAuthorized } from "@/lib/supabase/server";
import { generateJsonWithAi } from "@/lib/ai/provider";

const RequestSchema = z.object({
  targetUrl: z.string().optional().default(""),
  featureSpec: z.string().min(5, "기획 내용 또는 변경 사항을 5자 이상 입력해 주세요."),
  teams: z
    .array(z.object({ code: z.string(), name: z.string() }))
    .min(1),
});

interface GeneratedItem {
  team_code: string;
  category: string;
  title: string;
  description: string;
  check_method: string;
  priority: "critical" | "high" | "medium" | "low";
}

function buildFallbackChecklist(
  featureSpec: string,
  teams: Array<{ code: string; name: string }>
): GeneratedItem[] {
  const shortSpec = featureSpec.replace(/\s+/g, " ").slice(0, 60);
  const templatesByCode: Record<string, Omit<GeneratedItem, "team_code">> = {
    UI_UX: {
      category: "반응형/UI",
      title: `[신규 기능] 모바일·PC 레이아웃 및 인터랙션 상태 검증 (${shortSpec})`,
      description: "신규/변경 화면의 버튼 정렬, 모달, 에러·로딩 UI가 디자인 시안과 일치하는지 확인합니다.",
      check_method: "390px 모바일 및 1440px 데스크톱 뷰포트 교차 확인",
      priority: "high",
    },
    DEV: {
      category: "기능/예외처리",
      title: `[신규 기능] 입력 유효성·권한·네트워크 에러 처리 검증 (${shortSpec})`,
      description: "잘못된 입력값, 중복 클릭, 비로그인 접근, API 실패 시 예외 처리가 안전한지 확인합니다.",
      check_method: "개발자도구 Network Throttling 및 엣지케이스 입력 테스트",
      priority: "critical",
    },
    DA: {
      category: "이벤트 트래킹",
      title: `[신규 기능] 핵심 클릭 및 전환 이벤트(dataLayer/GA4) 발화 검증`,
      description: "신규 UI의 주요 CTA 클릭 및 완료 시점에 정의된 이벤트명과 파라미터가 누락 없이 전송되는지 확인합니다.",
      check_method: "GTM Preview 및 GA4 DebugView 확인",
      priority: "high",
    },
    DE: {
      category: "로그/스키마",
      title: `[신규 기능] 신규 이벤트/트랜잭션 데이터 적재 및 스키마 정합성 확인`,
      description: "신규 기능에서 발생한 로그와 DB 레코드가 분석 파이프라인에 타입 오류 없이 적재되는지 확인합니다.",
      check_method: "스테이징 데이터 웨어하우스 테이블 샘플 쿼리 검증",
      priority: "high",
    },
    PM: {
      category: "비즈니스 E2E",
      title: `[신규 기능] 사용자 핵심 시나리오 및 정책 문구 최종 검수`,
      description: "기획서의 요구사항, 안내 문구, 예외 정책이 실제 화면에 정확히 반영되었는지 검증합니다.",
      check_method: "기획서 대비 실사용 시나리오 리허설",
      priority: "critical",
    },
  };

  return teams.map((team) => {
    const base = templatesByCode[team.code] ?? {
      category: "팀별 점검",
      title: `[${team.name}] ${shortSpec} 관련 핵심 품질 검증`,
      description: `${team.name} 관점에서 변경 사항의 정상 동작과 사이드 이펙트를 점검합니다.`,
      check_method: "스테이징 환경 실사용 점검",
      priority: "medium" as const,
    };
    return {
      team_code: team.code,
      ...base,
    };
  });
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

    const { targetUrl, featureSpec, teams } = parsed.data;
    const teamGuide = teams.map((t) => `${t.code}(${t.name})`).join(", ");

    const systemPrompt = `당신은 IT 기업의 시니어 QA 리드입니다.
입력된 웹서비스 URL과 변경/기획 내용을 분석하여 각 직군(팀)별로 실무에 바로 적용할 수 있는 구체적인 QA 체크리스트를 한국어로 생성하세요.
반드시 아래 JSON 스키마만 출력하세요:
{
  "items": [
    {
      "team_code": "팀 코드 (${teams.map((t) => t.code).join("|")})",
      "category": "짧은 카테고리명",
      "title": "구체적인 점검 항목 제목",
      "description": "통과/실패 판단 기준 설명",
      "check_method": "실제 테스트 확인 방법",
      "priority": "critical | high | medium | low"
    }
  ]
}
각 팀당 1~3개씩, 총 6~12개의 실효성 높은 항목을 생성하세요.`;

    const userPrompt = `대상 URL: ${targetUrl || "미지정"}
참여 직군: ${teamGuide}
기획/변경 내용:
${featureSpec}`;

    const aiResult = await generateJsonWithAi<{ items: GeneratedItem[] }>(
      systemPrompt,
      userPrompt
    );

    if (aiResult && Array.isArray(aiResult.items) && aiResult.items.length > 0) {
      return NextResponse.json({
        source: "gemini",
        items: aiResult.items,
      });
    }

    return NextResponse.json({
      source: "fallback",
      items: buildFallbackChecklist(featureSpec, teams),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "AI 체크리스트 생성 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
