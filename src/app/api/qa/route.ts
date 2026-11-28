import { Output, streamText } from "ai";
import { z } from "zod";
import { isMockMode, languageModel, xaiProviderOptions } from "@/lib/ai/client";
import { fixtureQa } from "@/lib/ai/fixtures";
import { applyQaGuards } from "@/lib/ai/guards";
import { errorResponse } from "@/lib/ai/http";
import { OUTPUT_TOKENS } from "@/lib/ai/limits";
import { formatPacket, qaInstructions } from "@/lib/ai/prompts";
import { authorizeAi, isTimeout, preparePacket, readBody } from "@/lib/ai/request";
import { jsonStreamResponse } from "@/lib/ai/stream";
import { briefingSchema, qaReportSchema } from "@/lib/schemas/case";

export const maxDuration = 120;

const qaRequestSchema = z.object({
  playbookId: z.string(),
  templateId: z.string(),
  draftBody: z.string().min(1).max(20_000),
  intake: z.record(z.string(), z.string()),
  documents: z.array(z.object({ filename: z.string().min(1).max(180), text: z.string() })).max(8),
  redactPii: z.boolean(),
  briefing: briefingSchema,
});

export async function POST(request: Request) {
  const denied = await authorizeAi(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (body.error) return body.error;
  const parsed = qaRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("validation", "Add a draft before asking for a second opinion.", 400, parsed.error.issues);
  }
  const prepared = preparePacket(parsed.data.playbookId, parsed.data.intake, parsed.data.documents, parsed.data.redactPii);
  if (prepared.error || !prepared.packet) return prepared.error ?? errorResponse("validation", "The packet could not be prepared.", 400);
  const packet = prepared.packet;
  const template = packet.playbook.deliverables.find((item) => item.id === parsed.data.templateId);
  if (!template) return errorResponse("validation", "That deliverable is not in this playbook.", 400);
  const source = `${formatPacket(packet)}\n${parsed.data.briefing.situationSummary}`;

  try {
    const raw = isMockMode()
      ? fixtureQa(packet.playbook)
      : await liveQa(packet, template.name, parsed.data.draftBody, parsed.data.briefing.situationSummary);
    const guarded = applyQaGuards(qaReportSchema.parse(raw), parsed.data.draftBody, source, packet.playbook);
    return jsonStreamResponse(guarded);
  } catch (error) {
    if (isTimeout(error)) {
      return errorResponse("timeout", "The review took too long. Try again.", 504);
    }
    console.error("qa_failed", error instanceof Error ? error.name : "unknown");
    return errorResponse("model", "The reviewer could not finish. The draft was not marked ready.", 502);
  }
}

async function liveQa(
  packet: NonNullable<ReturnType<typeof preparePacket>["packet"]>,
  templateName: string,
  draftBody: string,
  summary: string,
) {
  const result = streamText({
    model: languageModel(),
    instructions: qaInstructions(packet.playbook),
    prompt: `Deliverable: ${templateName}\n\nDraft\n${draftBody}\n\nBriefing summary\n${summary}\n\n${formatPacket(packet)}`,
    output: Output.object({
      name: "QAReport",
      description: "A skeptical review of a draft against the playbook rubric.",
      schema: qaReportSchema,
    }),
    maxOutputTokens: OUTPUT_TOKENS.qa,
    abortSignal: AbortSignal.timeout(90_000),
    providerOptions: xaiProviderOptions("high"),
  });
  const output = await result.output;
  if (!output) throw new Error("empty_qa");
  return output;
}
