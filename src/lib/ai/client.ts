import { xai, type XaiLanguageModelResponsesOptions } from "@ai-sdk/xai";
import { mockTextModel } from "@/lib/ai/mock-model";

export type ReasoningEffort = "low" | "medium" | "high";

export function isMockMode(): boolean {
  return process.env.MOCK_AI === "1" && process.env.VERCEL_ENV !== "production";
}

export function mockDisabledInProduction(): boolean {
  return process.env.MOCK_AI === "1" && process.env.VERCEL_ENV === "production";
}

export function modelId(): string {
  return process.env.XAI_MODEL?.trim() || "grok-4.6";
}

export function xaiProviderOptions(reasoningEffort: ReasoningEffort): {
  xai: XaiLanguageModelResponsesOptions;
} {
  return {
    xai: {
      reasoningEffort,
      store: false,
    },
  };
}

export function languageModel(mockText?: string) {
  if (isMockMode()) return mockTextModel(mockText ?? "");
  return xai.responses(modelId());
}
