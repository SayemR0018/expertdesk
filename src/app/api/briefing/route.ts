import { Output, streamText } from "ai";
import { isMockMode, languageModel, xaiProviderOptions } from "@/lib/ai/client";
import { fixtureBriefing } from "@/lib/ai/fixtures";
import { applyBriefingGuards } from "@/lib/ai/guards";
import { OUTPUT_TOKENS } from "@/lib/ai/limits";
import { briefingInstructions, formatPacket } from "@/lib/ai/prompts";
import { authorizeAi, briefingRequestSchema, isTimeout, preparePacket, readBody } from "@/lib/ai/request";
import { jsonStreamResponse } from "@/lib/ai/stream";
import { errorResponse } from "@/lib/ai/http";
import { briefingSchema } from "@/lib/schemas/case";

export const maxDuration = 120;

export async function POST(request: Request) {
  const denied = await authorizeAi(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (body.error) return body.error;
  const parsed = briefingRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("validation", "The briefing request is missing something we need.", 400, parsed.error.issues);
  }

  const prepared = preparePacket(
    parsed.data.playbookId,
    parsed.data.intake,
    parsed.data.documents,
    parsed.data.redactPii,
    parsed.data.image,
  );
  if (prepared.error || !prepared.packet) return prepared.error ?? errorResponse("validation", "The packet could not be prepared.", 400);
  const packet = prepared.packet;

  try {
    const raw = isMockMode()
      ? fixtureBriefing(packet.playbook, packet.documents)
      : await liveBriefing(packet);
    const guarded = applyBriefingGuards(briefingSchema.parse(raw), packet.intake, packet.playbook);
    return jsonStreamResponse(guarded);
  } catch (error) {
    if (isTimeout(error)) {
      return errorResponse("timeout", "The briefing took too long. Try again with a shorter packet.", 504);
    }
    console.error("briefing_failed", error instanceof Error ? error.name : "unknown");
    return errorResponse("model", "The expert could not finish the briefing. Nothing was saved.", 502);
  }
}

async function liveBriefing(packet: NonNullable<ReturnType<typeof preparePacket>["packet"]>) {
  const prompt = formatPacket(packet);
  const imagePart = packet.image
    ? {
        type: "file" as const,
        mediaType: packet.image.mediaType,
        data: packet.image.dataBase64,
        providerOptions: { xai: { imageDetail: "low" as const } },
      }
    : null;
  const result = streamText({
    model: languageModel(),
    instructions: briefingInstructions(packet.playbook),
    ...(imagePart
      ? {
          messages: [
            {
              role: "user" as const,
              content: [{ type: "text" as const, text: prompt }, imagePart],
            },
          ],
        }
      : { prompt }),
    output: Output.object({
      name: "Briefing",
      description: "A structured case briefing for the operator.",
      schema: briefingSchema,
    }),
    maxOutputTokens: OUTPUT_TOKENS.briefing,
    abortSignal: AbortSignal.timeout(90_000),
    providerOptions: xaiProviderOptions("high"),
  });
  const output = await result.output;
  if (!output) throw new Error("empty_briefing");
  return output;
}
