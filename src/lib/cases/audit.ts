import type { AuditEvent, CaseRecord } from "@/lib/schemas/case";

export function withAudit(
  record: CaseRecord,
  kind: AuditEvent["kind"],
  summary: string,
  meta?: AuditEvent["meta"],
): CaseRecord {
  const event: AuditEvent = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    kind,
    summary,
    meta,
  };
  return {
    ...record,
    updatedAt: event.at,
    audit: [event, ...record.audit],
  };
}

export function operatorName(): string {
  if (typeof window === "undefined") return "Operator";
  return window.localStorage.getItem("expertdesk.operator")?.trim() || "Operator";
}

export function setOperatorName(name: string) {
  window.localStorage.setItem("expertdesk.operator", name.trim() || "Operator");
}
