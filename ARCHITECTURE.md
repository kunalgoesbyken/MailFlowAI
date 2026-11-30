# Architecture

MailFlowAI is a Next.js 15 (App Router) and React 19 app. The browser talks to the Gmail API directly. AI on a real account runs in the browser on Chrome's built-in model. A thin set of route handlers exists only for the demo mailbox, for AI calls that carry text a user typed, and for a setup check. The server never receives Gmail data or Google tokens for a signed-in account. There is no database.

```mermaid
graph TD
    Browser["Browser: React UI, Zustand, IndexedDB, service worker"]
    Gmail["Gmail API"]
    Chat["/api/chat"]
    Ai["/api/ai/*"]
    Groq["Groq"]
    Google["Google Identity Services"]
    Chrome["Chrome on-device model"]

    Browser -->|"mail reads and writes"| Gmail
    Browser -->|"sign in popup, token to the page"| Google
    Browser -->|"AI on real mail"| Chrome
    Browser -->|"demo mailbox, typed text"| Chat
    Browser -->|"demo mailbox, typed text"| Ai
    Chat --> Groq
    Ai --> Groq
```

## Where state lives

| State | Location |
| :-- | :-- |
| Mail, labels, drafts | Gmail |
| Triage categories, snoozed and cold flags, labels added by rules | Gmail labels under `MailFlow/` |
| Settings copy: rules, applied ledger, run history, auto-draft setting, snoozes, reminders, snippets, voice profile, triage settings | One hidden message in the user's own Gmail under the label `MailFlow/Sync` (`SYNC_LABEL`, `src/services/mail/gmail/sync-store.ts`), written by `src/features/sync/`. The sections that sync are listed in `src/features/sync/sections.ts` |
| Tokens of the active account and of up to two parked accounts | `sessionStorage` (`src/lib/token-storage.ts`, `src/features/accounts/vault.ts`) |
| Voice profile and triage settings, per account | `localStorage` through `accountScopedStorage()` in `src/features/accounts/scoped-storage.ts` |
| Snippets, remote image choices | `localStorage` (snippets also sync, remote image choices do not) |
| Settings sync bookkeeping | `localStorage` `mailflow-sync:<account>` (`src/features/sync/meta.ts`) |
| On-device model status and download progress | Memory only (`src/features/local-ai/store.ts`). The model itself is kept by Chrome |
| Snoozed records and follow-up reminders | IndexedDB `mailflow-flow` |
| Rules, applied ledger, run history, auto-draft setting | IndexedDB `mailflow-rules` |
| Insights scan | IndexedDB `mailflow-insights` |
| Last 100 inbox messages for offline reading | IndexedDB `mailflow-offline` |
| App shell and static assets | Service worker cache (`public/sw.js`), never mail |
| Rate-limit counters, daily AI credit counters | Server memory, per instance |

Every IndexedDB store goes through `openIdb()` in `src/lib/idb.ts`, a thin layer over the `idb` package that creates the stores and indexes on upgrade and closes the connection when another tab upgrades the database. Every feature that keeps data per account registers a cleanup with `registerAccountCleanup()` in `src/lib/account-data.ts`. Signing out of an account awaits all of them before the page reloads, and a startup sweep retries any cleanup that did not finish. The demo keeps its databases under `-demo` names (`demoScopedKey()`), and Exit demo runs the demo account's cleanups and then deletes those names (`src/features/demo/exit.ts`).

Exact keys and what is sent to Groq are in [docs/privacy.md](docs/privacy.md).

## Directory map

