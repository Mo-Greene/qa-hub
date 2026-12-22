export type WebhookEventType =
  | "cycle_created"
  | "critical_issue"
  | "team_signoff"
  | "incident_created"
  | "incident_resolved";

export interface WebhookEventPayload {
  event: WebhookEventType;
  title: string;
  summary: string;
  actor?: string;
  url?: string;
}

export function formatWebhookMessage(input: WebhookEventPayload): {
  text: string;
  title: string;
  body: string;
} {
  const prefixMap: Record<WebhookEventType, string> = {
    cycle_created: "[QA 시작]",
    critical_issue: "[긴급 결함]",
    team_signoff: "[검수 상태]",
    incident_created: "[장애 접수]",
    incident_resolved: "[장애 조치 완료]",
  };
  const header = `${prefixMap[input.event]} ${input.title}`;
  const lines = [header, input.summary];
  if (input.actor) lines.push(`작성자: ${input.actor}`);
  if (input.url) lines.push(`링크: ${input.url}`);
  const text = lines.join("\n");
  return { text, title: header, body: lines.slice(1).join("\n") };
}

export function sendWebhookNotification(payload: WebhookEventPayload): void {
  if (typeof window === "undefined") return;
  fetch("/api/notifications/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => undefined);
}
