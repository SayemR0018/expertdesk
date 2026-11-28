import type { UIMessage } from "ai";
import { z } from "zod";

export const escalationDecisionSchema = z.enum([
  "proceed",
  "review_recommended",
  "escalate_required",
]);

export const briefingSchema = z.object({
  situationSummary: z.string().min(1).describe("At most about 1200 characters. Plain language. No invented codes or deadlines."),
  keyFacts: z.array(
    z.object({
      fact: z.string().min(1),
      sourceSnippet: z.string().min(1),
      sourceLabel: z.string().min(1),
    }),
  ),
  missingInformation: z.array(
    z.object({
      what: z.string().min(1),
      askWording: z.string().min(1),
    }),
  ),
  riskFlags: z.array(
    z.object({
      severity: z.enum(["info", "watch", "blocking"]),
      title: z.string().min(1),
      detail: z.string().min(1),
    }),
  ),
  actionPlan: z.array(
    z.object({
      step: z.number().int().positive(),
      action: z.string().min(1),
      whyItMatters: z.string().min(1),
    }),
  ),
  jargon: z.array(
    z.object({
      term: z.string().min(1),
      plain: z.string().min(1),
    }),
  ),
  escalation: z.object({
    decision: escalationDecisionSchema,
    reasons: z.array(z.string().min(1)).min(1),
    confidence: z.number().min(0).max(1),
  }),
  verify: z.array(
    z.object({
      claim: z.string().min(1),
      verifyWith: z.string().min(1),
    }),
  ),
});

export const qaCriterionSchema = z.object({
  criterionId: z.string().min(1),
  result: z.enum(["pass", "fail"]),
  finding: z.string().min(1),
  fix: z.string().optional(),
});

export const qaReportSchema = z.object({
  criteria: z.array(qaCriterionSchema),
  blockingIssues: z.array(z.string()),
  summary: z.string().min(1),
  recommendation: z.enum(["ready", "revise", "escalate"]),
});

export const draftStatusSchema = z.enum(["editing", "blocked", "ready", "ready_override"]);
export const caseStatusSchema = z.enum(["intake", "briefed", "drafting", "ready", "escalated"]);
export const auditKindSchema = z.enum([
  "case_created",
  "intake_saved",
  "image_withheld",
  "ai_briefing",
  "ai_chat",
  "ai_draft",
  "ai_qa",
  "draft_edited",
  "ready",
  "override",
  "escalation_acknowledged",
  "export",
  "import",
]);

export const fieldTypeSchema = z.enum(["short_text", "long_text", "select", "date", "currency"]);
export const deliverableKindSchema = z.enum([
  "appeal_letter",
  "customer_email",
  "call_script",
  "checklist",
]);

export const playbookSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  summary: z.string().min(1),
  operatorPromise: z.string().min(1),
  intakeFields: z.array(
    z.object({
      id: z.string().min(1),
      type: fieldTypeSchema,
      label: z.string().min(1),
      help: z.string().min(1),
      required: z.boolean(),
      options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
    }),
  ).min(1),
  expertInstructions: z.string().min(1),
  qaInstructions: z.string().min(1),
  rubric: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      guidance: z.string().min(1),
      blocking: z.boolean(),
    }),
  ).min(1),
  escalationTriggers: z.array(
    z.object({
      id: z.string().min(1),
      description: z.string().min(1),
      minimumDecision: z.enum(["review_recommended", "escalate_required"]),
    }),
  ).min(1),
  deliverables: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      kind: deliverableKindSchema,
      instructions: z.string().min(1),
    }),
  ).min(1),
  glossary: z.array(z.object({ term: z.string().min(1), plain: z.string().min(1) })).min(1),
});

const messageSchema = z.custom<UIMessage>((value) => {
  if (!value || typeof value !== "object") return false;
  const message = value as { id?: unknown; role?: unknown; parts?: unknown };
  return typeof message.id === "string" && typeof message.role === "string" && Array.isArray(message.parts);
});

export const draftSchema = z.object({
  id: z.string().min(1),
  templateId: z.string().min(1),
  title: z.string().min(1),
  bodyMarkdown: z.string(),
  status: draftStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  override: z
    .object({
      at: z.string(),
      operatorName: z.string().min(1),
      reason: z.string().min(20),
    })
    .optional(),
});

export const storedQaSchema = qaReportSchema.extend({
  id: z.string(),
  draftId: z.string(),
  createdAt: z.string(),
  model: z.string(),
});

export const auditEventSchema = z.object({
  id: z.string(),
  at: z.string(),
  kind: auditKindSchema,
  summary: z.string(),
  meta: z
    .object({
      route: z.string().optional(),
      model: z.string().optional(),
      reasoningEffort: z.string().optional(),
      inputChars: z.number().optional(),
      outputTokens: z.number().optional(),
      durationMs: z.number().optional(),
      ok: z.boolean().optional(),
      decision: z.string().optional(),
      errorCode: z.string().optional(),
    })
    .optional(),
});

export const caseSchema = z.object({
  id: z.string().min(1),
  playbookId: z.string().min(1),
  title: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  status: caseStatusSchema,
  operatorName: z.string().min(1),
  redactPii: z.boolean(),
  sample: z.boolean().optional(),
  intake: z.record(z.string(), z.string()),
  documents: z.array(
    z.object({
      id: z.string(),
      filename: z.string(),
      text: z.string(),
      redactedText: z.string(),
    }),
  ),
  image: z
    .object({
      id: z.string(),
      filename: z.string(),
      mediaType: z.string(),
      byteSize: z.number(),
      sentToModel: z.boolean(),
    })
    .optional(),
  briefing: briefingSchema.optional(),
  messages: z.array(messageSchema),
  drafts: z.array(draftSchema),
  qaReports: z.array(storedQaSchema),
  audit: z.array(auditEventSchema),
});

export const exportBundleSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  cases: z.array(caseSchema),
  images: z.array(
    z.object({
      id: z.string(),
      mediaType: z.string(),
      dataBase64: z.string(),
    }),
  ),
});

export type Briefing = z.infer<typeof briefingSchema>;
export type QAReportBody = z.infer<typeof qaReportSchema>;
export type StoredQAReport = z.infer<typeof storedQaSchema>;
export type Draft = z.infer<typeof draftSchema>;
export type AuditEvent = z.infer<typeof auditEventSchema>;
export type CaseRecord = z.infer<typeof caseSchema>;
export type Playbook = z.infer<typeof playbookSchema>;
export type EscalationDecision = z.infer<typeof escalationDecisionSchema>;
export type ExportBundle = z.infer<typeof exportBundleSchema>;
