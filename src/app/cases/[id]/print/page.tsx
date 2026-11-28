import { Suspense } from "react";
import { PrintView } from "@/components/workbench/print-view";

export default function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm">Opening the draft…</p>}>
      <PrintLoader params={params} />
    </Suspense>
  );
}

async function PrintLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintView caseId={id} />;
}
