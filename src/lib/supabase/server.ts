import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  getAllowedEmailDomain,
  isDemoModeEnabled,
  isEmailDomainAllowed,
  isSupabaseConfigured,
} from "./config";

export async function createServerSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: CookieOptions;
          }>
        ) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // 서버 컴포넌트 렌더링 중에는 쿠키 쓰기가 무시될 수 있습니다.
          }
        },
      },
    }
  );
}

/**
 * Supabase가 설정된 실운영 모드에서 비로그인 외부인의 API 무단 호출(AI 크레딧 소진·SSRF)을 차단합니다.
 * 로컬 데모 모드(Supabase 미설정)에서는 그대로 허용합니다.
 */
export async function isApiRequestAuthorized(): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    return true;
  }

  const cookieStore = await cookies();
  if (isDemoModeEnabled() && cookieStore.get("qa_hub_demo")?.value === "1") {
    return true;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return true;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const allowedDomain = getAllowedEmailDomain();
  if (allowedDomain) {
    return Boolean(user.email && isEmailDomainAllowed(user.email, allowedDomain));
  }
  return true;
}
