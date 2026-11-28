import { createTextStreamResponse, streamText, toTextStream } from "ai";
import { z } from "zod";
import { isMockMode, languageModel, xaiProviderOptions } from "@/lib/ai/client";
import { fixtureDraft } from "@/lib/ai/fixtures";
import { errorResponse } from "@/lib/ai/http";
import { OUTPUT_TOKENS } from "@/lib/ai/limits";
import { draftInstructions, formatPacket } from "@/lib/ai/prompts";
import { authorizeAi, isTimeout, preparePacket, readBody } from "@/lib/ai/request";
import { textStreamResponse } from "@/lib/ai/stream";
import { briefingSchema } from "@/lib/schemas/case";

export const maxDuration = 90;

const draftRequestSchema = z.object({
  playbookId: z.string(),
  templateId: z.string(),
  intake: z.record(z.string(), z.string()),
  documents: z.array(z.object({ filename: z.string().min(1).max(180), text: z.string() })).max(8),
  redactPii: z.boolean(),
  briefing: briefingSchema,
  currentDraft: z.string().max(20_000).optional(),
});

export async function POST(request: Request) {
  const denied = await authorizeAi(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (body.error) return body.error;
  const parsed = draftRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("validation", "Choose a deliverable before drafting.", 400, parsed.error.issues);
  }
  const prepared = preparePacket(parsed.data.playbookId, parsed.data.intake, parsed.data.documents, parsed.data.redactPii);
  if (prepared.error || !prepared.packet) return prepared.error ?? errorResponse("validation", "The packet could not be prepared.", 400);
  const packet = prepared.packet;
  const template = packet.playbook.deliverables.find((item) => item.id === parsed.data.templateId);
  if (!template) return errorResponse("validation", "That deliverable is not in this playbook.", 400);

  if (isMockMode()) {
    return textStreamResponse(fixtureDraft(packet.playbook, template.name, packet.documents));
  }

  try {
    const result = streamText({
      model: languageModel(),
      instructions: draftInstructions(packet.playbook, template.id, parsed.data.briefing),
      prompt: `${formatPacket(packet)}${parsed.data.currentDraft ? `\n\nCurrent draft to revise:\n${parsed.data.currentDraft}` : ""}`,
      maxOutputTokens: OUTPUT_TOKENS.draft,
      abortSignal: AbortSignal.timeout(60_000),
      providerOptions: xaiProviderOptions("medium"),
    });
    return createTextStreamResponse({ stream: toTextStream({ stream: result.stream }) });
  } catch (error) {
    if (isTimeout(error)) {
      return errorResponse("timeout", "The draft took too long. Try again.", 504);
    }
    console.error("draft_failed", error instanceof Error ? error.name : "unknown");
    return errorResponse("model", "The expert could not finish the draft. Nothing was marked ready.", 502);
  }
}
