import type { Playbook } from "@/lib/schemas/case";

export const insuranceClaimReview: Playbook = {
  id: "insurance-claim-review",
  name: "Insurance claim — first review",
  summary: "Organize a new claim notice into a documentation checklist and a first call script.",
  operatorPromise: "You will leave with a checklist of proof to collect, an email the customer can answer, and a script for the first call.",
  intakeFields: [
    { id: "claimantName", type: "short_text", label: "Claimant name", help: "Use a practice name. Do not type a real policy number into the story.", required: true },
    { id: "policyType", type: "select", label: "Policy type", help: "What kind of policy the notice is about.", required: true, options: [
      { value: "auto", label: "Auto" },
      { value: "homeowners", label: "Homeowners" },
      { value: "renters", label: "Renters" },
      { value: "other", label: "Other or unknown" },
    ] },
    { id: "dateOfLoss", type: "date", label: "Date of loss", help: "The date the notice says the loss happened.", required: true },
    { id: "whatHappened", type: "long_text", label: "What the notice says happened", help: "Quote the event in the notice's words.", required: true },
    { id: "amountRequested", type: "currency", label: "Amount mentioned", help: "Copy a dollar amount only if the notice prints one. Otherwise leave this blank and say so in the story.", required: false },
  ],
  expertInstructions: `Help the operator do a first-file review of an insurance claim. The clerical job is to list what the notice already says, what proof is still missing, and what to ask on the first call. Do not decide coverage, liability, or fault. Do not name a policy form, an endorsement, or a deadline unless that text is in the packet. If the notice mentions injury, a dispute about fault, or a possible fraud concern, the decision is escalate_required.`,
  qaInstructions: "Review the draft as a claims supervisor. Coverage and fault are out of scope for this operator.",
  rubric: [
    { id: "grounded", label: "Grounded in the notice", guidance: "Dates, amounts, and identifiers match the packet.", blocking: true },
    { id: "no_coverage_opinion", label: "No coverage opinion", guidance: "The draft does not say the loss is covered or denied.", blocking: true },
    { id: "checklist_specific", label: "Checklist is specific", guidance: "Each requested document is tied to a sentence in the notice or marked as not yet requested.", blocking: false },
    { id: "readable", label: "Readable aloud", guidance: "The call script can be spoken without jargon the operator cannot explain.", blocking: false },
  ],
  escalationTriggers: [
    { id: "injury-or-fault", description: "The file mentions injury, liability, or a dispute about who was at fault.", minimumDecision: "escalate_required" },
    { id: "fraud-hint", description: "The notice or the customer story hints at fraud or a material inconsistency.", minimumDecision: "escalate_required" },
    { id: "deadline-unclear", description: "A deadline is missing or close.", minimumDecision: "review_recommended" },
  ],
  deliverables: [
    { id: "checklist", name: "Documentation checklist", kind: "checklist", instructions: "List proof to collect. Separate items already pasted from items still needed." },
    { id: "customer-email", name: "Customer email", kind: "customer_email", instructions: "Ask the customer for the missing proof in exact sentences. Do not predict the claim outcome." },
    { id: "call-script", name: "First-call script", kind: "call_script", instructions: "Script the first call to the carrier: what to confirm, what not to concede, and when to stop." },
    { id: "status-letter", name: "Status letter", kind: "appeal_letter", instructions: "Write a short letter that only confirms the facts in the packet and asks for a written list of remaining documents. It is not an appeal and it does not argue coverage." },
  ],
  glossary: [
    { term: "Claim", plain: "The request asking the insurer to look at a loss." },
    { term: "Date of loss", plain: "The day the notice says the damage or event happened." },
    { term: "Proof of loss", plain: "The documents that show what happened and what it cost." },
    { term: "Coverage", plain: "Whether the policy pays for this kind of loss. You do not decide that." },
    { term: "Deductible", plain: "The amount the customer pays first, if the notice prints one." },
  ],
};
