import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream, type UIMessage } from "ai";
import { z } from "zod";
import { isMockMode, languageModel, xaiProviderOptions } from "@/lib/ai/client";
import { fixtureChatReply } from "@/lib/ai/fixtures";
import { errorResponse } from "@/lib/ai/http";
import { MAX_CHAT_MESSAGES, OUTPUT_TOKENS, packetChars } from "@/lib/ai/limits";
import { chatInstructions, formatPacket } from "@/lib/ai/prompts";
import { authorizeAi, isTimeout, preparePacket, readBody } from "@/lib/ai/request";
import { briefingSchema } from "@/lib/schemas/case";

export const maxDuration = 60;

const messageSchema = z.looseObject({
  id: z.string(),
  role: z.enum(["system", "user", "assistant"]),
  parts: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })),
});

const chatRequestSchema = z.object({
  playbookId: z.string(),
  intake: z.record(z.string(), z.string()),
  documents: z.array(z.object({ filename: z.string().min(1).max(180), text: z.string() })).max(8),
  redactPii: z.boolean(),
  briefing: briefingSchema,
  messages: z.array(messageSchema).max(40),
});

export async function POST(request: Request) {
  const denied = await authorizeAi(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (body.error) return body.error;
  const parsed = chatRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("validation", "The chat request is missing the case briefing.", 400, parsed.error.issues);
  }

  const prepared = preparePacket(parsed.data.playbookId, parsed.data.intake, parsed.data.documents, parsed.data.redactPii);
  if (prepared.error || !prepared.packet) return prepared.error ?? errorResponse("validation", "The packet could not be prepared.", 400);
  const packet = prepared.packet;
  const messages = parsed.data.messages.filter((message) => message.role !== "system").slice(-MAX_CHAT_MESSAGES);
  const latest = [...messages].reverse().find((message) => message.role === "user");
  const latestText = latest?.parts.map((part) => part.text ?? "").join(" ") ?? "";
  if (packetChars(packet.intake, packet.documents, latestText) > 24_000) {
    return errorResponse("validation", "The notes are over 24,000 characters. Shorten the packet and try again.", 400);
  }

  try {
    const result = streamText({
      model: languageModel(isMockMode() ? fixtureChatReply(latestText) : undefined),
      instructions: `${chatInstructions(packet.playbook, parsed.data.briefing)}\n\nCase packet\n${formatPacket(packet)}`,
      messages: await convertToModelMessages(messages as UIMessage[]),
      maxOutputTokens: OUTPUT_TOKENS.chat,
      abortSignal: AbortSignal.timeout(45_000),
      providerOptions: isMockMode() ? undefined : xaiProviderOptions("low"),
    });
    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        onError: () => "The expert could not finish. Nothing was marked ready.",
      }),
    });
  } catch (error) {
    if (isTimeout(error)) {
      return errorResponse("timeout", "The reply took too long. Ask a shorter question.", 504);
    }
    console.error("chat_failed", error instanceof Error ? error.name : "unknown");
    return errorResponse("model", "The expert could not finish. Nothing was marked ready.", 502);
  }
}
