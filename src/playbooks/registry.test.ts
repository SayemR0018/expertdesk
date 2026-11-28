import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { playbookList, playbooks } from "@/playbooks/registry";

const skipped = new Set(["types.ts", "registry.ts", "samples.ts", "registry.test.ts"]);

describe("playbooks", () => {
  it("registers exactly the playbook files and covers the desk", () => {
    const directory = path.dirname(fileURLToPath(import.meta.url));
    const files = readdirSync(directory).filter((file) => file.endsWith(".ts") && !skipped.has(file));
    expect(files).toHaveLength(3);
    expect(Object.keys(playbooks).sort()).toEqual([
      "insurance-claim-review",
      "medical-billing-denial",
      "public-benefits-screening",
    ]);
    const kinds = new Set(playbookList.flatMap((playbook) => playbook.deliverables.map((item) => item.kind)));
    expect([...kinds].sort()).toEqual(["appeal_letter", "call_script", "checklist", "customer_email"]);
    for (const playbook of playbookList) {
      expect(playbook.intakeFields.length).toBeGreaterThan(0);
      expect(playbook.rubric.some((item) => item.blocking)).toBe(true);
      expect(playbook.escalationTriggers.length).toBeGreaterThan(0);
      expect(playbook.glossary.length).toBeGreaterThan(0);
      expect(playbook.deliverables.length).toBeGreaterThan(0);
    }
  });
});