```
app/                      Next.js routes
  page.tsx                Landing page
  app/page.tsx            The mail client (client component)
  privacy/, terms/        Policy pages for Google verification
  manifest.ts             PWA manifest
  api/chat/               Assistant, streaming
  api/ai/*                One route per AI task: triage, digest, cold, draft, smart-replies,
                          improve, style, rule, search, insights
  api/setup/              Which required settings are set, as booleans only
src/
  App.tsx                 Session bootstrap, then the app shell
  components/             Shared primitives only (ui/, error boundary, loading and error screens, theme)
  store/                  Main Zustand store and folder paging
  services/gmail/         Gmail client layer, the only code that calls Gmail from the browser
  services/mail/          Provider ports (reader, writer, labels), capabilities, canonical system labels, neutral search filters and the Gmail adapter
  services/auth.ts        Token lifecycle
  lib/                    AI route wrapper, rate limits, AI client, prompt helpers,
                          IndexedDB helper, per-account cleanup registry, and the shared helpers below
  types/                  Shared types and the one list of views
  features/
    shell/                App shell, sidebar, view router, mobile tab bar and More sheet, view registry (nav.ts), hotkeys
    mail/                 Mailbox list, detail, compose with Gmail drafts, filter bar, folder views (Inbox to Trash) and mail actions
    auth/                 Session bootstrap, signed-in check and the sign-in screen
    accounts/             Account switcher, token vault for up to three accounts, per-account storage
    local-ai/             Chrome Prompt API wrapper: availability, download, sessions, structured output, context fitting, setup UI, and callAi which picks device or server
    assistant/            Chat UI, demo (server) chat agent and tools, and agent/ with the on-device agent loop, tools, proposals and approval UI
    triage/               Categories, label service, runner, digest
    cleanup/              Sender scan, bulk actions, unsubscribe, cold detection
    voice/                Style profile, drafts, smart replies, improve
    flow/                 Command palette, snooze, reminders, snippets, undo send
    rules/                Automations: rule parsing, matching, runner, ledger, history and undo
    search/               Natural-language search turned into a Gmail query
    labels/               Labels section in the sidebar, label picker and dialogs
    bulk/                 Multi-select, bulk actions and the one undoable label-change path (undo toasts) used by every mail action
    attachments/          Attachment list, preview, download, compose attachments
    safe-html/            Sanitizing and sandboxed rendering of HTML mail, tracker and image blocking
    insights/             Mailbox statistics, charts and the weekly AI digest
    offline/              Saved inbox for offline reading and the offline notice
    pwa/                  Service worker registration and app metadata
    sync/                 Settings copy in Gmail (`MailFlow/Sync`): sections, snapshot, merge, export and import
    replies/              Reply tracking labels and the check on open
    correspondents/       Which addresses you have written to, for the first-time sender rule
    catch-up/             Catch up on open
    demo/                 Sample mailbox that answers Gmail requests in memory
    landing/              The landing page
e2e/                      Playwright specs that drive the demo mailbox
evals/                    Assistant tool-calling eval (npm run eval)
public/sw.js              Service worker
```

New features go in `src/features/<name>/` and plug into shared files with small additive edits. Views are declared once in `VIEWS` (`src/types/email.ts`) and described in `src/features/shell/nav.ts`, which feeds the sidebar, the mobile tab bar and the More sheet. The command palette is extended through `registerCommands()` in `src/features/flow/commands.ts`.

## Shared helpers

One module per concern in `src/lib/`; features import these instead of keeping private copies.

| Module | Owns |
| :-- | :-- |
| `format.ts` | Every `Intl` instance: counts, times, dates, relative time, bytes and the sort collator |
| `time.ts` | `SECOND_MS`, `MINUTE_MS`, `HOUR_MS`, `DAY_MS` |
| `local-date.ts` | Local calendar arithmetic (`addLocalDays`, `startOfLocalDay`) |
| `plural.ts` | Count plus noun, using `Intl.PluralRules` |
| `sender.ts` | `senderLabel`, `senderWithAddress`, `senderInitial` |
| `errors.ts` | The error classes: `UserFacingError`, `HttpError`, `AiError`, `GmailApiError`, `MessageGoneError` and the `AppError` factories |
| `error-message.ts` | `messageOf(error, fallback)` and `toastError()`: the only place an error becomes text for the user. Provider response bodies are never shown |
| `safe-storage.ts` | `local` and `session` wrappers that never throw and read JSON through a zod schema |
| `base64.ts`, `address.ts`, `file-safety.ts` | Pure encoding, address parsing and file name or MIME type hardening, shared by `services/gmail` and features |
| `use-interval-when-visible.ts` | One poller hook that skips ticks while the tab is hidden and runs once when it becomes visible |

## Errors

Errors are classes from `src/lib/errors.ts`. Text meant for the user is thrown as `UserFacingError`. Gmail failures are `GmailApiError` with the HTTP status, and `messageOf()` maps the status to a plain sentence. The message carried by the error keeps the provider body for logs only. Responses that are read as JSON are checked with zod at the client edge (`readJson()` in `services/gmail/response.ts`).

## Gmail access

