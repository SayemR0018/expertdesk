"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MarkdownView } from "@/components/workbench/markdown-view";
import { getCase } from "@/lib/cases/db";
import type { CaseRecord } from "@/lib/schemas/case";

function stripMatchingTitle(markdown: string, title: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  if (lines[0]?.trim() === `# ${title}`) {
    return lines.slice(1).join("\n").replace(/^\n+/, "");
  }
  return markdown;
}

export function PrintView({ caseId }: { caseId: string }) {
  const params = useSearchParams();
  const [record, setRecord] = useState<CaseRecord | null>(null);

  useEffect(() => {
    void getCase(caseId).then((found) => setRecord(found ?? null));
  }, [caseId]);

  const draft = record?.drafts.find((item) => item.id === params.get("draft")) ?? record?.drafts[0];

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <div className="mb-6 print:hidden">
        <Button type="button" onClick={() => window.print()}>
          Print
        </Button>
      </div>
      <h1 className="font-display mt-6 text-4xl">{draft?.title ?? "Draft"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{record?.title}</p>
      <div className="mt-8">
        {draft ? <MarkdownView markdown={stripMatchingTitle(draft.bodyMarkdown, draft.title)} /> : <p>No draft on this case.</p>}
      </div>
    </main>
  );
}
