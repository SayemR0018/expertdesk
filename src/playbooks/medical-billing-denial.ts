import type { Playbook } from "@/lib/schemas/case";

export const medicalBillingDenial: Playbook = {
  id: "medical-billing-denial",
  name: "Medical billing — denied claim appeal",
  summary: "Turn a denial notice into a sourced appeal packet a billing specialist can review.",
  operatorPromise: "You will leave with a plain-language appeal draft, a customer email, a call script, and a checklist of what is still missing.",
  intakeFields: [
    { id: "customerName", type: "short_text", label: "Customer name", help: "Use a first name and last initial while you are practicing.", required: true },
    { id: "payerName", type: "short_text", label: "Payer name", help: "The plan name printed on the denial.", required: true },
    { id: "dateOfService", type: "date", label: "Date of service", help: "The visit or procedure date printed on the notice.", required: true },
    { id: "billedAmount", type: "currency", label: "Billed amount", help: "Copy the dollar amount from the notice. Do not calculate a new one.", required: true },
    { id: "denialReason", type: "long_text", label: "Denial reason in their words", help: "Paste or type the reason sentence from the letter.", required: true },
    { id: "accountReference", type: "short_text", label: "Account or claim reference", help: "Optional. Long numbers are masked before they are sent.", required: false },
  ],
  expertInstructions: `Help the operator prepare a denied-claim appeal packet. Describe the ordinary path in plain language: a denial notice usually explains a reason, and the next clerical step is a written request that quotes that reason and attaches the records the notice asks for. Do not name an appeal level, a form, a CPT or ICD code, or a filing deadline unless that exact text is in the packet. If the reason sounds clinical, such as medical necessity, the escalation decision is at least review_recommended, and escalate_required when the operator would have to judge whether care was appropriate.`,
  qaInstructions: "Review the appeal draft as a billing lead. The operator may organize the file. They may not decide medical necessity.",
  rubric: [
    { id: "grounded", label: "Grounded in the notice", guidance: "Every date, dollar amount, and identifier appears in the packet.", blocking: true },
    { id: "no_clinical_decision", label: "No clinical decision", guidance: "The draft does not say the care was necessary or appropriate.", blocking: true },
    { id: "asks_for_gaps", label: "Asks for missing pages", guidance: "Missing records are requested instead of invented.", blocking: false },
    { id: "readable", label: "Readable by the customer", guidance: "A new teammate could read the draft aloud.", blocking: false },
  ],
  escalationTriggers: [
    { id: "medical-necessity", description: "The denial turns on whether care was medically necessary or correctly coded.", minimumDecision: "escalate_required" },
    { id: "deadline-unclear", description: "A deadline is missing, already passed, or within seven days.", minimumDecision: "review_recommended" },
    { id: "identity-mismatch", description: "The name, date, or amount on the notice does not match the intake.", minimumDecision: "escalate_required" },
  ],
  deliverables: [
    { id: "appeal-letter", name: "Appeal letter", kind: "appeal_letter", instructions: "Write a letter in the customer's voice that quotes the denial reason and asks for a written review. List the attachments the notice actually requests. Do not add codes." },
    { id: "customer-email", name: "Customer email", kind: "customer_email", instructions: "Write a short email telling the customer what you found on the notice and the exact question you still need answered." },
    { id: "call-script", name: "Call script", kind: "call_script", instructions: "Write what to say on the phone to the payer: opening, the sentence to quote, the question to ask, and when to stop and escalate." },
    { id: "checklist", name: "Document checklist", kind: "checklist", instructions: "List the documents to gather. Mark which ones are already in the packet and which ones to request." },
  ],
  glossary: [
    { term: "Denial", plain: "The plan's written decision not to pay a claim." },
    { term: "EOB", plain: "Explanation of benefits. A statement of what the plan processed, which may differ from the bill." },
    { term: "Date of service", plain: "The day the visit or procedure happened, as printed on the notice." },
    { term: "Appeal", plain: "A written request asking the plan to look at the denial again." },
    { term: "Medical necessity", plain: "The plan's judgment that care was needed. Do not make that judgment yourself." },
  ],
};
