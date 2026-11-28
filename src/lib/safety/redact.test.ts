import { describe, expect, it } from "vitest";
import { redact } from "@/lib/safety/redact";

describe("redact", () => {
  it("masks identity data and leaves dates of service and short codes", () => {
    const input = [
      "SSN 123-45-6789 and 123456789",
      "Call (415) 555-0134 or alex.rivera@example.com",
      "Date of birth: 04/02/1988",
      "Date of service: 03/12/2026",
      "Member ID: 12345678",
      "Code 99213",
    ].join("\n");
    const masked = redact(input);
    expect(masked).not.toContain("123-45-6789");
    expect(masked).not.toContain("123456789");
    expect(masked).not.toContain("555-0134");
    expect(masked).not.toContain("alex.rivera@example.com");
    expect(masked).not.toContain("04/02/1988");
    expect(masked).toContain("[DOB]");
    expect(masked).toContain("03/12/2026");
    expect(masked).toContain("99213");
    expect(masked).toContain("[ID]");
    expect(redact(masked)).toBe(masked);
  });
});
