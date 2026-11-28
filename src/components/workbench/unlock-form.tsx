"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/workbench/theme-toggle";

export function UnlockForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">ExpertDesk</p>
        <ThemeToggle />
      </div>
      <h1 className="font-display text-4xl leading-tight">Open the desk</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        One shared passcode. Cases stay in this browser. The expert coaches the person doing the work.
      </p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="passcode">Passcode</Label>
          <Input
            id="passcode"
            type="password"
            autoComplete="current-password"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </div>
        {message ? (
          <p role="alert" className="text-sm text-copper">
            {message}
          </p>
        ) : null}
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Checking…" : "Enter"}
        </Button>
      </form>
    </main>
  );
}
