import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiRequestAuthorized } from "@/lib/supabase/server";
import { formatWebhookMessage } from "@/lib/notifications/webhook";

const WebhookPayloadSchema = z.object({
  event: z.enum([
    "cycle_created",
    "critical_issue",
    "team_signoff",
    "incident_created",
    "incident_resolved",
  ]),
  title: z.string().min(1),
  summary: z.string().min(1),
  actor: z.string().optional().default(""),
  url: z.string().optional().default(""),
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
    const parsed = WebhookPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "웹훅 알림 형식이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    const webhookUrl = process.env.QA_WEBHOOK_URL?.trim();
    if (!webhookUrl) {
      return NextResponse.json({ delivered: false, reason: "not_configured" });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(webhookUrl);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        return NextResponse.json({ delivered: false, reason: "invalid_url" });
      }
    } catch {
      return NextResponse.json({ delivered: false, reason: "invalid_url" });
    }

    const formatted = formatWebhookMessage(parsed.data);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(parsedUrl.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: formatted.text,
          title: formatted.title,
          content: formatted.body,
        }),
      });
      return NextResponse.json({
        delivered: res.ok,
        status: res.status,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return NextResponse.json({ delivered: false, reason: "network_error" });
  }
}
