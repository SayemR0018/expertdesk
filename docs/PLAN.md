# ExpertDesk MVP

This is the build contract for ExpertDesk. Implementation follows it on `main`.

## Research (verified 2026-11-28)

Registry versions on this machine: `next@16.4.6`, `ai@7.0.184`, `@ai-sdk/xai@5.0.52`, `@ai-sdk/react@4.0.189`, `zod@4.6.7`, `vitest@5.1.2`, `idb@8.0.4`. Node `v22.23.4` and pnpm `10.33.4` are already installed. TypeScript registry latest is `7.0.2`; the app will keep whatever `create-next-app` pins if that is older, so Next stays supported.

Runtime choice: Node 22 LTS and pnpm. Node 22 is the LTS already provisioned here and a supported Vercel runtime. pnpm is the package manager the AI SDK docs use, and one lockfile avoids mixing npm and pnpm.

AI SDK 7 facts that the implementation must re-check in `node_modules` types before the first model call (docs and installed types can drift by a patch):

- Direct provider: `xai.responses(process.env.XAI_MODEL ?? "grok-4.6")` from `@ai-sdk/xai`. Since AI SDK 7, `xai(modelId)` is also the Responses API. `XAI_API_KEY` is read by the provider on the server.
- Grok 4.6 accepts text and image input, structured output, and reasoning effort `low | medium | high | xhigh` (default `high`). Context window 500k. Pricing roughly $2 / $6 per 1M input/output tokens under 200k.
- Structured output is `streamText` / `generateText` with `output: Output.object({ schema })` from `ai`. Zod validates the final object. Partial streams are not schema-valid until `onFinish`.
- Chat route shape from the current chatbot guide: `streamText` then `createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) })`. Client: `useChat` from `@ai-sdk/react` with `DefaultChatTransport`. Render `message.parts`, not a `content` string. The guide uses an `instructions` field; confirm `instructions` versus `system` in the installed `streamText` types.
- Briefing and QA use `useObject` against `createTextStreamResponse({ stream: toTextStream({ stream: result.stream }) })`.
- Reasoning effort: `providerOptions.xai.reasoningEffort`. Do not forward reasoning parts to the client.
- Responses API stores conversations for 30 days unless `store: false`. Every call sets `providerOptions.xai.store: false`. No `previousResponseId`. No server-side tools (`web_search`, `x_search`, code execution). The model coaches from the case packet only.
- Confirm `maxOutputTokens` and `XaiLanguageModelResponsesOptions` against the installed package.

