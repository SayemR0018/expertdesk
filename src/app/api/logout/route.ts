import { clearSessionCookie } from "@/lib/safety/session";

export async function POST() {
  const response = new Response(null, { status: 204 });
  response.headers.set("Set-Cookie", clearSessionCookie());
  return response;
}
