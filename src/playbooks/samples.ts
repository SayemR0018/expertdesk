import type { CaseRecord } from "@/lib/schemas/case";
import { redact, redactField } from "@/lib/safety/redact";
import { getPlaybook } from "@/playbooks/registry";

const MEDICAL_NOTICE = `NORTHWIND HEALTH PLAN
This notice is fictional and for training only.

We denied the office visit because the notes do not show why the visit was needed.
Date of service: 03/12/2026
Billed amount: $640.00
The deadline printed on this notice is April 30, 2026.
Member: Alex Rivera
Member ID: 12345678
Date of birth: 04/02/1988
Phone: (415) 555-0134
Email: alex.rivera@example.com
Claim reference: 4821
`;

const INSURANCE_NOTICE = `HARBOR MUTUAL
This notice is fictional and for training only.

We opened a renters claim for water damage reported in the kitchen.
Date of loss: 02/02/2026
The notice mentions an estimate of $1,250.00 and asks for photos of the cabinet damage.
No deadline is printed on this page.
Claimant: Jordan Chen
Policy reference: 88991234
Phone: (312) 555-0198
`;

const BENEFITS_NOTICE = `COUNTY BENEFITS OFFICE
This notice is fictional and for training only.

Please bring proof of November income for your SNAP application.
State printed on the notice: Ohio
Household size printed on the notice: 3
The notice does not say whether the application is approved.
It asks for pay stubs and a mailed response.
Applicant: Sam Okoye
Phone: (614) 555-0177
Email: sam.okoye@example.com
`;

const SAMPLES: Record<string, { title: string; filename: string; text: string; intake: Record<string, string> }> = {
  "medical-billing-denial": {
    title: "Rivera — Northwind denial (sample)",
    filename: "northwind-denial.txt",
    text: MEDICAL_NOTICE,
    intake: {
      customerName: "Alex Rivera",
      payerName: "Northwind Health Plan",
      dateOfService: "2026-03-12",
      billedAmount: "640",
      denialReason: "We denied the office visit because the notes do not show why the visit was needed.",
      accountReference: "4821",
    },
  },
  "insurance-claim-review": {
    title: "Chen — kitchen leak (sample)",
    filename: "harbor-claim.txt",
    text: INSURANCE_NOTICE,
    intake: {
      claimantName: "Jordan Chen",
      policyType: "renters",
      dateOfLoss: "2026-02-02",
      whatHappened: "Water damage reported in the kitchen. The notice asks for photos of the cabinet damage.",
      amountRequested: "1250",
    },
  },
  "public-benefits-screening": {
    title: "Okoye — SNAP papers (sample)",
    filename: "county-snap-notice.txt",
    text: BENEFITS_NOTICE,
    intake: {
      personName: "Sam Okoye",
      program: "snap",
      state: "Ohio",
      householdSize: "3",
      monthlyIncome: "",
      noticeSummary: "Please bring proof of November income for your SNAP application.",
    },
  },
};

export function buildSampleCase(playbookId: string, operatorName: string): CaseRecord | null {
  const playbook = getPlaybook(playbookId);
  const sample = SAMPLES[playbookId];
  if (!playbook || !sample) return null;
  const now = new Date().toISOString();
  const intake: Record<string, string> = {};
  for (const field of playbook.intakeFields) {
    const raw = sample.intake[field.id] ?? "";
    intake[field.id] = redactField(field.label, raw);
  }
  const redactedText = redact(sample.text);
  return {
    id: crypto.randomUUID(),
    playbookId,
    title: sample.title,
    createdAt: now,
    updatedAt: now,
    status: "intake",
    operatorName,
    redactPii: true,
    sample: true,
    intake,
    documents: [
      {
        id: crypto.randomUUID(),
        filename: sample.filename,
        text: sample.text,
        redactedText,
      },
    ],
    messages: [],
    drafts: [],
    qaReports: [],
    audit: [
      {
        id: crypto.randomUUID(),
        at: now,
        kind: "case_created",
        summary: "Opened a fictional sample. It is not a real person.",
      },
    ],
  };
}
