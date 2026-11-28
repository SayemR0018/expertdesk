import { fixtureBriefing, fixtureDraft, fixtureQa } from "@/lib/ai/fixtures";
import type { CaseRecord, EscalationDecision } from "@/lib/schemas/case";
import { getPlaybook } from "@/playbooks/registry";
import { buildSampleCase } from "@/playbooks/samples";

const DECISIONS: EscalationDecision[] = ["review_recommended", "escalate_required", "proceed"];
const CONFIDENCE = [0.72, 0.41, 0.86];

export function buildDemoCases(operator: string): CaseRecord[] {
  return ["medical-billing-denial", "insurance-claim-review", "public-benefits-screening"].flatMap((playbookId, index) => {
    const sample = buildSampleCase(playbookId, operator);
    const playbook = getPlaybook(playbookId);
    if (!sample || !playbook) return [];
    const briefing = fixtureBriefing(
      playbook,
      sample.documents.map((document) => ({ filename: document.filename, text: document.redactedText })),
    );
    briefing.escalation.decision = DECISIONS[index] ?? "review_recommended";
    briefing.escalation.confidence = CONFIDENCE[index] ?? 0.72;
    const now = new Date().toISOString();
    const template = playbook.deliverables[0];
    const draftId = crypto.randomUUID();
    const draftBody = template ? fixtureDraft(playbook, template.name, sample.documents) : "";
    const qa = fixtureQa(playbook);
    const withDraft = index === 0 && template;
    return [
      {
        ...sample,
        status: briefing.escalation.decision === "escalate_required" ? "escalated" : withDraft ? "drafting" : "briefed",
        briefing,
        drafts: withDraft
          ? [
              {
                id: draftId,
                templateId: template.id,
                title: template.name,
                bodyMarkdown: draftBody,
                status: "blocked",
                createdAt: now,
                updatedAt: now,
              },
            ]
          : [],
        qaReports: withDraft
          ? [{ ...qa, id: crypto.randomUUID(), draftId, createdAt: now, model: "expert-review" }]
          : [],
        audit: [
          {
            id: crypto.randomUUID(),
            at: now,
            kind: "ai_briefing",
            summary: `Briefing finished: ${briefing.escalation.decision.replaceAll("_", " ")}.`,
            meta: { decision: briefing.escalation.decision, ok: true },
          },
          ...sample.audit,
        ],
      },
    ];
  });
}
