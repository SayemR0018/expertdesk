import { z } from "zod";
import { errorResponse, isPayloadError, readJson } from "@/lib/ai/http";
import { MAX_BODY_BYTES, MAX_IMAGE_BASE64_CHARS, MAX_PACKET_CHARS, packetChars } from "@/lib/ai/limits";
import { isMockMode, mockDisabledInProduction } from "@/lib/ai/client";
import { aiLimiter } from "@/lib/safety/rate-limit";
import { clientIp } from "@/lib/safety/client-ip";
import { isRequestAuthed } from "@/lib/safety/session";
import { redact, redactField } from "@/lib/safety/redact";
import { getPlaybook } from "@/playbooks/registry";
import type { Playbook } from "@/lib/schemas/case";

const documentSchema = z.object({
  filename: z.string().trim().min(1).max(180),
  text: z.string().max(MAX_PACKET_CHARS),
});

export const imageSchema = z.object({
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().max(MAX_IMAGE_BASE64_CHARS),
});

export const briefingRequestSchema = z.object({
  playbookId: z.string().min(1),
  intake: z.record(z.string(), z.string()),
  documents: z.array(documentSchema).max(8),
  image: imageSchema.optional(),
  redactPii: z.boolean(),
});

export type PreparedPacket = {
  playbook: Playbook;
  intake: Record<string, string>;
  documents: { filename: string; text: string }[];
  image?: z.infer<typeof imageSchema>;
  inputChars: number;
};

export async function authorizeAi(request: Request): Promise<Response | null> {
  if (mockDisabledInProduction()) {
    return errorResponse("mock_disabled", "Practice mode is turned off on the public desk.", 503);
  }
  if (!(await isRequestAuthed(request))) {
    return errorResponse("unauthorized", "Enter the desk passcode to continue.", 401);
  }
  const limit = aiLimiter.check(clientIp(request));
  if (!limit.ok) {
    return errorResponse(
      "rate_limited",
      "Too many expert requests from this network. Wait a few minutes and try again.",
      429,
    );
  }
  if (!isMockMode() && !process.env.XAI_API_KEY) {
    return errorResponse("not_configured", "The expert is not configured yet. Add an API key on the server.", 503);
  }
  return null;
}

export async function readBody(request: Request): Promise<{ data?: unknown; error?: Response }> {
  try {
    return { data: await readJson(request, MAX_BODY_BYTES) };
  } catch (error) {
    if (isPayloadError(error) && error.code === "payload_too_large") {
      return { error: errorResponse("payload_too_large", "That case is too large to send. Shorten the documents and try again.", 413) };
    }
    return { error: errorResponse("validation", "The request could not be read. Check the form and try again.", 400) };
  }
}

export function preparePacket(
  playbookId: string,
  intake: Record<string, string>,
  documents: { filename: string; text: string }[],
  redactPii: boolean,
  image?: z.infer<typeof imageSchema>,
): { packet?: PreparedPacket; error?: Response } {
  const playbook = getPlaybook(playbookId);
  if (!playbook) {
    return { error: errorResponse("validation", "That playbook is not on this desk.", 400) };
  }
  const cleanIntake: Record<string, string> = {};
  for (const field of playbook.intakeFields) {
    const raw = (intake[field.id] ?? "").slice(0, 4000);
    cleanIntake[field.id] = redactPii ? redactField(field.label, raw) : raw;
  }
  const cleanDocuments = documents.map((document) => ({
    filename: document.filename,
    text: redactPii ? redact(document.text) : document.text,
  }));
  const chars = packetChars(cleanIntake, cleanDocuments);
  if (chars > MAX_PACKET_CHARS) {
    return {
      error: errorResponse("validation", "The notes are over 24,000 characters. Cut the packet down and try again.", 400),
    };
  }
  return {
    packet: {
      playbook,
      intake: cleanIntake,
      documents: cleanDocuments,
      image: redactPii ? undefined : image,
      inputChars: chars,
    },
  };
}

export function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}
