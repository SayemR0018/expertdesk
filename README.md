# ExpertDesk

ExpertDesk is a workbench for a person who does not hold a specialist credential. They open a case, paste the notice, and an AI expert coaches the work: a structured briefing, a grounded chat, editable drafts, and a skeptical second opinion before anything is marked ready to send.

Cases stay in this browser. There is no account in v1. A shared passcode opens the desk.

This is not legal, medical, or tax advice. Do not enter real Social Security numbers or health data while testing.

## Playbooks

- Medical billing — denied claim appeal
- Insurance claim — first review and documentation checklist
- Public benefits — eligibility screening and document checklist (generic US)

A new vertical is one file in `src/playbooks/` plus one import in `src/playbooks/registry.ts`.

## Run locally

Node 22 and pnpm 10.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

The dev server listens on port 3847. The sample passcode in `.env.example` is `desk-demo`. With `MOCK_AI=1`, briefings, chat, drafts, and reviews are deterministic fixtures, so you can walk the desk without an API key.

Set `XAI_API_KEY` and remove `MOCK_AI` to call Grok. The model id comes from `XAI_MODEL` and defaults to `grok-4.6`. The key is read only on the server.

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## What the operator does

1. Enter the passcode.
2. Start a case or choose **Try a sample**. Samples are fictional.
3. Read the briefing. Redaction is on by default and masks identity data before anything is sent. Images stay on the device while redaction is on.
4. Ask the copilot, then generate a draft.
5. Run the second opinion. **Ready to send** stays off while a blocking issue is open, unless you log an override with a reason.
6. Copy, download Markdown, or open the print view. Export the desk as JSON if you need a backup. Clearing site data deletes the cases.

## Deploy

Vercel, Next.js preset, Node `22.x` (pinned in `package.json`), no `vercel.json`. Set `XAI_API_KEY`, `XAI_MODEL=grok-4.6`, and `APP_ACCESS_CODE` for Production and Preview before the first deploy. Choose a passcode that is not the sample in `.env.example`, because that file is public. Leave `MOCK_AI` unset. Production refuses AI calls when `MOCK_AI=1`. The AI routes are capped at 60 seconds, which is the Hobby plan maximum. The build contract, including the v2 database path, is in [docs/PLAN.md](docs/PLAN.md).
