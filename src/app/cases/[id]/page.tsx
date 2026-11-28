import { Suspense } from "react";
import { Workbench } from "@/components/workbench/workbench";

export default function CasePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="px-4 py-6 text-sm text-muted-foreground">Opening the case…</p>}>
      <CaseLoader params={params} />
    </Suspense>
  );
}

async function CaseLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Workbench caseId={id} />;
}
