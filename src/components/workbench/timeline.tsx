import {
  Check,
  FilePen,
  FileText,
  Flag,
  ImageOff,
  MessageSquare,
  Scale,
  ShieldAlert,
  Sparkles,
  Upload,
  Download,
  FolderPlus,
} from "lucide-react";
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

const ICONS = {
  case_created: FolderPlus,
  intake_saved: FileText,
  image_withheld: ImageOff,
  ai_briefing: Sparkles,
  ai_chat: MessageSquare,
  ai_draft: FilePen,
  ai_qa: Scale,
  draft_edited: FilePen,
  ready: Check,
  override: ShieldAlert,
  escalation_acknowledged: Flag,
  export: Download,
  import: Upload,
} as const;

export function Timeline({ record }: { record: CaseRecord }) {
  if (!record.audit.length) return <p className="text-sm text-muted-foreground">No events yet.</p>;
  return (
    <ol className="relative space-y-0 border-l border-border pl-6">
      {record.audit.map((event) => {
        const Icon = ICONS[event.kind];
        return (
          <li key={event.id} className="relative pb-5">
            <span className="absolute top-0 -left-[35px] flex size-6 items-center justify-center rounded-full border border-border bg-surface-raised text-foreground">
              <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="text-xs text-muted-foreground">
              {LABELS[event.kind]} · {new Date(event.at).toLocaleString()}
            </p>
            <p className="text-sm leading-6">{event.summary}</p>
          </li>
        );
      })}
    </ol>
  );
}
