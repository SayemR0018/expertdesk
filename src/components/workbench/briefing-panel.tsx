"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useObject } from "@ai-sdk/react";
import { Button } from "@/components/ui/button";
import { EscalationPill } from "@/components/workbench/escalation-pill";
import { withAudit } from "@/lib/cases/audit";
import { briefingSchema, type Briefing, type CaseRecord } from "@/lib/schemas/case";

export function BriefingPanel({
  record,
  autoStart,
  onSave,
}: {
  record: CaseRecord;
  autoStart: boolean;
  onSave: (next: CaseRecord) => Promise<void>;
}) {
  const router = useRouter();
  const recordRef = useRef(record);
  const started = useRef(false);
  useEffect(() => {
    recordRef.current = record;
  }, [record]);
  const { object, submit, isLoading, error, stop } = useObject({
    api: "/api/briefing",
    schema: briefingSchema,
    fetch: async (input, init) => {
      const response = await fetch(input, init);
      if (response.status === 401) router.push("/unlock");
      return response;
    },
    onFinish: ({ object: finished }) => {
      const parsed = briefingSchema.safeParse(finished);
      if (!parsed.success) return;
      const current = recordRef.current;
      let next: CaseRecord = {
        ...current,
        briefing: parsed.data,
        status: parsed.data.escalation.decision === "escalate_required" ? "escalated" : "briefed",
      };
      next = withAudit(next, "ai_briefing", `Briefing finished: ${parsed.data.escalation.decision.replaceAll("_", " ")}.`, {
        route: "/api/briefing",
        decision: parsed.data.escalation.decision,
      });
      if (current.image && current.redactPii) {
        next = withAudit(next, "image_withheld", "The image stayed on this browser because redaction was on.");
      }
      void onSave(next);
    },
  });

  function run() {
    submit({
      playbookId: record.playbookId,
      intake: record.intake,
      documents: record.documents.map((document) => ({
        filename: document.filename,
        text: record.redactPii ? document.redactedText : document.text,
      })),
      redactPii: record.redactPii,
    });
  }

  useEffect(() => {
    if (!autoStart || record.briefing || started.current) return;
    started.current = true;
    run();
    // The first visit with ?generate=1 should ask once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const briefing = (object as Briefing | undefined) ?? record.briefing;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {briefing?.escalation?.decision ? <EscalationPill decision={briefing.escalation.decision} /> : null}
          {briefing?.escalation?.confidence != null ? (
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="h-1.5 w-28 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-foreground"
                  style={{ width: `${Math.round(briefing.escalation.confidence * 100)}%` }}
                />
              </span>
              <span>Confidence {Math.round(briefing.escalation.confidence * 100)}%</span>
            </span>
          ) : null}
        </div>
        <div className="flex gap-2">
          {isLoading ? (
            <Button type="button" variant="outline" onClick={() => stop()}>
              Stop
            </Button>
          ) : (
            <Button type="button" onClick={run}>
              {record.briefing ? "Regenerate briefing" : "Generate briefing"}
            </Button>
          )}
        </div>
      </div>
      {isLoading && !briefing ? (
        <div className="space-y-3" aria-busy="true" aria-label="Reading the packet">
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded-lg bg-muted" />
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="space-y-2 text-sm text-copper">
          <p>The expert could not finish the briefing. Nothing new was marked ready.</p>
          <Button type="button" variant="outline" onClick={run}>
            Retry
          </Button>
        </div>
      ) : null}
      {briefing ? (
        <BriefingBody
          briefing={briefing}
          acknowledged={record.audit.some((event) => event.kind === "escalation_acknowledged")}
          onAcknowledge={() => {
            const current = recordRef.current;
            void onSave(
              withAudit(
                current,
                "escalation_acknowledged",
                "A credentialed person has to take this case before anything is sent.",
                { decision: "escalate_required" },
              ),
            );
          }}
        />
      ) : null}
    </section>
  );
}

function BriefingBody({
  briefing,
  acknowledged,
  onAcknowledge,
}: {
  briefing: Partial<Briefing>;
  acknowledged: boolean;
  onAcknowledge: () => void;
}) {
  return (
    <div className="space-y-6">
      {briefing.situationSummary ? <p className="text-sm leading-6">{briefing.situationSummary}</p> : null}
      {briefing.escalation?.reasons?.length ? (
        <ul className="list-disc space-y-1 pl-5 text-sm leading-6">
          {briefing.escalation.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      {briefing.escalation?.decision === "escalate_required" ? (
        acknowledged ? (
          <p className="text-sm">Escalation acknowledged. Hand this case to a credentialed person before anything is sent.</p>
        ) : (
          <Button type="button" onClick={onAcknowledge}>
            Acknowledge escalation
          </Button>
        )
      ) : null}
      <FactList title="Key facts" items={briefing.keyFacts?.map((fact) => fact && (
        <div key={fact.fact}>
          <p>{fact.fact}</p>
          {fact.sourceSnippet ? (
            <blockquote className="mt-1 border-l-2 border-border pl-3 font-mono text-xs leading-5 text-muted-foreground">
              {fact.sourceSnippet}
              {fact.sourceLabel ? ` — ${fact.sourceLabel}` : ""}
            </blockquote>
          ) : null}
        </div>
      ))} />
      <FactList title="Ask for this" items={briefing.missingInformation?.map((item) => item && (
        <div key={item.what} className="space-y-2">
          <p>{item.what}</p>
          {item.askWording ? (
            <div className="flex items-start justify-between gap-3 rounded-lg bg-muted p-3">
              <p className="text-sm leading-6">{item.askWording}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(item.askWording ?? "")}>
                Copy
              </Button>
            </div>
          ) : null}
        </div>
      ))} />
      <FactList title="Risks" items={briefing.riskFlags?.map((flag) => flag && (
        <p key={flag.title}>
          <span className="font-medium">{flag.severity}: </span>
          {flag.title}. {flag.detail}
        </p>
      ))} />
      <ol className="space-y-3">
        {briefing.actionPlan?.map((step) =>
          step ? (
            <li key={`${step.step}-${step.action}`} className="rounded-xl border border-border bg-surface p-3">
              <p className="text-sm font-medium">
                {step.step}. {step.action}
              </p>
              {step.whyItMatters ? (
                <details open className="mt-2">
                  <summary className="cursor-pointer text-xs text-muted-foreground">Why this matters</summary>
                  <p className="mt-1 text-sm text-muted-foreground">{step.whyItMatters}</p>
                </details>
              ) : null}
            </li>
          ) : null,
        )}
      </ol>
      {briefing.jargon?.length ? (
        <dl className="grid gap-2">
          {briefing.jargon.map((entry) =>
            entry ? (
              <div key={entry.term}>
                <dt className="text-sm font-medium">{entry.term}</dt>
                <dd className="text-sm text-muted-foreground">{entry.plain}</dd>
              </div>
            ) : null,
          )}
        </dl>
      ) : null}
      {briefing.verify?.length ? (
        <div>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Verify</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {briefing.verify.map((item) =>
              item ? (
                <li key={item.claim}>
                  {item.claim} — verify with {item.verifyWith}
                </li>
              ) : null,
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function FactList({ title, items }: { title: string; items?: (ReactNode | null | undefined | false)[] }) {
  const visible = items?.filter(Boolean) ?? [];
  if (!visible.length) return null;
  return (
    <div>
      <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">{title}</p>
      <div className="mt-2 space-y-3">{visible}</div>
    </div>
  );
}
