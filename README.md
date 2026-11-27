# MailFlowAI

A free, open-source Gmail client with an AI assistant. It has no database: your mail stays in Gmail, small bits of state live in Gmail labels and your browser, and the AI is Groq, using either the server's key or your own.

- Live: https://ai-mail-app-pearl.vercel.app/
- Demo with a sample mailbox, no sign-in: https://ai-mail-app-pearl.vercel.app/app?demo=1

![App preview](screenshots/app-preview.png)

## Status, read this first

- Gmail only. There is no Outlook or IMAP support.
- Signing in with your own Google account on a self-hosted copy works, but Google treats the `gmail.modify` scope as restricted. Until the app passes Google's verification, the consent screen shows an "unverified app" warning and is limited to 100 test users. See [docs/self-hosting.md](docs/self-hosting.md).
- There is no server-side job runner. Snooze wake-ups, follow-up reminders and auto-triage only run while MailFlow is open in a browser tab.
- Unit tests cover the pure logic. There are no end-to-end tests and no published AI quality scores (see [Evals](#evals)).

## Features

### AI assistant

- Chat sidebar built on the Vercel AI SDK, streaming from Groq `openai/gpt-oss-120b`.
- Reads your mailbox on request: search with Gmail syntax, read an email, read a thread. Summarizes threads and finds mail that needs a reply.
- Acts in the UI: opens an email, switches views, prefills a new message or a reply. It never sends on its own, you review every draft.
- Treats all email content as untrusted data, validates every email id it is given, and caps request sizes, tool steps and output length.

### Triage

- Sorts inbox mail into seven categories (needs reply, FYI, newsletter, receipt, promo, social, calendar). Each category is a Gmail label named `MailFlow/<category>`, so it is visible in Gmail itself.
- Auto-triage is opt-in and runs in batches while the app is open.
- Digest: an overview of what arrived since you last looked and what is waiting for your reply.

### Cleanup

- Scans your inbox headers and groups mail by sender: count, unread, read rate, last received.
- Bulk archive, trash or mark read for a sender, with a 10 second undo.
- Unsubscribe from `List-Unsubscribe`: one-click POST (RFC 8058), a prefilled `mailto:` message, or the sender's page. The one-click request is made by the server through an SSRF guard (https only, public addresses only, no credentials, pinned DNS result, limited redirects).
- Cold outreach detection: a local scoring heuristic plus an optional AI check, labeled `MailFlow/Cold`.

### Voice

- Learns your writing style from your recent sent mail and stores the profile in your browser.
- Drafts replies in your voice (shorter, friendlier or more formal on request), suggests smart reply chips, and improves text you wrote: shorter, longer, fix grammar, translate.

### Speed and flow

- Command palette (`Ctrl/Cmd+K`) with fuzzy search, and keyboard shortcuts: `j`/`k`, `c`, `r`, `f`, `s`, `e`, `h`, `u`, `#`, `/`, `?`.
- Snooze: the message leaves the inbox under a `MailFlow/Snoozed` label and comes back when its time is due, if MailFlow is open at that time.
- Follow-up reminders: track a sent message and get nudged if nobody replied. Checked while the app is open.
- Text snippets with `;trigger` expansion, and a 10 second undo window on send.

### Privacy

- No database, no analytics, no accounts of ours. See [docs/privacy.md](docs/privacy.md) for exactly what is stored where and what is sent to Groq.
- Bring your own Groq key: it is kept in your browser and sent with each AI request so the server never needs its own.

## How it compares

Only facts found on each project's public page are listed. "Not stated" means I did not find it on the page I read, not that the product lacks it: those pages can be incomplete, so check before relying on a blank. Checked 2026-11-27, and these products change.

| | MailFlowAI | Inbox Zero | Mail-0/Zero | Superhuman | Shortwave |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Open source | Yes (MIT) | Yes, web and desktop apps | Yes (MIT) | Not stated | Not stated |
| Providers | Gmail | Gmail, Outlook | Gmail, and says "Outlook, and more" | Not stated | Gmail |
| Needs a database to self-host | No | Yes (PostgreSQL, Redis for local dev) | Yes (PostgreSQL) | Not applicable, hosted | Not applicable, hosted |
| AI drafting | Yes, in your style | Pre-drafted replies | AI-driven, details not stated | Yes | Yes, learns your writing style |
| Inbox categorization | Yes, as Gmail labels | Yes, AI rules in plain English | Not stated | Auto Labels, Split Inbox | AI filters in plain English, split inbox |
| Bulk unsubscribe and cleanup | Yes | Yes | Not stated | Auto Archive | Not stated |
| Cold email blocking | Detects and labels | Yes | Not stated | Not stated | Not stated |
| Snooze and follow-up reminders | Yes, while the app is open | Reply tracking | Not stated | Not stated | Follow-up reminders, AI-powered snooze |
| Team features | No | Team comments | Not stated | Not stated | Shared threads, assignments |
| Native mobile apps | No | iOS and Android apps | Not stated | Not stated | iOS and Android |
| Runs as a background service | No, browser only | Not stated | Not stated | Not applicable, hosted | Not applicable, hosted |

Where MailFlowAI is smaller: it has no Outlook, no team features, no mobile apps, no background automation, and a much shorter track record. Where it differs by design: nothing to host besides the web app itself.

Sources: [Inbox Zero](https://github.com/elie222/inbox-zero), [Mail-0/Zero](https://github.com/Mail-0/Zero), [Superhuman](https://superhuman.com/), [Shortwave](https://shortwave.com/).

## Quick start

```bash
git clone <this repository>
cd <the cloned folder>
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000/app?demo=1 for the demo mailbox. To sign in with Google you need your own OAuth client, see [docs/self-hosting.md](docs/self-hosting.md). Environment variables are listed in [.env.example](.env.example).

## Scripts

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Next.js dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests, offline, no keys needed |
| `npm run test:watch` | Vitest in watch mode |
| `npx tsc --noEmit` | Type check |
| `npm run eval` | Assistant tool-calling eval, needs a Groq key |

CI runs type check, lint, tests and a production build on every pull request.

## Evals

`npm run eval` runs the cases in `evals/cases.json` against the real model and checks which tools the assistant calls and with what arguments. It needs a Groq key and network access, and it needs Node 22.18 or newer because it imports TypeScript sources directly.

```bash
GROQ_API_KEY=gsk_... npm run eval
```

Optional variables: `EVAL_MODEL` (default `openai/gpt-oss-120b`), `EVAL_THRESHOLD` (pass rate from 0 to 1, default `0.9`) and `EVAL_ONLY` (comma separated case ids). The process exits with a non-zero code when the pass rate is below the threshold.

This repository does not publish eval scores. Results depend on the model version and vary between runs, so run it yourself. The eval uses a shortened copy of the chat system prompt and does not exercise the mailbox read tools, so it is a smoke test of tool selection, not a full measure of assistant quality.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md).

## Contributing and security

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SECURITY.md](SECURITY.md)

## License

[MIT](LICENSE)
