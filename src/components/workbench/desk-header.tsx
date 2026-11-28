"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/workbench/logo";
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
    <header className="sticky top-0 z-20 flex flex-col gap-4 border-b border-border bg-background/90 px-4 py-4 backdrop-blur sm:flex-row sm:flex-wrap sm:items-end sm:justify-between md:px-8">
      <div>
        <Link href="/" className="inline-flex items-center gap-2 text-xs tracking-[0.18em] text-muted-foreground uppercase">
          <Logo className="size-6" />
          {kicker}
        </Link>
        <h1 className="font-display mt-2 text-3xl tracking-tight md:text-4xl">{title}</h1>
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
