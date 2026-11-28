"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BriefingPanel } from "@/components/workbench/briefing-panel";
import { CopilotPanel } from "@/components/workbench/copilot-panel";
import { DeskHeader } from "@/components/workbench/desk-header";
import { DraftDesk } from "@/components/workbench/draft-desk";
import { EscalationPill } from "@/components/workbench/escalation-pill";
import { Timeline } from "@/components/workbench/timeline";
import { getCase, saveCase } from "@/lib/cases/db";
import type { CaseRecord, Playbook } from "@/lib/schemas/case";
import { getPlaybook } from "@/playbooks/registry";

export function Workbench({ caseId }: { caseId: string }) {
  const params = useSearchParams();
  const [record, setRecord] = useState<CaseRecord | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void getCase(caseId).then((found) => {
      if (!found) setMissing(true);
      else setRecord(found);
    });
  }, [caseId]);

  async function onSave(next: CaseRecord) {
    setRecord(next);
    await saveCase(next);
  }

  if (missing) {
    return (
      <div>
        <DeskHeader title="Case not on this browser" />
        <p className="px-4 py-6 text-sm">It may have been removed, or it lives in another browser.</p>
      </div>
    );
  }
  if (!record) return <p className="px-4 py-6 text-sm text-muted-foreground">Opening the case…</p>;
  const playbook = getPlaybook(record.playbookId);
  if (!playbook) return <p className="px-4 py-6 text-sm">This playbook is no longer on the desk.</p>;

  return (
    <div>
      <DeskHeader
        title={record.title}
        actions={
          record.briefing ? <EscalationPill decision={record.briefing.escalation.decision} /> : <span className="text-sm text-muted-foreground">No briefing yet</span>
        }
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[16rem_1fr] lg:px-8">
        <aside className="hidden lg:block">
          <CaseFile record={record} playbook={playbook} />
        </aside>
        <div>
          <div className="mb-4 lg:hidden">
            <Sheet>
              <SheetTrigger className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-sm">Case file</SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Case file</SheetTitle>
                </SheetHeader>
                <CaseFile record={record} playbook={playbook} />
              </SheetContent>
            </Sheet>
          </div>
          <Tabs defaultValue="briefing">
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="briefing">Briefing</TabsTrigger>
              <TabsTrigger value="copilot">Copilot</TabsTrigger>
              <TabsTrigger value="deliverables">Deliverables</TabsTrigger>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
            </TabsList>
            <TabsContent value="briefing" className="pt-4">
              <BriefingPanel record={record} autoStart={params.get("generate") === "1"} onSave={onSave} />
            </TabsContent>
            <TabsContent value="copilot" className="pt-4">
              <CopilotPanel record={record} onSave={onSave} />
            </TabsContent>
            <TabsContent value="deliverables" className="pt-4">
              <DraftDesk record={record} playbook={playbook} onSave={onSave} />
            </TabsContent>
            <TabsContent value="timeline" className="pt-4">
              <Timeline record={record} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function CaseFile({ record, playbook }: { record: CaseRecord; playbook: Playbook }) {
  return (
    <div className="space-y-4 text-sm">
      <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">{playbook.name}</p>
      {record.sample ? <p className="text-xs text-copper">Sample — not a real person.</p> : null}
      <dl className="space-y-2">
        {playbook.intakeFields.map((field) => (
          <div key={field.id}>
            <dt className="text-xs text-muted-foreground">{field.label}</dt>
            <dd>{record.intake[field.id] || "—"}</dd>
          </div>
        ))}
      </dl>
      {record.documents.map((document) => (
        <div key={document.id}>
          <p className="text-xs text-muted-foreground">{document.filename}</p>
          <pre className="mt-1 max-h-64 overflow-auto font-mono text-xs leading-5 whitespace-pre-wrap">
            {record.redactPii ? document.redactedText : document.text}
          </pre>
        </div>
      ))}
      {record.image ? (
        <p className="text-xs text-muted-foreground">
          Image {record.image.filename} is stored on this browser{record.image.sentToModel ? " and was sent." : " and was not sent."}
        </p>
      ) : null}
      {record.briefing?.keyFacts?.length ? (
        <div>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Facts</p>
          <ul className="mt-2 space-y-2">
            {record.briefing.keyFacts.map((fact) => (
              <li key={fact.fact}>
                <p>{fact.fact}</p>
                <p className="font-mono text-xs text-muted-foreground">{fact.sourceSnippet}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {record.briefing?.missingInformation?.length ? (
        <div>
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Still missing</p>
          <ul className="mt-2 space-y-2">
            {record.briefing.missingInformation.map((item) => (
              <li key={item.what}>{item.askWording}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div>
        <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Glossary</p>
        <dl className="mt-2 space-y-2">
          {playbook.glossary.map((entry) => (
            <div key={entry.term}>
              <dt className="font-medium">{entry.term}</dt>
              <dd className="text-muted-foreground">{entry.plain}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
