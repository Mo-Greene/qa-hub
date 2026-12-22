import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  getAllowedEmailDomain,
  isEmailDomainAllowed,
} from "@/lib/supabase/config";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\")
      ? rawNext
      : "/";

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/`);
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  }

  const allowedDomain = getAllowedEmailDomain();
  const email = data.user.email ?? "";
  if (allowedDomain && !isEmailDomainAllowed(email, allowedDomain)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      `${origin}/login?error=domain_not_allowed&domain=${encodeURIComponent(allowedDomain)}`
    );
  }

  // Google OAuth 로그인 후 profiles 테이블 자동 동기화
  const fullName =
    (data.user.user_metadata?.full_name as string | undefined) ||
    (data.user.user_metadata?.name as string | undefined) ||
    email.split("@")[0] ||
    "팀원";

  const avatarUrl =
    (data.user.user_metadata?.avatar_url as string | undefined) ?? null;

  await supabase.from("profiles").upsert(
    {
      id: data.user.id,
      email,
      full_name: fullName,
      avatar_url: avatarUrl,
    },
    { onConflict: "id" }
  );

  return NextResponse.redirect(`${origin}${next}`);
}
