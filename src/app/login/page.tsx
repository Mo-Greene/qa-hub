"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DEMO_PERSONAS, useQa } from "@/lib/data/QaContext";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setDemoPersona } = useQa();
  const [selectedPersonaId, setSelectedPersonaId] = useState(
    DEMO_PERSONAS[0].id
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const supabaseReady = isSupabaseConfigured();
  const urlError = searchParams.get("error");
  const restrictedDomain = searchParams.get("domain");

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    const supabase = createClient();
    if (!supabase) {
      setErrorMsg(
        ".env.local에 Supabase 환경변수가 설정되지 않았습니다. 아래 데모 모드로 바로 체험해 보세요."
      );
      return;
    }

    setLoading(true);
    const nextPath = searchParams.get("next") || "/";
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
      nextPath
    )}`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    if (error) {
      setErrorMsg(`Google 로그인 요청 중 오류가 발생했습니다: ${error.message}`);
      setLoading(false);
    }
  };

  const handleDemoEnter = () => {
    const persona =
      DEMO_PERSONAS.find((p) => p.id === selectedPersonaId) ?? DEMO_PERSONAS[0];
    setDemoPersona(persona);
    document.cookie = "qa_hub_demo=1; path=/; max-age=604800";
    router.push("/");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-200">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">QA Hub</h1>
            <p className="text-xs text-slate-500">
              사내 웹서비스 QA 통합 플랫폼
            </p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-600">
          구글 시트 대신 직군별 표준 QA 체크리스트, Jira 스타일 버그 트래킹,
          URL 자동 점검 및 AI QA 리포트를 한곳에서 관리하세요.
        </p>

        {(urlError || errorMsg) && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              {urlError === "domain_not_allowed"
                ? `허용된 사내 이메일 도메인(${
                    restrictedDomain ? `@${restrictedDomain}` : "지정 도메인"
                  }) 계정으로만 로그인할 수 있습니다.`
                : errorMsg || "로그인 처리 중 오류가 발생했습니다. 다시 시도해 주세요."}
            </div>
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading || !supabaseReady}
            className={`flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold transition ${
              supabaseReady
                ? "bg-slate-900 text-white hover:bg-slate-800"
                : "cursor-not-allowed bg-slate-100 text-slate-400"
            }`}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.34-5.27 4.34-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.2 12.17 3.2 7.12 3.2 3.03 7.29 3.03 12.5s4.09 9.3 9.14 9.3c5.28 0 8.78-3.71 8.78-8.94 0-.6-.06-1.15-.16-1.76z"
              />
            </svg>
            {loading
              ? "Google 계정 연결 중..."
              : "사내 Google 계정으로 로그인"}
          </button>

          {!supabaseReady && (
            <p className="text-center text-[11px] text-slate-500">
              Google OAuth는 <code className="rounded bg-slate-100 px-1">.env.local</code>에 Supabase 키 연결 후 활성화됩니다.
            </p>
          )}

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-slate-400">또는</span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600">
              체험할 소속 팀 선택
            </label>
            <select
              value={selectedPersonaId}
              onChange={(e) => setSelectedPersonaId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
            >
              {DEMO_PERSONAS.map((persona) => (
                <option key={persona.id} value={persona.id}>
                  {persona.full_name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleDemoEnter}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <Sparkles className="h-4 w-4" />
              선택한 팀으로 바로 시작하기
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">포함된 핵심 기능</div>
          <ul className="space-y-1.5">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              UI/UX · 개발 · DA · DE · 사업관리 팀별 표준 QA 체크리스트
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Jira 스타일 칸반/리스트 버그 트래킹 및 스크린샷 첨부
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              웹 URL 자동 진단(보안·SEO·GA/GTM 트래커) 및 AI QA 리포트
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          로그인 화면을 준비 중입니다...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
