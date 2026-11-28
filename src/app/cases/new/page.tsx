import { Suspense } from "react";
import { NewCaseGate } from "@/components/workbench/new-case-gate";

export default function NewCasePage() {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm text-muted-foreground">Opening the form…</p>}>
      <NewCaseGate />
    </Suspense>
  );
}
