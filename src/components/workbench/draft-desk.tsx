"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useObject } from "@ai-sdk/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { operatorName, withAudit } from "@/lib/cases/audit";
import { qaReportSchema, type CaseRecord, type Draft, type Playbook, type StoredQAReport } from "@/lib/schemas/case";
import { MarkdownView } from "@/components/workbench/markdown-view";

export function DraftDesk({
  record,
  playbook,
  onSave,
}: {
  record: CaseRecord;
  playbook: Playbook;
  onSave: (next: CaseRecord) => Promise<void>;
}) {
  const [templateId, setTemplateId] = useState(playbook.deliverables[0]?.id ?? "");
  const [activeId, setActiveId] = useState(record.drafts[0]?.id ?? "");
  const [streaming, setStreaming] = useState("");
  const [busy, setBusy] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [edited, setEdited] = useState<{ id: string; body: string } | null>(null);
  const draft = record.drafts.find((item) => item.id === activeId) ?? record.drafts[0];
  const report = record.qaReports.find((item) => item.draftId === draft?.id);
  const { object, submit, isLoading, error, stop } = useObject({
    api: "/api/qa",
    schema: qaReportSchema,
    onFinish: ({ object: finished }) => {
      const parsed = qaReportSchema.safeParse(finished);
      if (!parsed.success || !draft) return;
      const stored: StoredQAReport = {
        ...parsed.data,
        id: crypto.randomUUID(),
        draftId: draft.id,
        createdAt: new Date().toISOString(),
        model: "expert-review",
      };
      const status = parsed.data.blockingIssues.length ? "blocked" : draft.status;
      const drafts = record.drafts.map((item) => (item.id === draft.id ? { ...item, status } : item));
      void onSave(
        withAudit(
          { ...record, drafts, qaReports: [stored, ...record.qaReports], status: "drafting" },
          "ai_qa",
          parsed.data.blockingIssues.length ? "Second opinion found a blocking issue." : "Second opinion found no blocking issue.",
          { route: "/api/qa", decision: parsed.data.recommendation },
        ),
      );
    },
  });

  async function generate() {
    if (!record.briefing) {
      toast.error("Generate a briefing before drafting.");
      return;
    }
    const template = playbook.deliverables.find((item) => item.id === templateId);
    if (!template) return;
    setBusy(true);
    setStreaming("");
    const response = await fetch("/api/draft", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        playbookId: record.playbookId,
        templateId,
        intake: record.intake,
        documents: record.documents.map((document) => ({
          filename: document.filename,
          text: record.redactPii ? document.redactedText : document.text,
        })),
        redactPii: record.redactPii,
        briefing: record.briefing,
        currentDraft: draft?.templateId === templateId ? draft.bodyMarkdown : undefined,
      }),
    });
    if (!response.ok || !response.body) {
      setBusy(false);
      const body = await response.json().catch(() => null);
      toast.error(body?.error?.message ?? "The draft did not start.");
      return;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let body = "";
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      body += decoder.decode(chunk.value, { stream: true });
      setStreaming(body);
    }
    setBusy(false);
    const now = new Date().toISOString();
    const nextDraft: Draft = draft && draft.templateId === templateId
      ? { ...draft, bodyMarkdown: body, status: "editing", updatedAt: now }
      : {
          id: crypto.randomUUID(),
          templateId,
          title: template.name,
          bodyMarkdown: body,
          status: "editing",
          createdAt: now,
          updatedAt: now,
        };
    setActiveId(nextDraft.id);
    setStreaming("");
    const drafts = record.drafts.some((item) => item.id === nextDraft.id)
      ? record.drafts.map((item) => (item.id === nextDraft.id ? nextDraft : item))
      : [nextDraft, ...record.drafts];
    await onSave(
      withAudit({ ...record, drafts, status: "drafting" }, "ai_draft", `Drafted ${template.name}.`, { route: "/api/draft" }),
    );
  }

  function applyFix(fix: string) {
    if (!draft || !fix) return;
    const base = edited?.id === draft.id ? edited.body : draft.bodyMarkdown;
    if (base.includes(fix)) return;
    const next = `${base.trim()}\n\n${fix}`;
    setEdited({ id: draft.id, body: next });
    updateBody(next);
  }

  function updateBody(bodyMarkdown: string) {
    if (!draft) return;
    const drafts = record.drafts.map((item) =>
      item.id === draft.id ? { ...item, bodyMarkdown, status: "editing" as const, updatedAt: new Date().toISOString() } : item,
    );
    void onSave(withAudit({ ...record, drafts }, "draft_edited", "Edited the draft."));
  }

  function markReady() {
    if (!draft || !report || report.blockingIssues.length > 0) return;
    const drafts = record.drafts.map((item) => (item.id === draft.id ? { ...item, status: "ready" as const } : item));
    void onSave(withAudit({ ...record, drafts, status: "ready" }, "ready", `Marked ${draft.title} ready to send.`));
  }

  function confirmOverride() {
    if (!draft || reason.trim().length < 20) {
      toast.error("Write at least 20 characters explaining the override.");
      return;
    }
    const drafts = record.drafts.map((item) =>
      item.id === draft.id
        ? {
            ...item,
            status: "ready_override" as const,
            override: { at: new Date().toISOString(), operatorName: operatorName(), reason: reason.trim() },
          }
        : item,
    );
    void onSave(
      withAudit({ ...record, drafts, status: "ready" }, "override", `Override logged for ${draft.title}.`, {
        decision: "ready_override",
      }),
    );
    setOverrideOpen(false);
    setReason("");
  }

  const reduce = useReducedMotion();
  const editedBody = edited && edited.id === draft?.id ? edited.body : null;
  const shown = streaming || editedBody || draft?.bodyMarkdown || "";
  const liveReport = object ?? report;
  const blocking = (liveReport && "blockingIssues" in liveReport ? liveReport.blockingIssues : []) ?? [];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {playbook.deliverables.map((template) => (
          <Button
            key={template.id}
            type="button"
            variant={template.id === templateId ? "default" : "outline"}
            onClick={() => setTemplateId(template.id)}
          >
            {template.name}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void generate()} disabled={busy || !record.briefing}>
          {busy ? "Drafting…" : "Generate draft"}
        </Button>
        {draft ? (
          <Button type="button" variant="outline" disabled={isLoading || !draft.bodyMarkdown.trim()} onClick={() => submit(qaPayload(record, draft))}>
            {isLoading ? "Reviewing…" : "Second opinion"}
          </Button>
        ) : null}
        {isLoading ? (
          <Button type="button" variant="outline" onClick={() => stop()}>
            Stop
          </Button>
        ) : null}
      </div>
      {!record.briefing ? <p className="text-sm text-muted-foreground">The briefing has to exist before a draft can quote it.</p> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="space-y-3">
      <Label htmlFor="draft-body">Draft</Label>
      {busy && !streaming ? <div className="h-24 animate-pulse rounded-xl bg-muted" aria-hidden="true" /> : null}
      <Textarea
        id="draft-body"
        value={shown}
        onChange={(event) => {
          if (draft) setEdited({ id: draft.id, body: event.target.value });
        }}
        onBlur={() => {
          if (draft && edited?.id === draft.id && edited.body !== draft.bodyMarkdown) updateBody(edited.body);
        }}
        className="min-h-64 font-mono text-sm"
      />
      {draft ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(draft.bodyMarkdown).then(() => toast.success("Copied."))}>
            Copy
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const blob = new Blob([draft.bodyMarkdown], { type: "text/markdown" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = `${draft.title.toLowerCase().replace(/\s+/g, "-")}.md`;
              link.click();
              URL.revokeObjectURL(url);
            }}
          >
            Download .md
          </Button>
          <Button nativeButton={false} render={<Link href={`/cases/${record.id}/print?draft=${draft.id}`} />}>
            Print view
          </Button>
          <Button type="button" disabled={!report || report.blockingIssues.length > 0 || report.recommendation !== "ready"} onClick={markReady}>
            Ready to send
          </Button>
          <Button type="button" variant="outline" disabled={!report || report.blockingIssues.length === 0} onClick={() => setOverrideOpen(true)}>
            Override and log it
          </Button>
        </div>
      ) : null}
      {draft?.status === "ready_override" ? (
        <motion.p initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-sm">
          Ready, override logged.
        </motion.p>
      ) : null}
      {draft?.status === "ready" ? (
        <motion.p initial={reduce ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="text-sm text-success">
          Ready to send.
        </motion.p>
      ) : null}
      {error ? <p className="text-sm text-danger">The reviewer could not finish. The draft was not marked ready.</p> : null}
      {draft ? <MarkdownView markdown={draft.bodyMarkdown} /> : null}
      </div>
      <div className="space-y-3">
      {isLoading && !liveReport ? <div className="h-40 animate-pulse rounded-xl bg-muted" aria-label="Reviewing the draft" /> : null}
      {liveReport && "summary" in liveReport && liveReport.summary ? (
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-sm leading-6">{liveReport.summary}</p>
          <ul className="mt-3 space-y-3">
            {liveReport.criteria?.map((item) =>
              item ? (
                <li key={item.criterionId} className="text-sm">
                  <span className={item.result === "pass" ? "font-medium text-success" : "font-medium text-danger"}>
                    {item.result === "pass" ? "Pass" : "Fail"}
                  </span>
                  <span className="text-muted-foreground"> · {item.criterionId}.</span> {item.finding}
                  {item.fix ? <span className="mt-1 block text-muted-foreground">Fix: {item.fix}</span> : null}
                  {item.fix && item.result === "fail" && draft ? (
                    <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => applyFix(item.fix ?? "")}>
                      Apply fix
                    </Button>
                  ) : null}
                </li>
              ) : null,
            )}
          </ul>
          {blocking.length ? (
            <div className="mt-3 text-sm">
              <p className="font-medium text-danger">Blocking</p>
              <ul className="list-disc pl-5">
                {blocking.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
      </div>
      </div>
      <Dialog open={overrideOpen} onOpenChange={setOverrideOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send with a logged override</DialogTitle>
            <DialogDescription>
              Blocking issues are still open. Write why you are marking this ready anyway. The reason stays on the case timeline.
            </DialogDescription>
          </DialogHeader>
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Override reason" />
          <DialogFooter>
            <Button type="button" onClick={confirmOverride}>
              Log override
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function qaPayload(record: CaseRecord, draft: Draft) {
  return {
    playbookId: record.playbookId,
    templateId: draft.templateId,
    draftBody: draft.bodyMarkdown,
    intake: record.intake,
    documents: record.documents.map((document) => ({
      filename: document.filename,
      text: record.redactPii ? document.redactedText : document.text,
    })),
    redactPii: record.redactPii,
    briefing: record.briefing,
  };
}
