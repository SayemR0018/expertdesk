"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/workbench/logo";
import { ThemeToggle } from "@/components/workbench/theme-toggle";

export function UnlockForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [shake, setShake] = useState(0);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const response = await fetch("/api/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    setPending(false);
    if (response.status === 204) {
      router.push("/");
      router.refresh();
      return;
    }
    const body = await response.json().catch(() => null);
    setMessage(body?.error?.message ?? "The desk did not open.");
    setShake((value) => value + 1);
  }

  return (
    <main className="mesh grid min-h-[calc(100vh-2.75rem)] lg:grid-cols-2">
      <section className="flex flex-col justify-between px-6 py-10 md:px-12 lg:px-16">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo />
            <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">ExpertDesk</p>
          </div>
          <ThemeToggle />
        </div>
        <div className="max-w-lg py-16">
          <p className="text-sm text-muted-foreground">The expert workbench</p>
          <h1 className="font-display mt-3 text-5xl tracking-tight md:text-6xl">Turn any sharp operator into an expert</h1>
          <p className="mt-6 max-w-md text-sm leading-6 text-muted-foreground">
            One shared passcode. Cases stay in this browser. The coach briefs, drafts, and holds the letter until a second opinion clears it.
          </p>
        </div>
      </section>
      <section className="flex items-center bg-surface-raised/80 px-6 py-12 md:px-12">
        <form onSubmit={onSubmit} className="shadow-raised mx-auto w-full max-w-sm rounded-2xl border border-border bg-surface-raised p-6">
          <h2 className="font-display text-3xl">Open the desk</h2>
          <div className="mt-6 space-y-2">
            <Label htmlFor="passcode">Passcode</Label>
            <Input
              key={shake}
              id="passcode"
              type="password"
              autoComplete="current-password"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              aria-invalid={message ? true : undefined}
              className={`h-11 ${message ? "shake" : ""}`}
            />
          </div>
          {message ? (
            <p role="alert" className="mt-3 text-sm text-danger">
              {message}
            </p>
          ) : null}
          <Button type="submit" size="lg" disabled={pending} className="mt-6 h-11 w-full">
            {pending ? "Checking…" : "Enter"}
          </Button>
        </form>
      </section>
    </main>
  );
}
