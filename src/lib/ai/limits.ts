export const MAX_BODY_BYTES = 4_000_000;
export const MAX_PACKET_CHARS = 24_000;
export const MAX_IMAGE_BASE64_CHARS = 3_200_000;
export const MAX_CHAT_MESSAGES = 16;

export const OUTPUT_TOKENS = {
  briefing: 2500,
  chat: 800,
  draft: 1800,
  qa: 1200,
} as const;

export function packetChars(
  intake: Record<string, string>,
  documents: { text: string }[],
  extra = "",
): number {
  const intakeChars = Object.values(intake).reduce((sum, value) => sum + value.length, 0);
  const documentChars = documents.reduce((sum, document) => sum + document.text.length, 0);
  return intakeChars + documentChars + extra.length;
}
