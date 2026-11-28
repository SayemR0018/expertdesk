<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Cursor Cloud specific instructions

- Runtime is Node.js 22 and pnpm 10. `pnpm install` is the only install step.
- Dev server: `pnpm dev`. It listens on port 3847 at `0.0.0.0`.
- Checks: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- Copy `.env.example` to `.env.local`. The local walkthrough uses `APP_ACCESS_CODE=desk-demo` and `MOCK_AI=1`. Do not set `MOCK_AI` on a production deployment.
- `XAI_API_KEY` is server-only. Leave it empty when using mock fixtures. Never put real health data or SSNs in a case.
- Verify in the browser: wrong passcode, then `desk-demo`, then **Try a sample** for the medical billing denial. The briefing starts itself. Ask the phone prompt, generate the appeal letter, run the second opinion, confirm **Ready to send** is blocked, override with a reason of at least 20 characters, and confirm the timeline records it. Also check the print view, dark mode, and a 390px width.
