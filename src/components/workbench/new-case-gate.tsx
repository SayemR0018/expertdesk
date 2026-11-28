"use client";

import { useSearchParams } from "next/navigation";
import { NewCaseForm } from "@/components/workbench/new-case-form";

export function NewCaseGate() {
  const params = useSearchParams();
  return <NewCaseForm initialPlaybookId={params.get("playbook") ?? undefined} />;
}
