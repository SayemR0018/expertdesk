import { createTextStreamResponse } from "ai";

export function chunkText(text: string, size = 64): ReadableStream<string> {
  return new ReadableStream({
    start(controller) {
      if (text.length === 0) {
        controller.enqueue("");
      }
      for (let index = 0; index < text.length; index += size) {
        controller.enqueue(text.slice(index, index + size));
      }
      controller.close();
    },
  });
}

export function jsonStreamResponse(value: unknown): Response {
  return createTextStreamResponse({ stream: chunkText(JSON.stringify(value)) });
}

export function textStreamResponse(text: string): Response {
  return createTextStreamResponse({ stream: chunkText(text, 80) });
}
