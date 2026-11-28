"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DeskHeader } from "@/components/workbench/desk-header";
import { operatorName } from "@/lib/cases/audit";
import { saveCase, saveImage } from "@/lib/cases/db";
import { prepareImage } from "@/lib/cases/image";
import { redact, redactField } from "@/lib/safety/redact";
import type { CaseRecord, Playbook } from "@/lib/schemas/case";
import { getPlaybook, playbookList } from "@/playbooks/registry";

export function NewCaseForm({ initialPlaybookId }: { initialPlaybookId?: string }) {
  const router = useRouter();
  const [playbook, setPlaybook] = useState<Playbook | null>(getPlaybook(initialPlaybookId ?? "") ?? null);
  const [dragOver, setDragOver] = useState(false);
  const [intake, setIntake] = useState<Record<string, string>>({});
  const [filename, setFilename] = useState("notice.txt");
  const [documentText, setDocumentText] = useState("");
  const [redactPii, setRedactPii] = useState(true);
  const [image, setImage] = useState<{ filename: string; mediaType: "image/jpeg"; dataBase64: string; blob: Blob } | null>(null);
  const [confirmImage, setConfirmImage] = useState(false);
  const [pending, setPending] = useState(false);

  const preview = useMemo(() => {
    if (!playbook) return "";
    const fields = playbook.intakeFields
      .map((field) => `${field.label}: ${redactPii ? redactField(field.label, intake[field.id] ?? "") : intake[field.id] ?? ""}`)
      .join("\n");
    const body = redactPii ? redact(documentText) : documentText;
    return `${fields}\n\n${body}`.trim();
  }, [playbook, intake, documentText, redactPii]);

  async function onImage(file: File) {
    const prepared = await prepareImage(file);
    if ("error" in prepared) {
      toast.error(prepared.error);
      setImage(null);
      return;
    }
    setImage({ filename: file.name, ...prepared });
  }

  function startGenerate(forceImage: boolean) {
    if (!playbook) return;
    if (image && !redactPii && !forceImage) {
      setConfirmImage(true);
      return;
    }
    void create(forceImage);
  }

  async function create(sendImage: boolean) {
    if (!playbook) return;
    const missing = playbook.intakeFields.filter((field) => field.required && !(intake[field.id] ?? "").trim());
    if (missing.length) {
      toast.error(`Add ${missing[0].label} before generating a briefing.`);
      return;
    }
    setPending(true);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const imageId = crypto.randomUUID();
    const record: CaseRecord = {
      id,
      playbookId: playbook.id,
      title: intake.customerName || intake.claimantName || intake.personName || playbook.name,
      createdAt: now,
      updatedAt: now,
      status: "intake",
      operatorName: operatorName(),
      redactPii,
      intake,
      documents: documentText.trim()
        ? [{ id: crypto.randomUUID(), filename: filename || "notice.txt", text: documentText, redactedText: redact(documentText) }]
        : [],
      image: image
        ? { id: imageId, filename: image.filename, mediaType: image.mediaType, byteSize: image.blob.size, sentToModel: sendImage && !redactPii }
        : undefined,
      messages: [],
      drafts: [],
      qaReports: [],
      audit: [{ id: crypto.randomUUID(), at: now, kind: "case_created", summary: `Opened a ${playbook.name} case.` }],
    };
    await saveCase(record);
    if (image) await saveImage(imageId, image.mediaType, image.blob);
    router.push(`/cases/${id}?generate=1`);
  }

  function readDroppedFile(file: File) {
    if (!file.type.startsWith("text") && !file.name.endsWith(".txt") && !file.name.endsWith(".md")) {
      toast.error("Drop a text notice, or paste it into the box.");
      return;
    }
    setFilename(file.name);
    void file.text().then(setDocumentText);
  }

  if (!playbook) {
    return (
      <div>
        <DeskHeader title="New case" />
        <div className="mx-auto max-w-5xl px-4 py-8 md:px-8">
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Step 1 of 2</p>
          <h2 className="font-display mt-2 text-3xl">Choose a playbook</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {playbookList.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPlaybook(item)}
                className="shadow-soft rounded-2xl border border-border bg-surface-raised p-5 text-left transition hover:-translate-y-0.5 hover:border-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <p className="font-display text-2xl leading-tight">{item.name}</p>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.operatorPromise}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
        <DeskHeader
          title={playbook.name}
          actions={
            <Button type="button" variant="outline" onClick={() => setPlaybook(null)}>
              Back
            </Button>
          }
        />
      <form
        className="mx-auto grid max-w-5xl gap-8 px-4 py-6 md:grid-cols-[1.1fr_0.9fr] md:px-8"
        onSubmit={(event) => {
          event.preventDefault();
          startGenerate(false);
        }}
      >
        <div className="space-y-4">
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Step 2 of 2 · Intake</p>
          {playbook.intakeFields.map((field) => (
            <div key={field.id} className="space-y-2">
              <Label htmlFor={field.id}>
                {field.label}
                {field.required ? "" : " (optional)"}
              </Label>
              {field.type === "long_text" ? (
                <Textarea
                  id={field.id}
                  value={intake[field.id] ?? ""}
                  onChange={(event) => setIntake({ ...intake, [field.id]: event.target.value })}
                  required={field.required}
                />
              ) : field.type === "select" ? (
                <select
                  id={field.id}
                  className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm"
                  value={intake[field.id] ?? ""}
                  required={field.required}
                  onChange={(event) => setIntake({ ...intake, [field.id]: event.target.value })}
                >
                  <option value="">Choose</option>
                  {field.options?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  id={field.id}
                  type={field.type === "date" ? "date" : "text"}
                  inputMode={field.type === "currency" ? "decimal" : undefined}
                  value={intake[field.id] ?? ""}
                  onChange={(event) => setIntake({ ...intake, [field.id]: event.target.value })}
                  required={field.required}
                />
              )}
              <p className="text-xs leading-5 text-muted-foreground">{field.help}</p>
            </div>
          ))}
          <div className="space-y-2">
            <Label htmlFor="filename">Document name</Label>
            <Input id="filename" value={filename} onChange={(event) => setFilename(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="document">Paste the notice</Label>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragOver(false);
                const file = event.dataTransfer.files?.[0];
                if (file) readDroppedFile(file);
              }}
              className={`rounded-2xl border border-dashed p-3 ${dragOver ? "border-foreground bg-muted" : "border-border"}`}
            >
              <p className="mb-2 text-xs text-muted-foreground">Drop a .txt or .md file, or paste the notice below.</p>
              <Textarea id="document" value={documentText} onChange={(event) => setDocumentText(event.target.value)} className="min-h-40" />
              {documentText ? <p className="mt-2 text-xs text-muted-foreground">{filename}</p> : null}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="image">Image, optional</Label>
            <Input
              id="image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onImage(file);
              }}
            />
            <p className="text-xs text-muted-foreground">One image, 4 MB or smaller. It is resized before it can be sent.</p>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-3">
            <div>
              <Label htmlFor="redact">Redact PII before sending</Label>
              <p className="text-xs text-muted-foreground">On by default. Images stay on this browser while this is on.</p>
            </div>
            <Switch id="redact" checked={redactPii} onCheckedChange={setRedactPii} />
          </div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Opening the case…" : "Generate briefing"}
          </Button>
        </div>
        <aside className="shadow-soft h-fit rounded-2xl border border-border bg-surface-raised p-4 lg:sticky lg:top-24">
          <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">What gets masked</p>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            With redaction on, emails, phones, birth dates, and long numbers are replaced before the expert sees them. Dates of service stay.
          </p>
          <pre className="mt-3 max-h-[70vh] overflow-auto font-mono text-xs leading-5 whitespace-pre-wrap">{preview || "The preview appears as you type."}</pre>
        </aside>
      </form>
      <Dialog open={confirmImage} onOpenChange={setConfirmImage}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send this picture to the expert?</DialogTitle>
            <DialogDescription>
              Redaction cannot mask text inside a picture. Sending this image gives the model the pixels. Continue only if the picture has no real identity or health details.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmImage(false)}>
              Keep it local
            </Button>
            <Button
              type="button"
              onClick={() => {
                setConfirmImage(false);
                void create(true);
              }}
            >
              Send the image
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
