import type { EscalationDecision } from "@/lib/schemas/case";

const COPY: Record<EscalationDecision, { label: string; className: string }> = {
  proceed: { label: "Proceed, then a person checks", className: "border-pine/40 bg-pine/10 text-foreground" },
  review_recommended: { label: "Review recommended", className: "border-copper/40 bg-copper/10 text-foreground" },
  escalate_required: { label: "Escalate to a credentialed person", className: "border-copper bg-copper/15 text-foreground" },
};

export function EscalationPill({ decision }: { decision: EscalationDecision }) {
  const item = COPY[decision];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${item.className}`}>
      {item.label}
    </span>
  );
}
