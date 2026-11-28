import type { EscalationDecision } from "@/lib/schemas/case";

const COPY: Record<EscalationDecision, { label: string; className: string }> = {
  proceed: { label: "Proceed, then a person checks", className: "border-success/40 bg-success/10 text-success" },
  review_recommended: { label: "Review recommended", className: "border-warning/40 bg-warning/10 text-warning" },
  escalate_required: { label: "Escalate to a credentialed person", className: "border-danger/40 bg-danger/10 text-danger" },
};

export function EscalationPill({ decision }: { decision: EscalationDecision }) {
  const item = COPY[decision];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${item.className}`}>
      {item.label}
    </span>
  );
}
