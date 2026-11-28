import type { Playbook } from "@/lib/schemas/case";

export const publicBenefitsScreening: Playbook = {
  id: "public-benefits-screening",
  name: "Public benefits — eligibility screening",
  summary: "Screen a generic US benefits notice into questions and a document checklist. This is not a determination.",
  operatorPromise: "You will leave with the questions to ask, the papers to collect, and a clear note when a specialist has to take the case.",
  intakeFields: [
    { id: "personName", type: "short_text", label: "Person's name", help: "Practice name only. Do not enter a real Social Security number anywhere.", required: true },
    { id: "program", type: "select", label: "Program named on the notice", help: "Pick the program the paper actually names.", required: true, options: [
      { value: "snap", label: "SNAP" },
      { value: "medicaid", label: "Medicaid" },
      { value: "ssi", label: "SSI" },
      { value: "unemployment", label: "Unemployment insurance" },
      { value: "other", label: "Other or more than one" },
    ] },
    { id: "state", type: "short_text", label: "State on the notice", help: "Rules differ by state. Record the state and do not generalize past the notice.", required: true },
    { id: "householdSize", type: "short_text", label: "Household size on the notice", help: "Copy the number if it is printed. Otherwise write unknown.", required: true },
    { id: "monthlyIncome", type: "currency", label: "Monthly income mentioned", help: "Copy a figure only if the notice or the person already stated it.", required: false },
    { id: "noticeSummary", type: "long_text", label: "What the notice asks them to do", help: "Quote the action the notice requests.", required: true },
  ],
  expertInstructions: `Help the operator screen a public-benefits notice in the United States. The product is a question list and a document checklist, not an eligibility decision. Say clearly that income limits, asset tests, immigration categories, and disability findings are outside this desk. Do not cite a statute, a form number, or a deadline unless it is printed in the packet. If the notice is a denial, an overpayment, a hearing date, or a disability review, the decision is escalate_required.`,
  qaInstructions: "Review the draft as an eligibility supervisor. Any sentence that sounds like a yes or no on eligibility is a blocking failure.",
  rubric: [
    { id: "not_a_determination", label: "Not a determination", guidance: "The draft does not say the person qualifies or does not qualify.", blocking: true },
    { id: "grounded", label: "Grounded in the notice", guidance: "Dates, amounts, and program names match the packet.", blocking: true },
    { id: "documents_listed", label: "Documents are listed", guidance: "The checklist tells the person which papers to bring and which are already here.", blocking: false },
    { id: "plain_language", label: "Plain language", guidance: "Jargon from the notice is explained.", blocking: false },
  ],
  escalationTriggers: [
    { id: "denial-or-hearing", description: "The notice is a denial, an overpayment, a hearing, or an appeal deadline.", minimumDecision: "escalate_required" },
    { id: "disability-or-immigration", description: "The question depends on a disability finding or an immigration category.", minimumDecision: "escalate_required" },
    { id: "missing-state", description: "The state or the program is unclear.", minimumDecision: "review_recommended" },
  ],
  deliverables: [
    { id: "checklist", name: "Document checklist", kind: "checklist", instructions: "List papers to gather for this notice. Do not invent agency form numbers." },
    { id: "customer-email", name: "Customer email", kind: "customer_email", instructions: "Explain what the notice is asking for, in plain language, and list the questions still open. Say this is not an eligibility decision." },
    { id: "call-script", name: "Call script", kind: "call_script", instructions: "Script a call to the agency office: what to confirm, what to write down, and when to stop and bring in a specialist." },
    { id: "info-letter", name: "Information request", kind: "appeal_letter", instructions: "Write a letter that only asks the agency to confirm what documents are still needed. It is not an appeal and it does not argue eligibility." },
  ],
  glossary: [
    { term: "Screening", plain: "A first look at what the notice is asking. It is not a decision." },
    { term: "Eligibility", plain: "Whether a program's rules include this person. A specialist decides that." },
    { term: "Household", plain: "The people the notice counts together. Copy the notice rather than guessing." },
    { term: "Verification", plain: "Papers the agency asks for, such as pay stubs or an ID, as named in the notice." },
    { term: "Hearing", plain: "A formal chance to challenge a decision. Escalate these. Do not coach the testimony." },
  ],
};
