# Contributing

Thanks for helping. Bug reports, fixes and focused features are all welcome.

## Set up

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000/app?demo=1. The demo mailbox needs no Google account, and the assistant needs a free Groq key (put it in `.env.local` as `GROQ_API_KEY`, or paste it in the assistant settings). To test real Gmail sign-in, follow [docs/self-hosting.md](docs/self-hosting.md).

Node 22 or newer is recommended.

## Before you open a pull request

Run all of these. CI runs the same checks.

```bash
npx tsc --noEmit
npm run lint
npm test
```

`npm run build` is also run in CI. It is heavy, so run it locally only if your change touches build configuration.

Tests are Vitest files next to the code (`something.test.ts`). They must run offline with no keys. When you fix a bug, add a test that fails without the fix, and check that it does by reverting the fix once.

End-to-end specs live in `e2e/` and drive the demo mailbox with Playwright. CI runs them against `next start`. To run them locally, build once, then run `npx playwright test`. Use roles and labels (`getByRole`, `getByLabel`) in specs, and keep accessible names stable in the UI because the specs rely on them.

## Code conventions

- No code comments. Name things so the code explains itself.
- Keep it simple. No speculative features or abstractions, and repeat yourself only until the third time.
- No magic values. Put numbers and strings with meaning in named constants.
- Avoid clever regular expressions when a few lines of plain code are clearer.
- TypeScript strict mode. Prefer precise types over `any`.

## Where things go

- New features live in `src/features/<name>/` and touch shared files (the app shell, sidebar, list, compose, detail) as little as possible, ideally only to register themselves. `src/components/` is for shared primitives only.
- A new view is added once to `VIEWS` in `src/types/email.ts` and described in `src/features/shell/nav.ts`; the sidebar, tab bar and More sheet follow from there.
- Add palette commands with `registerCommands()` in `src/features/flow/commands.ts`.
- Data kept per account must register a cleanup with `registerAccountCleanup()` in `src/lib/account-data.ts`, so signing out removes it.
- Every Gmail call goes through `src/services/gmail/`. Do not call `googleapis.com` from anywhere else.
- Every new AI route uses `aiRoute()` from `src/lib/ai-route.ts` and treats all email content as untrusted: validate input, cap sizes, clean control characters, and wrap data in tagged blocks with `<` and `>` escaped. Mirror an existing route such as `app/api/ai/triage/route.ts`.
- There is no server and no database. State lives in Gmail labels, `localStorage` or IndexedDB. Do not add a database.

## Be honest in the UI and docs

Interface text and documentation must not claim anything the code does not do. In particular, snooze, reminders, auto-triage and automations only run while MailFlowAI is open in a browser. Say so where it matters.

## Pull requests

- Keep them small and focused, with a short description of what changed and why.
- Explain what you could not test.
- Do not include secrets, `.env` files or personal mailbox data in code, tests, screenshots or logs.

## Security issues

Do not open a public issue. See [SECURITY.md](SECURITY.md).
