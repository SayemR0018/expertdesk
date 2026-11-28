export type ApiErrorCode =
  | "unauthorized"
  | "validation"
  | "rate_limited"
  | "payload_too_large"
  | "timeout"
  | "model"
  | "not_configured"
  | "mock_disabled";

export function errorResponse(
  code: ApiErrorCode,
  message: string,
  status: number,
  issues?: unknown,
): Response {
  return Response.json({ error: { code, message, issues } }, { status });
}

export async function readJson(request: Request, maxBytes = 4_000_000): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw Object.assign(new Error("payload"), { code: "payload_too_large" as const });
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    throw Object.assign(new Error("payload"), { code: "payload_too_large" as const });
  }
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error("json"), { code: "validation" as const });
  }
}

export function isPayloadError(error: unknown): error is { code: "payload_too_large" | "validation" } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error.code === "payload_too_large" || error.code === "validation")
  );
}
