import { z } from "zod";
import { errorResponse, isPayloadError, readJson } from "@/lib/ai/http";
import { accessLimiter } from "@/lib/safety/rate-limit";
import { clientIp } from "@/lib/safety/client-ip";
import { accessCode, codeMatches, createSessionValue, sessionCookie } from "@/lib/safety/session";

const bodySchema = z.object({ code: z.string().min(1).max(200) });

export async function POST(request: Request) {
  if (!accessCode()) {
    return errorResponse("not_configured", "Access is not configured. Set APP_ACCESS_CODE on the server.", 503);
  }
  const limit = accessLimiter.check(`access:${clientIp(request)}`);
  if (!limit.ok) {
    return errorResponse("rate_limited", "Too many passcode attempts. Wait a few minutes and try again.", 429);
  }
  try {
    const parsed = bodySchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return errorResponse("validation", "Enter the desk passcode.", 400);
    }
    if (!(await codeMatches(parsed.data.code))) {
      return errorResponse("unauthorized", "That passcode did not open the desk.", 401);
    }
    const response = new Response(null, { status: 204 });
    response.headers.set("Set-Cookie", sessionCookie(await createSessionValue()));
    return response;
  } catch (error) {
    if (isPayloadError(error)) {
      return errorResponse("validation", "Enter the desk passcode.", 400);
    }
    throw error;
  }
}