Next.js 16 uses [proxy.ts](https://nextjs.org/docs/app/api-reference/file-conventions/proxy) (`proxy` export, Node.js runtime). `middleware.ts` is deprecated. Proxy is not a sufficient auth boundary: every AI route checks the cookie again. `export const maxDuration` on route handlers. No `vercel.json`.

Vercel Functions: Hobby max duration 300s, default request body 4.5 MB, response body 4.5 MB unless streamed. A 4 MB image base64-encodes to about 5.3 MB, so the client resizes before send and the server rejects bodies over 4 MB.

### Sources

- https://docs.x.ai/developers/models/grok-4.6
- https://docs.x.ai/developers/model-capabilities/text/structured-outputs
- https://docs.x.ai/developers/model-capabilities/text/reasoning
- https://docs.x.ai/developers/model-capabilities/text/generate-text
- https://docs.x.ai/developers/model-capabilities/text/comparison
- https://docs.x.ai/developers/model-capabilities/text/best-practices
- https://docs.x.ai/developers/advanced-api-usage/troubleshooting-reasoning
- https://docs.x.ai/developers/rest-api-reference/inference/responses
- https://ai-sdk.dev/providers/ai-sdk-providers/xai
- https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data
- https://ai-sdk.dev/docs/ai-sdk-ui/chatbot
- https://ai-sdk.dev/docs/ai-sdk-ui/object-generation
- https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-chat
- https://nextjs.org/docs/app/api-reference/file-conventions/proxy
- https://nextjs.org/docs/app/guides/upgrading/version-16
- https://nextjs.org/blog/next-16
- https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config/maxDuration
- https://vercel.com/docs/functions/limitations
- https://vercel.com/docs/plans/hobby
- https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions

## Locked decisions

The clarifying questions were skipped, so the recommended defaults are now part of the contract:

- Images stay in IndexedDB. They are sent to Grok only when "Redact PII" is off and the operator confirms a second warning. One image, resized (max edge 1600px, JPEG) so the JSON body stays under 4 MB. `imageDetail: "low"`.
- Redaction masks SSNs, phone numbers, emails, dates labeled as birth dates, and runs of 8+ digits. Dates of service and 5-digit codes stay. The server re-applies redaction whenever the toggle is on.
- The docket starts empty. "Try a sample" loads one obviously fictional case for the selected playbook.
- Reasoning effort: chat `low`, drafts `medium`, briefing and QA `high`.
- The required browser walkthrough uses `MOCK_AI=1`. One live briefing is attempted only when `XAI_API_KEY` is already available, using the fictional sample.
- Shared passcode only. Optional local display name for the audit log, stored in the browser, default "Operator".
- Production with `MOCK_AI=1` returns 503 on AI routes. Tests run with `MOCK_AI=1` and no `VERCEL_ENV`.

## Architecture

```mermaid
flowchart LR
  operator[Operator] --> proxyGate[proxy.ts cookie]
  proxyGate --> docket[CaseDocket]
  docket --> intake[Intake]
  intake --> idb[IndexedDB]
  intake --> briefingRoute[BriefingRoute]
  briefingRoute --> guard[RedactRateLimitZod]
  guard --> grok[Grok46Responses]
  grok --> briefing[ExpertBriefing]
  briefing --> copilot[Copilot]
  briefing --> drafts[Deliverables]
  drafts --> qa[SecondOpinionQA]
  qa --> ready[ReadyToSend]
  copilot --> idb
  drafts --> idb
  qa --> timeline[AuditTimeline]
```

The browser is the system of record. Route handlers are stateless: they validate, redact, call Grok or a fixture, and return. They do not persist cases. The client appends an audit event after every call and operator decision.

v2 path, described only: Neon Postgres holds cases, drafts, and an append-only audit table. Auth.js or Clerk replaces the shared passcode, with roles `operator` and `reviewer`. `escalate_required` opens a reviewer queue. Playbooks stay in code at first, then move to org-scoped rows. Rate limiting moves to a shared store. IndexedDB export remains a migration tool. Do not add `@neondatabase/serverless`, auth, or a database in v1.

### Folder tree

```
src/app/layout.tsx
src/app/globals.css
src/app/page.tsx                         # docket
src/app/unlock/page.tsx
src/app/cases/new/page.tsx
src/app/cases/[id]/page.tsx              # workbench
src/app/cases/[id]/print/page.tsx
src/app/api/access/route.ts
src/app/api/logout/route.ts
src/app/api/briefing/route.ts
src/app/api/chat/route.ts
src/app/api/draft/route.ts
src/app/api/qa/route.ts
src/proxy.ts
src/playbooks/types.ts
src/playbooks/registry.ts
src/playbooks/medical-billing-denial.ts
src/playbooks/insurance-claim-review.ts
src/playbooks/public-benefits-screening.ts
src/playbooks/samples.ts
src/lib/schemas/case.ts
src/lib/ai/client.ts
src/lib/ai/fixtures.ts
src/lib/ai/prompts.ts
src/lib/ai/limits.ts
src/lib/safety/redact.ts
src/lib/safety/citation-scan.ts
src/lib/safety/session.ts
src/lib/safety/rate-limit.ts
src/lib/cases/db.ts
src/components/ui/*                      # shadcn
src/components/workbench/*
```

A new vertical is one playbook file plus one line in `registry.ts`. The registry test fails if a file in `src/playbooks/` (other than `types`, `registry`, `samples`) is not registered.

## Zod schemas

Shared enums: `EscalationDecision = proceed | review_recommended | escalate_required`. `DraftStatus = editing | blocked | ready | ready_override`. `CaseStatus = intake | briefed | drafting | ready | escalated`.

Playbook (TypeScript config, validated by Zod at registry load):

- `id`, `name`, `summary`, `operatorPromise` (one sentence on what the operator will produce)
- `intakeFields[]`: `id`, `type` (`short_text | long_text | select | date | currency`), `label`, `help`, `required`, optional `options`
- `expertInstructions` (vertical system addendum)
- `qaInstructions`
- `rubric[]`: `id`, `label`, `guidance`, `blocking` boolean
- `escalationTriggers[]`: `id`, `description`, `minimumDecision` (`review_recommended | escalate_required`)
- `deliverables[]`: `id`, `name`, `kind` (`appeal_letter | customer_email | call_script | checklist`), `instructions`
- `glossary[]`: `term`, `plain`

Case:

- `id` uuid, `playbookId`, `title`, `createdAt`, `updatedAt`, `status`
- `operatorName` string
- `redactPii` boolean, default true
- `intake` record of field id to string
- `documents[]`: `id`, `filename`, `text` (original, local only), `redactedText`
- `image`: optional `{ id, filename, mediaType, byteSize, sentToModel }` with the blob in a separate IndexedDB store
- `briefing` optional Briefing
- `messages` UI messages persisted from `useChat`
- `drafts[]` Draft
- `qaReports[]` QAReport
- `audit[]` AuditEvent

Briefing (model output, then the client stores it):

- `situationSummary` string, max ~1200 chars in the schema description
- `keyFacts[]`: `fact`, `sourceSnippet` (verbatim span from the packet), `sourceLabel` (document name or intake field)
- `missingInformation[]`: `what`, `askWording` (the exact sentence to say or write)
- `riskFlags[]`: `severity` `info | watch | blocking`, `title`, `detail`
- `actionPlan[]`: `step` (1-based), `action`, `whyItMatters`
- `jargon[]`: `term`, `plain`
- `escalation`: `decision`, `reasons[]` (min 1), `confidence` number 0 to 1
- `verify[]`: `claim`, `verifyWith` (a source the operator can actually open: the pasted letter, the plan document, the payer portal, the agency notice)

Server post-check after Zod: if any required intake field is empty, or `confidence < 0.55`, a `proceed` decision is rewritten to `review_recommended` and a reason is appended. The rewrite is audited.

Draft:

- `id`, `templateId`, `title`, `bodyMarkdown`, `status`, `createdAt`, `updatedAt`
- `override` optional `{ at, operatorName, reason }` (reason at least 20 characters)

QAReport (model output plus the citation scanner):

- `id`, `draftId`, `createdAt`, `model`
- `criteria[]`: `criterionId`, `result` `pass | fail`, `finding`, `fix` (required when fail)
- `blockingIssues[]` string
- `summary`
- `recommendation` `ready | revise | escalate`
- Server post-check: a failed blocking criterion, or a citation-scanner hit, forces `recommendation` away from `ready` and adds the issue. The client disables "Ready to send" while `blockingIssues` is non-empty, unless an override is recorded.

AuditEvent:

- `id`, `at`, `kind` (`case_created | intake_saved | image_withheld | ai_briefing | ai_chat | ai_draft | ai_qa | draft_edited | ready | override | escalation_acknowledged | export | import`)
- `summary` short human sentence
- `meta` optional `{ route, model, reasoningEffort, inputChars, outputTokens, durationMs, ok, decision, errorCode }`
- Audit rows store counts and outcomes. They do not duplicate the full prompt. The case already holds the packet.

Error body for every route:

- `{ error: { code, message, issues? } }`
- `code`: `unauthorized | validation | rate_limited | payload_too_large | timeout | model | not_configured | mock_disabled`
- `message` is safe to show. No stack traces, no provider payloads.

## API contracts

All AI routes: `POST`, `Content-Type: application/json`, cookie required, Zod on the body, `AbortSignal.timeout`, `maxDuration` below the Hobby 300s cap. Success for streams is the AI SDK stream, not a JSON envelope. Failures before the stream starts are JSON errors. Stream errors use the SDK's masked `onError` ("The expert could not finish. Nothing was marked ready.").

Limits in `src/lib/ai/limits.ts`: combined intake + documents + latest chat text ≤ 24,000 characters; 1 image; access attempts 8 per 10 minutes per IP; AI calls 12 per 10 minutes per IP; body ≤ 4,000,000 bytes. Output caps: briefing 2,500, chat 800, draft 1,800, QA 1,200 tokens. Chat sends the last 16 messages. Rate-limit storage is an in-memory map (best-effort on Fluid compute) plus these hard caps.

- `POST /api/access` `{ code }`. 204 and `Set-Cookie: ed_session=v1.<exp>.<hmac>; HttpOnly; Secure (production); SameSite=Lax; Path=/; Max-Age=43200`. HMAC-SHA256 over the expiry, keyed by `APP_ACCESS_CODE`, constant-time compare. 401 wrong code, 429 locked, 503 if the env var is missing. The cookie does not contain the passcode.
- `POST /api/logout` clears the cookie. 204.
- `POST /api/briefing` `{ playbookId, intake, documents: [{ filename, text }], image?: { mediaType, dataBase64 }, redactPii }`. `maxDuration` 120, timeout 90s, reasoning `high`. Streamed Briefing object. 400 unknown playbook or Zod, 401, 413, 429.
- `POST /api/chat` `{ playbookId, intake, documents, briefing, messages }`. `maxDuration` 60, timeout 45s, reasoning `low`. UI message stream. The server rebuilds the system instructions from the playbook, redacted packet, and briefing; client messages are untrusted.
- `POST /api/draft` `{ playbookId, templateId, intake, documents, briefing, currentDraft? }`. `maxDuration` 90, timeout 60s, reasoning `medium`. Plain text stream of markdown.
- `POST /api/qa` `{ playbookId, templateId, draftBody, intake, documents, briefing }`. `maxDuration` 120, timeout 90s, reasoning `high`. Streamed QAReport. A separate call from the drafter, with the skeptical reviewer prompt, not a continuation of the draft chat.

`MOCK_AI=1` streams the same protocol from `src/lib/ai/fixtures.ts` (chunked, deterministic, schema-valid). Fixture QA includes one blocking miss so the override path can be walked. `VERCEL_ENV=production` and `MOCK_AI=1` returns 503 `mock_disabled`.

## Prompt design

Shared preamble on every call:

- The operator is a capable person without the credential. Coach them. They remain responsible for what gets sent.
- This is operational help for a paperwork case. It is not legal, medical, or tax advice.
- Use only the intake, the pasted documents, and the playbook orientation. When a billing code, form number, statute, dollar amount, or deadline is not in that packet, write "Not in the documents. Verify with [the denial letter | the plan document | the payer portal | the agency notice]."
- Quote facts with a short verbatim snippet. If the packet conflicts, say so and prefer `review_recommended`.
- Escalate conservatively. `proceed` only when the work is clerical, required facts are present, and no playbook trigger fired. Clinical judgment, coverage interpretation, suspected fraud, identity mismatch, a missing or imminent deadline, or conflicting documents move to `review_recommended` or `escalate_required`.
- Playbook orientation may name public process stages (for example, that a denial usually has a written appeal path). It may not supply a code, form number, or deadline.

Briefing: preamble + `expertInstructions` + glossary + escalation triggers. Inputs: redacted intake, redacted documents, and the image only under the locked image rule above. Output: Briefing schema. Guardrail: empty `sourceSnippet` is invalid; the schema requires it. Post-check downgrades low-confidence `proceed`.

Copilot: same preamble + the stored briefing, with "the briefing is a draft hypothesis; if the operator's document disagrees, believe the document and say what changed." Quick actions are ordinary user turns with fixed text: "Explain like I'm new", "What do I say on the phone?", "What could go wrong?". Output: plain text, short enough to read aloud. No invented identifiers.

Draft: preamble + the selected template's `instructions` + briefing + packet. Output: markdown only, with a heading the operator can edit. The letter speaks in the customer's or provider's voice as the template requires, and includes a visible "Verify before sending" list of any fact the model could not ground.

QA: a different system prompt. "You are a skeptical credentialed reviewer. You did not write this draft. Score it only against the rubric and the source packet. Fail a criterion when the draft asserts a code, form, statute, deadline, or dollar amount absent from the packet." Output: QAReport schema. The deterministic citation scanner then flags form-like (`CMS-`, `SSA-`, `I-` plus digits), statute-like (`U.S.C.`, `C.F.R.`), and labeled code tokens (`CPT`, `HCPCS`, `ICD-10`, `NDC`) whose identifier is not a substring of the source packet. Hits become blocking issues. Dates of service and ordinary prose numbers are outside the scanner; the reviewer prompt covers those.

## UI

Calm clerk's desk. Warm paper `#f6f3ee`, ink `#1c1917`, hairline rules, one copper accent `#9a3412` for escalate / blocking, pine `#3f6212` for proceed / ready. Dark mode inverts paper and ink, copper stays. Fraunces for the wordmark and case titles, IBM Plex Sans for UI, IBM Plex Mono for snippets. No gradient hero, no feature grid. shadcn primitives: Button, Input, Textarea, Select, Label, Switch, Tabs, Badge, Alert, Dialog, Sheet, ScrollArea, Separator, DropdownMenu, Tooltip, Sonner. lucide-react icons.

Persistent banner on every screen: "Not legal, medical, or tax advice. Do not enter real SSNs or health data while testing."

Screens:

- Unlock: passcode field, submit, error, rate-limit message.
- Docket (`/`): table of cases (title, playbook, status, escalation, updated). Empty state "Nothing on the desk." Actions: New case, Try a sample, Import JSON, Export all. At 390px the table becomes a stack of rows.
- New case: three playbook choices with the operator promise, then the intake form, document paste (named text blocks), one image, redaction switch default on, live redaction preview, "Generate briefing".
- Workbench (`/cases/[id]`): sticky banner and escalation pill. Desktop: left column of facts, missing questions, glossary; main tabs Briefing, Copilot, Deliverables, Timeline. Mobile: those tabs scroll horizontally, facts open in a sheet.
- Briefing tab: summary, facts with source snippets, missing-info cards with copyable ask wording, risks, numbered plan with "why this matters", jargon, escalation reasons and confidence. Loading skeleton while the object streams. Error with retry.
- Copilot: transcript, composer, three quick actions, stop, retry. Status from `useChat`.
- Deliverables: template picker, streamed markdown into an editable textarea, copy, download `.md`, print view. QA panel under the draft: pass/fail per criterion, fixes, blocking list. "Ready to send" disabled while blocking issues exist. Override opens a dialog that requires a reason and writes the audit row. Status badge then reads "Ready, override logged".
- Print route: the draft only, banner still visible, `print` stylesheet.
- Timeline: audit rows, newest first.

Components: `SafetyBanner`, `UnlockForm`, `CaseDocket`, `PlaybookPicker`, `IntakeForm`, `DocumentEditor`, `ImageAttach`, `RedactPreview`, `BriefingView`, `EscalationPill`, `CopilotPanel`, `DraftEditor`, `QaPanel`, `OverrideDialog`, `Timeline`, `ThemeToggle`.

Accessible: labeled controls, visible focus, status not conveyed by color alone, dialog focus trap from shadcn, `prefers-reduced-motion` respected, target size comfortable at 390px.

## Build phases

Each phase ends green on `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` where code exists. `package.json` scripts map those four commands to `tsc --noEmit`, `eslint .`, `vitest run`, and `next build`. Dev server: `pnpm dev` on port `3847`.

1. Scaffold and gate. `create-next-app` into a temp dir, move to the repo root, Tailwind, shadcn, lucide, theme, banner, unlock, `proxy.ts`, session HMAC, AGENTS.md, `.env.example`, README. Acceptance: wrong code stays on `/unlock`; right code sets the httpOnly cookie and opens the docket; missing `APP_ACCESS_CODE` shows a configuration error; light, dark, and 390px shell render. Commit: `Scaffold ExpertDesk with an access gate and workbench shell`.

2. Playbooks and schemas. Three playbook files, registry, Zod schemas, sample packets. Acceptance: `pnpm test` covers unique ids, required rubric and templates, and schema accept/reject fixtures. Commit: `Add playbook packs and Zod case schemas`.

3. Local cases and redaction. IndexedDB docket, intake, redaction preview, import/export, sample loader. Acceptance: redaction unit tests; a case survives reload; export then import round-trips; image is stored and marked withheld while redaction is on. Commit: `Store cases locally and redact identity data`.

4. Briefing route. AI client, fixtures, rate limit, citation scanner module started, briefing UI. Acceptance: `MOCK_AI=1` streams a schema-valid briefing; low-confidence `proceed` is downgraded; oversized body returns 413; rate-limit unit tests pass; route file's model call matches installed AI SDK types. Commit: `Stream expert briefings through Grok or mock fixtures`.

5. Copilot. Chat route and panel, quick actions, persisted transcript. Acceptance: a quick action streams a reply under mock; reload restores the transcript; 401 without a cookie. Commit: `Add a case-grounded streaming copilot`.

6. Deliverables. Draft route, editor, copy, markdown download, print view. Acceptance: each playbook template can generate; edits persist; print route shows the draft and the safety banner. Commit: `Draft and export case deliverables`.

7. QA, override, timeline. QA route, scanner merged into the report, ready rules, audit list. Acceptance: fixture QA blocks "Ready to send"; override requires a reason and appears on the timeline; a clean report can be marked ready; scanner unit tests catch a `CMS-` number that is not in the packet and ignore one that is. Commit: `Require a second opinion before a draft is ready`.

8. Verify. Full command suite, browser walkthrough below, README and AGENTS.md updated with the commands that actually passed. Commit: `Verify the ExpertDesk workbench and document how to run it`. Then push `main`.

## Test plan

Vitest, node environment, no browser:

- `redact.test.ts`: SSN dashed and 9-digit, phone, email, labeled DOB, 8-digit member id masked; a date of service and a 5-digit code unchanged; idempotent.
- `schemas.test.ts`: fixture briefing and QA report parse; extra keys stripped or rejected per Zod config; confidence outside 0–1 rejected; post-check downgrades `proceed`.
- `rate-limit.test.ts`: burst allowed, next call denied, window reset, separate IP independent.
- `playbooks.test.ts`: exactly the three ids, every playbook has intake, rubric with at least one blocking criterion, four deliverable kinds across the product, escalation triggers, glossary; registry completeness.
- `citation-scan.test.ts`: invented `CMS-` / `ICD-10` / `U.S.C.` flagged; the same token quoted from the source packet ignored.

Browser walkthrough with `MOCK_AI=1` and `APP_ACCESS_CODE` set locally, on desktop and at 390px, light and dark:

- Wrong passcode fails. Right passcode enters.
- Try the medical-billing sample. Briefing streams. Escalation pill is visible.
- Copilot: "What do I say on the phone?" streams and survives reload.
- Generate an appeal letter, edit a sentence, copy and download.
- Run QA, see the blocking fixture issue, confirm Ready is disabled, override with a reason, see the timeline row.
- Export JSON, delete the case, import, confirm it returns.
- Banner is present on the print view.

If a key exists, one additional live briefing of that fictional sample, then stop. No real SSNs or health data.

## Risks

- Prompt rules alone will not stop invented codes. The citation scanner and the blocking QA criterion are the backstop, and they miss paraphrased deadlines. The copy stays "verify with the source."
- In-memory rate limits reset per instance. The passcode, character caps, and output caps are the real cost control. A leaked passcode is a cost incident; rotate `APP_ACCESS_CODE`.
- `store: false` must be on every call. A missing provider option stores case text for 30 days.
- IndexedDB disappears when site data is cleared. Export is on the docket for that reason.
- High reasoning can take most of the 90s timeout. The UI shows the partial object and a stop button.
- Redaction is regex-grade. It will miss unusual formats and can mask a claim number the operator still needs; the original text stays on device.
- Hobby streaming cut off at 300s. Durations are set well under that.

## Open questions

- None that block the build. Preview deployments should also sit behind Vercel's Deployment Protection, in addition to the app passcode. The operator display name stays optional and local, defaulting to "Operator".

## v2 backlog

- Neon Postgres, authenticated operators, reviewer role, escalation queue.
- Append-only server audit and retention limits.
- Shared rate-limit store.
- Org-edited playbooks.
- Stronger document intake (OCR) with a human confirm step before anything is sent.
- Eval set per playbook: red-team letters that try to elicit fake CPT codes and deadlines.

## Vercel checklist

- Import the Git repo. Framework preset Next.js. No `vercel.json`. Node 22.
- Production and Preview env: `XAI_API_KEY` (sensitive), `XAI_MODEL=grok-4.6`, `APP_ACCESS_CODE` (sensitive, different values per environment). Leave `MOCK_AI` unset. Production code rejects `MOCK_AI=1`.
- Do not mark any of these `NEXT_PUBLIC_`.
- Enable Deployment Protection on Preview.
- Confirm Fluid / default function region. No blob store, no database.
- Smoke: unlock, sample briefing, one draft, one QA, confirm a 401 without the cookie and a 429 after the burst.
- Custom domain when the owner wants it. HTTPS is default. Cookie `Secure` is on in production.
- After the build is pushed, publish through the environment's app publish flow so the workbench can be opened from this chat. Visibility is chosen in that dialog; the app passcode is still required either way.
