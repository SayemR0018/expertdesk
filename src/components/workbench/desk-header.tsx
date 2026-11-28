"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/workbench/theme-toggle";

export function DeskHeader({
  kicker = "ExpertDesk",
  title,
  actions,
}: {
  kicker?: string;
  title: string;
  actions?: ReactNode;
}) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/unlock");
    router.refresh();
  }

  return (
    <header className="flex flex-col gap-4 border-b border-border px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between md:px-8">
      <div>
        <Link href="/" className="text-xs tracking-[0.18em] text-muted-foreground uppercase">
          {kicker}
        </Link>
        <h1 className="font-display mt-1 text-3xl leading-tight md:text-4xl">{title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <ThemeToggle />
        <Button type="button" variant="ghost" onClick={logout}>
          Lock
        </Button>
      </div>
    </header>
  );
}
