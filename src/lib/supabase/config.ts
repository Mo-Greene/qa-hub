export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      anonKey &&
      url.startsWith("http") &&
      anonKey.length > 10
  );
}

export function isDemoModeEnabled(): boolean {
  if (!isSupabaseConfigured()) {
    return true;
  }
  return process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE !== "false";
}

export function getAllowedEmailDomain(): string | null {
  const domain = process.env.ALLOWED_EMAIL_DOMAIN?.trim().toLowerCase();
  if (!domain) return null;
  return domain.replace(/^@/, "");
}

export function isEmailDomainAllowed(email: string, allowedDomain?: string | null): boolean {
  if (!allowedDomain) return true;
  const normalized = email.trim().toLowerCase();
  const domain = allowedDomain.trim().toLowerCase().replace(/^@/, "");
  return normalized.endsWith(`@${domain}`);
}
