"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MarkdownView } from "@/components/workbench/markdown-view";
import { Textarea } from "@/components/ui/textarea";
import { withAudit } from "@/lib/cases/audit";
import type { CaseRecord } from "@/lib/schemas/case";

const QUICK = ["Explain like I'm new", "What do I say on the phone?", "What could go wrong?"];
const latestCase = new Map<string, CaseRecord>();

export function CopilotPanel({
  record,
  onSave,
}: {
  record: CaseRecord;
  onSave: (next: CaseRecord) => Promise<void>;
}) {
  latestCase.set(record.id, record);
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, stop, error, regenerate } = useChat({
    id: record.id,
    messages: record.messages as UIMessage[],
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: () => {
        const current = latestCase.get(record.id) ?? record;
        return {
          playbookId: current.playbookId,
          intake: current.intake,
          documents: current.documents.map((document) => ({
            filename: document.filename,
            text: current.redactPii ? document.redactedText : document.text,
          })),
          redactPii: current.redactPii,
          briefing: current.briefing,
        };
      },
    }),
    onFinish: ({ messages: all }) => {
      const current = latestCase.get(record.id) ?? record;
      const next = withAudit({ ...current, messages: all }, "ai_chat", "Asked the copilot a question.", {
        route: "/api/chat",
      });
      void onSave(next);
    },
  });

  const busy = status === "submitted" || status === "streaming";

  function ask(text: string) {
    if (!text.trim() || !record.briefing) return;
    void sendMessage({ text });
    setInput("");
  }

  return (
    <section className="flex min-h-[28rem] flex-col gap-4">
      {!record.briefing ? <p className="text-sm text-muted-foreground">Generate a briefing before you ask the copilot.</p> : null}
      <div className="flex flex-wrap gap-2">
        {QUICK.map((prompt) => (
          <Button key={prompt} type="button" variant="outline" disabled={!record.briefing || busy} onClick={() => ask(prompt)}>
            {prompt}
          </Button>
        ))}
      </div>
      <div className="flex-1 space-y-3">
        {messages.length === 0 ? <p className="text-sm text-muted-foreground">Ask what to do next, or use a prompt above.</p> : null}
        {messages.map((message) => {
          const text = message.parts.map((part) => (part.type === "text" ? part.text : "")).join("\n");
          return (
            <article key={message.id} className="rounded-xl border border-border bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">{message.role === "user" ? "You" : "Expert"}</p>
                {message.role === "assistant" && text ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void navigator.clipboard.writeText(text).then(() => toast.success("Copied."))}>
                    Copy
                  </Button>
                ) : null}
              </div>
              <div className="mt-2">
                {message.role === "assistant" ? <MarkdownView markdown={text} /> : <p className="text-sm leading-6 whitespace-pre-wrap">{text}</p>}
                {busy && message.id === messages.at(-1)?.id ? <span className="caret ml-0.5 inline-block h-4 w-px bg-foreground" /> : null}
              </div>
            </article>
          );
        })}
        {busy && messages.at(-1)?.role !== "assistant" ? <p className="text-sm text-muted-foreground">Writing<span className="caret">…</span></p> : null}
        {error ? (
          <div role="alert" className="text-sm text-copper">
            The expert could not finish. Nothing was marked ready.
            <Button type="button" variant="outline" className="ml-2" onClick={() => void regenerate()}>
              Retry
            </Button>
          </div>
        ) : null}
      </div>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          ask(input);
        }}
      >
        <Textarea
          aria-label="Message the expert"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask about this case"
          disabled={!record.briefing || busy}
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={!record.briefing || busy || !input.trim()}>
            Send
          </Button>
          {busy ? (
            <Button type="button" variant="outline" onClick={() => stop()}>
              Stop
            </Button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
