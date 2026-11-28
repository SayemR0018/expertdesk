import { streamText } from "ai";
import { describe, expect, it } from "vitest";
import { mockTextModel } from "@/lib/ai/mock-model";

describe("mock model", () => {
  it("streams the fixture text through the AI SDK", async () => {
    const result = streamText({
      model: mockTextModel("Read the notice before you send anything."),
      prompt: "Coach me.",
    });
    await expect(result.text).resolves.toBe("Read the notice before you send anything.");
  });
});
