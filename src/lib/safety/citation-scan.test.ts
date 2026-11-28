import { describe, expect, it } from "vitest";
import { scanCitations } from "@/lib/safety/citation-scan";

describe("scanCitations", () => {
  it("flags identifiers that are not in the packet and ignores ones that are", () => {
    const source = "The notice quotes CMS-1234 and ICD-10 A12.3.";
    const invented = scanCitations("Please attach CMS-9999, ICD-10 Z99.89, and 42 U.S.C. § 1395.", source);
    expect(invented.map((hit) => hit.token)).toEqual(expect.arrayContaining(["CMS-9999", "ICD-10 Z99.89", "42 U.S.C. § 1395"]));
    const quoted = scanCitations("The notice already lists CMS-1234 and ICD-10 A12.3.", source);
    expect(quoted).toEqual([]);
  });
});
