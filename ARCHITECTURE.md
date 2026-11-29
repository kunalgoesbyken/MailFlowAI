# Architecture

MailFlowAI is a Next.js 15 (App Router) and React 19 app. The browser talks to the Gmail API directly. A thin set of route handlers exists only for things that need a secret or a server: the OAuth code exchange, the AI calls, and the unsubscribe request. There is no database.

```mermaid
graph TD
    Browser["Browser: React UI, Zustand, IndexedDB"]
    Gmail["Gmail API"]
    Token["/api/auth/token"]
    Chat["/api/chat"]
    Ai["/api/ai/*"]
    Unsub["/api/unsubscribe"]
    Groq["Groq"]
    Google["Google OAuth and tokeninfo"]

    Browser -->|"mail reads and writes"| Gmail
    Browser --> Token --> Google
    Browser --> Chat
    Browser --> Ai
    Browser --> Unsub
    Chat --> Groq
    Ai --> Groq
    Chat -->|"assistant read tools"| Gmail
    Chat -.->|"verify token"| Google
    Ai -.->|"verify token"| Google
```

## Where state lives

| State | Location |
| :-- | :-- |
| Mail, labels, drafts | Gmail |
| Triage categories, snoozed and cold flags | Gmail labels under `MailFlow/` |
| Tokens | `sessionStorage` |
| UI state, profile, voice profile, snippets, triage settings, Groq key | `localStorage` |
| Snoozed records and follow-up reminders | IndexedDB (`src/features/flow/idb.ts`) |
| Saved inbox for offline reading, rules, insights | IndexedDB, through the shared helper in `src/lib/idb.ts` |
| Rate-limit counters, verified-token cache | Server memory, per instance |

Every feature that keeps data per account registers a cleanup with `registerAccountCleanup()` in `src/lib/account-data.ts`. Signing out of an account awaits all of them before the page reloads, and a startup sweep retries any cleanup that did not finish.

Exact keys and what is sent to Groq are in [docs/privacy.md](docs/privacy.md).

## Directory map

```
app/                      Next.js routes
  page.tsx                Start page
  app/page.tsx            The mail client (client component)
  auth/callback/          OAuth redirect target
  api/chat/               Assistant, streaming
  api/ai/*                One route per AI task (triage, digest, cold, draft, smart-replies, improve, style)
  api/auth/token/         Code exchange and refresh, holds the client secret
  api/unsubscribe/        One-click unsubscribe POST with SSRF guard
src/
  App.tsx                 Session bootstrap, then the app shell
  components/             Shared primitives only (ui/, error boundary, theme)
  store/useAppStore.ts    Main Zustand store
  services/gmail/         Gmail client layer, the only code that calls Gmail from the browser
  services/auth.ts        Token lifecycle
  lib/                    Server guards (chat-guard, ai-route), AI client, utilities
  features/
    shell/                App shell, sidebar, mobile tab bar with the More sheet, view registry (nav.ts), hotkeys
    mail/                 Mailbox list, detail, compose, filters, folder fetching and mail actions
    auth/                 Session bootstrap and signed-in check
    assistant/            Chat UI, chat hook, read tools, sanitizing, error mapping
    triage/               Categories, label service, runner, digest
    cleanup/              Sender scan, bulk actions, unsubscribe, cold detection
    voice/                Style profile, drafts, smart replies, improve
    flow/                 Command palette, snooze, reminders, snippets, undo send
    demo/                 Sample mailbox that answers Gmail requests in memory
```

New features go in `src/features/<name>/` and plug into shared files with small additive edits. The command palette is extended through `registerCommands()` in `src/features/flow/commands.ts`.

## Gmail access

Every Gmail call from the browser goes through `src/services/gmail/`. `client.ts` builds the `ky` client, and in demo mode swaps in an in-memory fake so no request leaves the page. Feature code uses the service layer (`getMailService()` in `features/flow/mail-service.ts`, `cleanupService`, the triage `LabelService`) and never calls `googleapis.com` itself. The one exception is the server-side assistant read tools in `features/assistant/gmail-read.ts`, which call Gmail with the user's token.

`api.ts` builds outgoing messages by hand. Header values are stripped of control characters, the subject is MIME encoded, and `In-Reply-To` and `References` only accept well-formed message ids, so a recipient or subject cannot inject headers.

## Auth

1. The browser sends the user to Google with the `gmail.modify` scope, `access_type=offline` and a random `state`.
2. Google redirects to `/auth/callback`, which posts the code to `/api/auth/token`.
3. The route adds the client secret and exchanges the code (and later the refresh token) with Google. Nothing is stored server side.
4. Tokens go to `sessionStorage`. `getValidAccessToken()` refreshes when a token is older than 55 minutes.

## AI routes

All AI routes are wrapped by `aiRoute()` in `src/lib/ai-route.ts`, which in order:

1. rate limits by IP,
2. verifies the Google bearer token (`tokeninfo` audience must equal the configured client id, then the Gmail profile gives the address) and rate limits by user,
3. picks the Groq key: the visitor's `x-groq-key` header when present and well formed, otherwise `GROQ_API_KEY`,
4. reads the JSON body with a byte cap,
5. hands a ready model to the handler and maps any thrown `HttpError` to a JSON error.

Demo requests (`x-mailflow-demo: 1`) skip Google verification, use stricter caps and a per-IP budget, and can be switched off with `MAILFLOW_DEMO_AI=off`.

Email content is untrusted in every prompt. Handlers validate input with zod or `chat-guard` helpers, strip control and hidden characters, cap every field, escape `<` and `>` in JSON placed inside prompt tags, and discard model output that refers to ids the client never sent. The assistant can only open or reply to email ids that were in the request context.

## Background work

There is no server job runner. `useFlowBackground` checks for due snoozes and reminders every 60 seconds and when the tab becomes visible, and auto-triage runs from the open inbox. If the app is closed, nothing runs.

## Tests, CI, deploy

- `npm test` runs Vitest unit tests next to the code (`*.test.ts`). They cover the pure logic and the server guards, run offline and need no keys.
- `.github/workflows/ci.yml` runs type check, lint, tests and `next build` with dummy environment values.
- Vercel needs no configuration beyond environment variables. The `Dockerfile` builds a standalone server (`NEXT_STANDALONE=1`). See [docs/self-hosting.md](docs/self-hosting.md).

## Known limitations

- Gmail only, behind a restricted OAuth scope. See [docs/self-hosting.md](docs/self-hosting.md) for the verification caveats.
- Snooze, reminders and triage state are per browser. Another browser does not see them.
- Rate limiters are in memory, so they are per server instance.
- No attachment handling and no offline mode.
