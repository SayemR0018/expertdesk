import { describe, expect, it } from "vitest";
import { applyBriefingGuards, applyQaGuards } from "@/lib/ai/guards";
import { fixtureBriefing, fixtureQa } from "@/lib/ai/fixtures";
import { briefingSchema, qaReportSchema } from "@/lib/schemas/case";
import { medicalBillingDenial } from "@/playbooks/medical-billing-denial";

describe("schemas and guards", () => {
  it("parses a briefing and strips unknown keys", () => {
    const briefing = fixtureBriefing(medicalBillingDenial, [{ filename: "notice.txt", text: "We denied the visit." }]);
    const parsed = briefingSchema.parse({ ...briefing, extra: "drop me" });
    expect(parsed.escalation.decision).toBe("review_recommended");
    expect("extra" in parsed).toBe(false);
    expect(() => briefingSchema.parse({ ...briefing, escalation: { ...briefing.escalation, confidence: 1.4 } })).toThrow();
  });

  it("downgrades a low-confidence proceed decision", () => {
    const briefing = fixtureBriefing(medicalBillingDenial, []);
    briefing.escalation.decision = "proceed";
    briefing.escalation.confidence = 0.4;
    const guarded = applyBriefingGuards(briefing, { customerName: "Alex" }, medicalBillingDenial);
    expect(guarded.escalation.decision).toBe("review_recommended");
    expect(guarded.escalation.reasons.join(" ")).toContain("Low confidence");
  });

  it("keeps a clean QA report ready and blocks invented citations", () => {
    const clean = qaReportSchema.parse({
      criteria: medicalBillingDenial.rubric.map((item) => ({
        criterionId: item.id,
        result: "pass" as const,
        finding: "Looks clerical.",
      })),
      blockingIssues: [],
      summary: "Clear to edit.",
      recommendation: "ready" as const,
    });
    expect(applyQaGuards(clean, "Please review the notice.", "Please review the notice.", medicalBillingDenial).recommendation).toBe("ready");

    const blocked = applyQaGuards(clean, "Attach CMS-9999.", "The notice has no form number.", medicalBillingDenial);
    expect(blocked.recommendation).toBe("revise");
    expect(blocked.blockingIssues.some((issue) => issue.includes("CMS-9999"))).toBe(true);
    expect(qaReportSchema.parse(fixtureQa(medicalBillingDenial)).recommendation).toBe("revise");
  });
});
