"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { operatorName, setOperatorName } from "@/lib/cases/audit";
import { deleteCase, exportBundle, importBundle, listCases, saveCase } from "@/lib/cases/db";
import type { CaseRecord } from "@/lib/schemas/case";
import { buildSampleCase } from "@/playbooks/samples";
import { playbookList } from "@/playbooks/registry";
import { DeskHeader } from "@/components/workbench/desk-header";
import { EscalationPill } from "@/components/workbench/escalation-pill";

const STATUS_LABEL: Record<CaseRecord["status"], string> = {
  intake: "Intake",
  briefed: "Briefed",
  drafting: "Drafting",
  ready: "Ready",
  escalated: "Escalated",
};

export function Docket() {
  const router = useRouter();
  const [cases, setCases] = useState<CaseRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(operatorName);

  async function refresh() {
    try {
      setCases(await listCases());
      setError(null);
    } catch {
      setError("This browser could not open the local case file.");
    }
  }

  useEffect(() => {
    let cancelled = false;
    listCases()
      .then((rows) => {
        if (!cancelled) setCases(rows);
      })
      .catch(() => {
        if (!cancelled) setError("This browser could not open the local case file.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function openSample(playbookId: string) {
    const sample = buildSampleCase(playbookId, name);
    if (!sample) return;
    await saveCase(sample);
    router.push(`/cases/${sample.id}?generate=1`);
  }

  async function onExport() {
    const bundle = await exportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "expertdesk-cases.json";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Exported the cases on this browser.");
  }

  async function onImport(file: File) {
    try {
      const count = await importBundle(JSON.parse(await file.text()));
      await refresh();
      toast.success(`Imported ${count} case${count === 1 ? "" : "s"}.`);
    } catch {
      toast.error("That file is not an ExpertDesk export.");
    }
  }

  return (
    <div>
      <DeskHeader
        title="The desk"
        actions={
          <>
            <Button nativeButton={false} render={<Link href="/cases/new" />}>
              New case
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex h-8 items-center rounded-lg border border-border bg-background px-2.5 text-sm">
                Try a sample
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {playbookList.map((playbook) => (
                  <DropdownMenuItem key={playbook.id} onClick={() => void openSample(playbook.id)}>
                    {playbook.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Label htmlFor="operator">Name on the audit log</Label>
            <Input
              id="operator"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setOperatorName(event.target.value);
              }}
              className="max-w-xs"
            />
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => void onExport()} disabled={!cases?.length}>
              Export JSON
            </Button>
            <Label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-border px-2.5 text-sm">
              Import
              <input
                type="file"
                accept="application/json"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onImport(file);
                  event.target.value = "";
                }}
              />
            </Label>
          </div>
        </div>

        {error ? (
          <div className="rounded-lg border border-copper/40 bg-copper/10 p-4 text-sm">
            <p>{error}</p>
            <Button type="button" className="mt-3" variant="outline" onClick={() => void refresh()}>
              Try again
            </Button>
          </div>
        ) : null}

        {cases === null && !error ? <p className="text-sm text-muted-foreground">Opening the desk…</p> : null}

        {cases && cases.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12">
            <p className="font-display text-2xl">Nothing on the desk.</p>
            <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
              Start a case from a playbook, or open a fictional sample. Samples are not real people.
            </p>
          </div>
        ) : null}

        {cases && cases.length > 0 ? (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {cases.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link href={`/cases/${item.id}`} className="font-display text-xl hover:underline">
                    {item.title}
                  </Link>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {playbookList.find((playbook) => playbook.id === item.playbookId)?.name ?? item.playbookId}
                    {" · "}
                    {STATUS_LABEL[item.status]}
                    {" · "}
                    {new Date(item.updatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {item.briefing ? <EscalationPill decision={item.briefing.escalation.decision} /> : null}
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={async () => {
                      if (!window.confirm(`Remove “${item.title}” from this browser?`)) return;
                      await deleteCase(item.id);
                      await refresh();
                    }}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}