Every Gmail call from the browser goes through `src/services/gmail/`. `client.ts` builds the `ky` client, and in demo mode swaps in an in-memory fake that is loaded with a dynamic import, so no request leaves the page and real users never download the sample mailbox. Feature code uses the service layer (`getMailService()` in `features/flow/mail-service.ts`, `cleanupService`, the triage `LabelService`) and never calls `googleapis.com` itself. New code reaches mail through `getMailProvider()`, which returns the active account's `MailProvider` from `src/services/mail/registry.ts`; the Gmail adapter in `src/services/mail/gmail/` delegates to the client layer above. The one other reader is `features/assistant/gmail-read.ts`, used only by the demo assistant on the server. It reads the in-memory demo mailbox with the demo token, so no Gmail request and no Google token is involved. The assistant for a real account reads through `getMailProvider()` in the browser (`features/assistant/agent/provider-reader.ts`).

The Gmail client retries with ky's defaults (2 retries, network failures only: the client is created with `throwHttpErrors: false`, so ky never sees an HTTP status to retry on, and POST is never retried). The limit is set explicitly in `services/gmail/client.ts`.

`api.ts` and `mime.ts` build outgoing messages by hand. Header values are stripped of control characters, the subject is MIME encoded, attachment file names use RFC 2231 encoding, attachments are capped at 18 MB in total, and `In-Reply-To` and `References` only accept well-formed message ids, so a recipient, subject or file name cannot inject headers.

## Rendering mail

HTML bodies are sanitized with DOMPurify (`features/safe-html/sanitize.ts`) and shown in an iframe whose `sandbox` has no `allow-scripts`, with a strict Content Security Policy in the `srcdoc`. Links open in a new tab. Remote images and known tracking pixels are blocked by default. The reader can load images for one sender, and that choice is remembered in the browser. Quoted text is collapsed behind "Show trimmed content".

## Auth

1. The browser loads Google Identity Services and calls `initTokenClient` with the `gmail.modify` scope. Google shows the account chooser and consent in a popup.
2. The popup returns an access token to the page. There is no code, no refresh token, no client secret and no server hop.
3. The token goes to `sessionStorage`. `getValidAccessToken()` asks Google for a new one quietly (`prompt: ''`, `login_hint`) once it is 55 minutes old, or after a Gmail 401. If the browser blocks the quiet popup, a Continue banner appears and the click does the same request.
4. If a required setting is missing, the sign in page asks `GET /api/setup` (booleans only, never values) and shows which ones to set. Google errors map to a short message and Google's own text is never printed.
5. Adding another account parks the current token in the vault and runs the popup with the account chooser. Switching reuses a fresh parked token, or opens the quick popup with the address as a hint, then reloads the mailbox. At most three accounts are signed in at once.

## AI routes

All AI routes, including `/api/chat`, are wrapped by `aiRoute()` in `src/lib/ai-route.ts`, which in order:

1. rate limits by client IP,
2. requires `GROQ_API_KEY` in the environment and answers 503 `ai_not_configured` without it. There is no per-user key,
3. identifies the caller. Demo requests (`x-mailflow-demo: 1`) may use every route. Every other caller may only use a route that lists `typedFields` (`/api/ai/rule`, `/api/ai/search` and `/api/ai/improve`), and gets 403 `device_only` on the others and 400 `mail_rejected` for any body field not in the list. Then the `MAILFLOW_AI=off` switch and the one global request budget (`GLOBAL_LIMITS`) are checked for every caller. There is no Google token: callers are keyed by client IP,
4. reads the JSON body with a byte cap,
5. reserves one daily credit for the caller (`src/lib/ai-credits.ts`), or answers 429 `{ "error": "credits_exhausted", "resetAt": "<iso>" }`,
6. hands a ready model to the handler, adds `x-ai-credits-remaining`, `x-ai-credits-limit` and `x-ai-credits-reset` headers to the response, and maps any thrown `HttpError` to a JSON error.

`GET /api/ai/credits` returns the same numbers without reserving a credit. A real account that uses on-device AI never calls it: the credits indicator reads the store only when the demo or a server fallback is in use (`useAiCreditsStatus`).

The client IP comes from the platform header on Vercel. Elsewhere it is read from `X-Forwarded-For`, counting `TRUSTED_PROXY_HOPS` entries from the right. Without that variable the server cannot tell clients apart, so every request shares one aggregate per-IP bucket and all callers share one credit allowance, while the global limits still apply.

### Daily credits

