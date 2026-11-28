const COOKIE = "ed_session";
const MAX_AGE_SECONDS = 60 * 60 * 12;

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a[index] ^ b[index];
  return diff === 0;
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return bytesToHex(new Uint8Array(signature));
}

export function accessCode(): string {
  return process.env.APP_ACCESS_CODE?.trim() ?? "";
}

export async function codeMatches(submitted: string, secret = accessCode()): Promise<boolean> {
  if (!secret || !submitted) return false;
  const expected = await hmac(secret, "expertdesk-access-v1");
  const actual = await hmac(submitted, "expertdesk-access-v1");
  return safeEqual(expected, actual);
}

export async function createSessionValue(secret = accessCode(), now = Date.now()): Promise<string> {
  const exp = Math.floor(now / 1000) + MAX_AGE_SECONDS;
  const payload = `v1.${exp}`;
  const signature = await hmac(secret, payload);
  return `${payload}.${signature}`;
}

export async function verifySession(token: string | undefined, secret = accessCode(), now = Date.now()): Promise<boolean> {
  if (!token || !secret) return false;
  const [version, expText, signature] = token.split(".");
  if (version !== "v1" || !expText || !signature) return false;
  const exp = Number(expText);
  if (!Number.isFinite(exp) || exp * 1000 < now) return false;
  const expected = await hmac(secret, `v1.${expText}`);
  return safeEqual(expected, signature);
}

export function sessionCookie(value: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE_SECONDS}${secure}`;
}

export function clearSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

export function readSessionCookie(request: Request): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=");
  }
  return undefined;
}

export async function isRequestAuthed(request: Request): Promise<boolean> {
  return verifySession(readSessionCookie(request));
}

export { COOKIE as SESSION_COOKIE };
