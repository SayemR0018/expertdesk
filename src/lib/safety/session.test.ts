import { describe, expect, it } from "vitest";
import { codeMatches, createSessionValue, verifySession } from "@/lib/safety/session";

describe("session", () => {
  it("accepts the passcode and a signed cookie, and rejects the others", async () => {
    expect(await codeMatches("desk-demo", "desk-demo")).toBe(true);
    expect(await codeMatches("nope", "desk-demo")).toBe(false);
    const token = await createSessionValue("desk-demo", 1_700_000_000_000);
    expect(await verifySession(token, "desk-demo", 1_700_000_000_000)).toBe(true);
    expect(await verifySession(token, "other-secret", 1_700_000_000_000)).toBe(false);
    expect(await verifySession("v1.1.deadbeef", "desk-demo", 1_700_000_000_000)).toBe(false);
  });
});
