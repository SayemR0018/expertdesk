"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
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
import { buildDemoCases } from "@/lib/cases/demo";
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

function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(reduce ? value : 0);
  const text = useTransform(motionValue, (latest) => String(Math.round(latest)));
  useEffect(() => {
    if (reduce) {
      motionValue.set(value);
      return;
    }
    const controls = animate(motionValue, value, { duration: 0.55 });
    return () => controls.stop();
  }, [motionValue, reduce, value]);
  return <motion.span>{text}</motion.span>;
}

function PlaybookArt({ id }: { id: string }) {
  const stroke = "currentColor";
  if (id === "insurance-claim-review") {
    return (
      <svg viewBox="0 0 80 56" className="h-14 w-20 text-brand" aria-hidden="true">
        <path d="M8 28 L40 10 L72 28 V46 H8 Z" fill="none" stroke={stroke} strokeWidth="1.5" />
        <path d="M32 46 V32 H48 V46" fill="none" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  }
  if (id === "public-benefits-screening") {
    return (
      <svg viewBox="0 0 80 56" className="h-14 w-20 text-success" aria-hidden="true">
        <rect x="18" y="8" width="44" height="40" rx="4" fill="none" stroke={stroke} strokeWidth="1.5" />
        <path d="M28 22 H52 M28 30 H48 M28 38 H40" fill="none" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 56" className="h-14 w-20 text-warning" aria-hidden="true">
      <rect x="22" y="6" width="28" height="40" rx="3" fill="none" stroke={stroke} strokeWidth="1.5" />
      <path d="M50 14 H64 V46 H30" fill="none" stroke={stroke} strokeWidth="1.5" />
      <path d="M30 20 H42 M30 28 H42" fill="none" stroke={stroke} strokeWidth="1.5" />
    </svg>
  );
}

export function Docket({ demo = false }: { demo?: boolean }) {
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

  async function loadDemo() {
    const seeded = buildDemoCases(name);
    for (const item of seeded) await saveCase(item);
    await refresh();
    toast.success("Loaded three fictional demo cases.");
  }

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

  const briefed = (cases ?? []).filter((item) => item.briefing);
  const escalations = briefed.filter((item) => item.briefing?.escalation.decision !== "proceed").length;
  const average = briefed.length
    ? Math.round((briefed.reduce((sum, item) => sum + (item.briefing?.escalation.confidence ?? 0), 0) / briefed.length) * 100)
    : 0;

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
            {demo ? (
              <Button type="button" variant="outline" onClick={() => void loadDemo()}>
                Load demo case
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 md:px-8">
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Desk summary">
          {[
            ["Cases", cases?.length ?? 0],
            ["Need a person", escalations],
            ["Avg confidence", average],
          ].map(([label, value]) => (
            <div key={String(label)} className="shadow-soft rounded-2xl border border-border bg-surface-raised px-4 py-4">
              <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">{label}</p>
              <p className="font-display mt-2 text-4xl">
                {cases === null ? "—" : <CountUp value={Number(value)} />}
                {label === "Avg confidence" && briefed.length ? <span className="text-lg text-muted-foreground">%</span> : null}
              </p>
            </div>
          ))}
        </section>
        <section>
          <h2 className="font-display text-2xl">Playbooks</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {playbookList.map((playbook) => (
              <Link
                key={playbook.id}
                href={`/cases/new?playbook=${playbook.id}`}
                className="shadow-soft rounded-2xl border border-border bg-surface-raised p-4 transition hover:-translate-y-0.5 hover:border-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <PlaybookArt id={playbook.id} />
                <p className="font-display mt-3 text-xl">{playbook.name}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{playbook.operatorPromise}</p>
              </Link>
            ))}
          </div>
        </section>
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
          <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-14">
            <p className="font-display text-3xl">Nothing on the desk.</p>
            <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
              Start a case from a playbook, or open a fictional sample. Samples are not real people.
            </p>
            <Button nativeButton={false} render={<Link href="/cases/new" />} className="mt-6">
              New case
            </Button>
          </div>
        ) : null}

        {cases && cases.length > 0 ? (
          <section>
          <h2 className="font-display text-2xl">Recent cases</h2>
          <ul className="shadow-soft mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface-raised">
            {cases.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link href={`/cases/${item.id}`} className="font-display text-xl hover:underline">
                    {item.title}
                  </Link>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span>{playbookList.find((playbook) => playbook.id === item.playbookId)?.name ?? item.playbookId}</span>
                    <span className="rounded-full border border-border px-2 py-0.5 text-xs text-foreground">{STATUS_LABEL[item.status]}</span>
                    <span>{new Date(item.updatedAt).toLocaleString()}</span>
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
          </section>
        ) : null}
      </div>
    </div>
  );
}