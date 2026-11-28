import type { Briefing, Playbook, QAReportBody } from "@/lib/schemas/case";

export function sourceSnippet(documents: { filename: string; text: string }[]): { snippet: string; label: string } {
  const document = documents.find((item) => item.text.trim());
  if (!document) {
    return { snippet: "No source document was pasted.", label: "intake" };
  }
  const lines = document.text.split("\n").map((line) => line.trim()).filter(Boolean);
  const useful =
    lines.find((line) => /date of service|denied|deadline|billed|claim reference/i.test(line)) ??
    lines.find((line) => line.length > 40) ??
    lines[0];
  const clean = useful.replace(/\s+/g, " ").trim();
  const snippet = clean.length > 140 ? `${clean.slice(0, 137).replace(/\s+\S*$/, "")}…` : clean;
  return { snippet, label: document.filename };
}

export function fixtureBriefing(
  playbook: Playbook,
  documents: { filename: string; text: string }[],
): Briefing {
  const source = sourceSnippet(documents);
  return {
    situationSummary: `Practice briefing for ${playbook.name}. The notes below come only from the packet on this case. A person still has to check them before anything is sent.`,
    keyFacts: [
      {
        fact: "The packet is the only source for dates, amounts, and reasons on this case.",
        sourceSnippet: source.snippet,
        sourceLabel: source.label,
      },
    ],
    missingInformation: [
      {
        what: "A named person who can confirm the packet is complete.",
        askWording: "Can you confirm this is the full notice, and is there a second page I should read before I write anything?",
      },
    ],
    riskFlags: [
      {
        severity: "watch",
        title: "Practice case",
        detail: "This briefing is a coaching draft. It is not a coverage decision or a benefits determination.",
      },
    ],
    actionPlan: [
      {
        step: 1,
        action: "Read the pasted notice out loud and mark every date and dollar amount.",
        whyItMatters: "Those are the only figures you can repeat. Anything else has to be verified with the original notice.",
      },
      {
        step: 2,
        action: "Ask the customer the missing question in the wording above.",
        whyItMatters: "A letter that guesses at a missing page can miss a deadline that was printed on it.",
      },
    ],
    jargon: playbook.glossary.slice(0, 3),
    escalation: {
      decision: "review_recommended",
      reasons: [
        "A second person should read the notice before anything is sent, even when the paperwork looks clerical.",
      ],
      confidence: 0.72,
    },
    verify: [
      {
        claim: "Any deadline, dollar amount, or identifier you plan to repeat.",
        verifyWith: "the pasted notice",
      },
    ],
  };
}

export function fixtureChatReply(latestUserText: string): string {
  const text = latestUserText.toLowerCase();
  if (text.includes("phone")) {
    return "Open with your name and the case reference printed on the notice. Say you are helping the customer gather the written record, and ask the other person to point you to the sentence that explains the decision. Write down the date they give you and read it back. If they quote a code or a form number that is not on the notice, ask them to email it. Do not agree to a new deadline you cannot see on the page.";
  }
  if (text.includes("go wrong") || text.includes("wrong")) {
    return "The usual misses are repeating a dollar amount that is not on the notice, promising a result, or skipping a page the customer still has at home. If the notice and the customer's story disagree, stop and ask a credentialed reviewer to look before you send anything.";
  }
  if (text.includes("new") || text.includes("explain")) {
    return "You are organizing a paper file so a specialist could pick it up. Start with what the notice says happened, then what is missing, then the next question to ask. You are not deciding whether someone qualifies or whether a bill should be paid.";
  }
  return "Stay with the notice in front of you. Quote the sentence that matters, say what you still need, and ask a person to review before you send a letter. If you cannot point to the sentence, do not put the claim in the draft.";
}

export function fixtureDraft(playbook: Playbook, templateName: string, documents: { text: string }[]): string {
  const excerpt = documents.find((item) => item.text.trim())?.text.replace(/\s+/g, " ").trim().slice(0, 180);
  return `# ${templateName}

This draft is for practice on the ${playbook.name} desk. Edit it before you use it.

The notice says: "${excerpt || "No document text was pasted."}"

## What to say
I am writing so we can review the notice together. I am repeating only the words printed on the copy I have. Please tell me if a page is missing.

## Verify before sending
- Every date and dollar amount still matches the notice in your hand.
- You have not added a form number, a billing code, or a deadline that the notice does not print.
- A person has looked at anything that feels like a legal, medical, or benefits decision.
`;
}

export function fixtureQa(playbook: Playbook): QAReportBody {
  const blocking = playbook.rubric.find((item) => item.blocking) ?? playbook.rubric[0];
  return {
    criteria: playbook.rubric.map((item) =>
      item.id === blocking.id
        ? {
            criterionId: item.id,
            result: "fail" as const,
            finding: "The draft does not tell the customer which sentence in the notice to quote back.",
            fix: "Add one verbatim sentence from the pasted notice, in quotation marks.",
          }
        : {
            criterionId: item.id,
            result: "pass" as const,
            finding: "This part stays inside the practice packet.",
          },
    ),
    blockingIssues: ["The draft does not tell the customer which sentence in the notice to quote back."],
    summary: "Hold the draft. One blocking item still needs a sentence from the notice.",
    recommendation: "revise",
  };
}
