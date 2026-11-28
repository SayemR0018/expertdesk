import type { CaseRecord } from "@/lib/schemas/case";

const LABELS: Record<CaseRecord["audit"][number]["kind"], string> = {
  case_created: "Opened",
  intake_saved: "Intake saved",
  image_withheld: "Image held back",
  ai_briefing: "Briefing",
  ai_chat: "Copilot",
  ai_draft: "Draft",
  ai_qa: "Second opinion",
  draft_edited: "Edit",
  ready: "Ready",
  override: "Override",
  escalation_acknowledged: "Escalation",
  export: "Export",
  import: "Import",
};

export function Timeline({ record }: { record: CaseRecord }) {
  if (!record.audit.length) return <p className="text-sm text-muted-foreground">No events yet.</p>;
  return (
    <ol className="space-y-3">
      {record.audit.map((event) => (
        <li key={event.id} className="rounded-lg border border-border bg-card px-3 py-2">
          <p className="text-xs text-muted-foreground">
            {LABELS[event.kind]} · {new Date(event.at).toLocaleString()}
          </p>
          <p className="text-sm leading-6">{event.summary}</p>
        </li>
      ))}
    </ol>
  );
}