Each caller gets `AI_DAILY_CREDITS` credits (default 5, validated with zod) per UTC day. The counter is keyed by the client IP, the same for demo visitors and for real accounts that use a typed-text route, because the server never learns who is signed in. It is a map in server memory, using the same pattern as the rate limiters: entries from earlier days are swept when the day changes and the map is capped, so memory stays bounded. On serverless hosts counts are per instance and reset on a cold start, so the limit is best effort.

One user-initiated request costs one credit and a whole assistant turn, with its tool steps, costs one. The credit is reserved before Groq is called and refunded once if the upstream call fails (5xx, network, timeout or provider rate limit, or an error in the chat stream). Invalid requests are not refunded. Background code never calls AI: inbox sorting, reply drafts from automations and smart replies each start from an explicit user action, and automation drafts are limited to the credits left.

On the client, `aiFetch` in `src/lib/ai-client.ts` adds the identity headers and feeds every response's credit headers to one store (`src/lib/ai-credits-store.ts`). The assistant header meter, the disabled state and tooltip of every AI button (`useAiGate()`) and the composer message all read that store. Malformed headers are ignored. Server AI can be switched off with `MAILFLOW_AI=off` (`MAILFLOW_DEMO_AI=off` still works), and every server AI request, demo or not, counts against one global request budget and one output-token cap (`GLOBAL_LIMITS`). Real accounts do not use credits while on-device AI is ready: only the demo and the typed-text fallbacks for rule creation and AI search do (`callAi` in `src/features/local-ai/task.ts`).

Email content is untrusted in every prompt. Handlers validate input with zod or the assistant's `chat-request` parser, strip control and hidden characters, cap every field, escape `<` and `>` in JSON placed inside prompt tags, and discard model output that refers to ids the client never sent. The assistant can only open or reply to email ids that were in the request context. Rule parsing and search translation return output validated against a zod schema, never raw model text, and rules can only use a fixed list of actions that excludes sending, forwarding and deleting.

## Background work

There is no server job runner. Everything below runs in an open tab and stops when the app is closed.

- `useFlowBackground` checks for due snoozes and reminders every 60 seconds and when the tab becomes visible.
- `useSettingsSync` (`src/features/sync/engine.ts`) compares the settings with the copy in Gmail when the app loads and waits 5 seconds after a change and writes a new copy at most once a minute. Sign out first tries to save pending changes.
- Sorting the inbox runs only when the user presses Sort inbox, and stops when credits run out.
- The automations runner applies rules to the inbox mail loaded in the tab when the app loads, after each inbox sync, every 3 minutes and when the tab becomes visible. These scheduled runs skip rules that draft replies; drafts are written only by Run now or Apply on a rule, within the credits left. A Web Lock keeps two tabs from running at the same time, the applied ledger keeps a message from being handled twice by the same rule, and each run is capped (`RUN_LIMITS` in `features/rules/runner.ts`).

## Tests, CI, deploy

- `e2e/` holds Playwright specs that drive the demo mailbox against a production server.
- `.github/workflows/ci.yml` runs type check, lint and `next build` with dummy environment values. A second job builds the app, installs Chromium and runs `npx playwright test` against `next start` when `playwright.config.ts` is present.
- Vercel needs no configuration beyond environment variables. The `Dockerfile` builds a standalone server (`NEXT_STANDALONE=1`). See [docs/self-hosting.md](docs/self-hosting.md).

## Known limitations

- Gmail only, behind a restricted OAuth scope. See [docs/self-hosting.md](docs/self-hosting.md) for the verification caveats.
- Snoozes, reminders, rules, snippets, the voice profile, triage settings, the applied ledger and run history sync through the hidden `MailFlow/Sync` message in Gmail, but only when the app is open and online, so another browser may be up to a minute behind. Remote image choices, the Insights scan, the offline inbox copy and tokens stay in the browser. A change made on two devices before they sync is merged, and the Gmail copy wins for an item present in both.
- On-device AI needs desktop Chrome 148 or newer and about 22 GB of free disk space. Other browsers and phones cannot run AI on a real account, except rule creation and AI search, which fall back to the server with only the typed text. See [docs/privacy.md](docs/privacy.md#on-device-ai).
- Automations only see inbox mail loaded in the open tab, not older pages or other folders.
- Offline mode covers reading the last saved inbox. Sending and other changes need a connection.
- Rate limiters are in memory, so they are per server instance.
