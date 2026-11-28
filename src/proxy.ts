import { NextResponse, type NextRequest } from "next/server";
import { accessCode, verifySession } from "@/lib/safety/session";

const PUBLIC_PATHS = new Set(["/unlock", "/api/access", "/api/logout"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  const secret = accessCode();
  const token = request.cookies.get("ed_session")?.value;
  const allowed = secret ? await verifySession(token, secret) : false;
  if (allowed) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "Enter the desk passcode to continue." } },
      { status: 401 },
    );
  }

  const unlock = new URL("/unlock", request.url);
  return NextResponse.redirect(unlock);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
