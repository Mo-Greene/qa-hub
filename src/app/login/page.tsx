"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getPublicAllowedEmailDomain,
  isDemoModeEnabled,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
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
  const demoAllowed = isDemoModeEnabled();
  const allowedDomain = getPublicAllowedEmailDomain();
  const urlError = searchParams.get("error");
  const restrictedDomain = searchParams.get("domain");

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    const supabase = createClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase 설정이 없어 Google 로그인을 사용할 수 없습니다. 로컬 모드로 이용해 주세요."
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
          prompt: "select_account",
          ...(allowedDomain ? { hd: allowedDomain } : {}),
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
            <p className="text-xs text-slate-500">사내 QA 관리</p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-600">
          웹서비스 QA, 결함 관리, 전사이트 장애일지를 관리합니다.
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
              : allowedDomain
              ? `@${allowedDomain} Google 계정으로 로그인`
              : "사내 Google 계정으로 로그인"}
          </button>

          {!supabaseReady && (
            <p className="text-center text-[11px] text-slate-500">
              Supabase 설정 후 Google 로그인을 사용할 수 있습니다.
            </p>
          )}

          {demoAllowed && (
            <>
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
                  소속 팀 선택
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
                  로컬 모드로 시작
                </button>
              </div>
            </>
          )}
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
          불러오는 중...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
