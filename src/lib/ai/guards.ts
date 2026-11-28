import type { Briefing, Playbook, QAReportBody } from "@/lib/schemas/case";
import { scanCitations } from "@/lib/safety/citation-scan";

const LOW_CONFIDENCE = 0.55;

export function applyBriefingGuards(
  briefing: Briefing,
  intake: Record<string, string>,
  playbook: Playbook,
): Briefing {
  const missingRequired = playbook.intakeFields.filter(
    (field) => field.required && !(intake[field.id] ?? "").trim(),
  );
  const original = briefing.escalation.decision;
  let decision = original;
  const reasons = [...briefing.escalation.reasons];

  if (missingRequired.length > 0 && original === "proceed") {
    decision = "review_recommended";
    reasons.push("Required intake is incomplete, so a person should review before anything is sent.");
  }
  if (briefing.escalation.confidence < LOW_CONFIDENCE && original === "proceed") {
    decision = "review_recommended";
    reasons.push("Low confidence; a person should review.");
  }

  return {
    ...briefing,
    escalation: { ...briefing.escalation, decision, reasons },
  };
}

export function applyQaGuards(
  report: QAReportBody,
  draftBody: string,
  source: string,
  playbook: Playbook,
): QAReportBody {
  const hits = scanCitations(draftBody, source);
  const criteria = report.criteria.map((item) => {
    if (item.result === "fail" && !item.fix) {
      return { ...item, fix: "Revise this part so it stays inside the source packet." };
    }
    return item;
  });
  const blocking = new Set(report.blockingIssues);

  for (const item of criteria) {
    const rubric = playbook.rubric.find((entry) => entry.id === item.criterionId);
    if (item.result === "fail" && rubric?.blocking) blocking.add(item.finding);
  }
  for (const hit of hits) blocking.add(hit.message);

  let recommendation = report.recommendation;
  if (blocking.size > 0 && recommendation === "ready") recommendation = "revise";

  return {
    ...report,
    criteria,
    blockingIssues: [...blocking],
    recommendation,
  };
}
