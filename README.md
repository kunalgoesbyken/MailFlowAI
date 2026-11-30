# MailFlowAI

A free, open-source Gmail client with an AI assistant. It has no database: your mail stays in Gmail, small bits of state live in Gmail labels and your browser, and AI on your real mail runs on your device in Chrome. Groq, on the server's key with a small daily allowance of credits, only serves the demo mailbox and text you type for rule creation and AI search.

- Live: https://ai-mail-app-pearl.vercel.app/
- Demo with a sample mailbox, no sign-in: https://ai-mail-app-pearl.vercel.app/app?demo=1

![The MailFlowAI inbox with the demo mailbox](public/landing/inbox-light.webp)

## Deploy your own

Google caps an app like this at 100 users until it passes a paid security review, so the hosted demo cannot serve everyone. Run your own copy instead: you use your own Google OAuth client and your own Groq key, and nobody shares a limit. It takes about 15 minutes and costs nothing.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fkunalgoesbyken%2FMailFlowAI&env=NEXT_PUBLIC_GMAIL_CLIENT_ID,GROQ_API_KEY&envDescription=Your%20Google%20OAuth%20client%20ID%2C%20and%20a%20free%20Groq%20API%20key.%20Make%20the%20Google%20client%20first.&envLink=https%3A%2F%2Fgithub.com%2Fkunalgoesbyken%2FMailFlowAI%2Fblob%2Fmain%2Fdocs%2Fself-hosting.md%231-create-the-google-cloud-project&project-name=mailflowai&repository-name=mailflowai)

Make the Google OAuth client (section 1 of [docs/self-hosting.md](docs/self-hosting.md)) and a free Groq key (section 3) first, because the button asks for them. Once Vercel gives you a domain, add `https://YOUR-DOMAIN` to the client's authorized JavaScript origins. The two values it asks for are `NEXT_PUBLIC_GMAIL_CLIENT_ID` and `GROQ_API_KEY`. There is no client secret.

Or run it with Docker, with no clone needed:

```bash
docker build -t mailflowai --build-arg NEXT_PUBLIC_GMAIL_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com https://github.com/kunalgoesbyken/MailFlowAI.git && docker run -p 3000:3000 -e NEXT_PUBLIC_GMAIL_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com -e GROQ_API_KEY=YOUR_GROQ_KEY mailflowai
```

This works with Gmail only. A copy you deploy shows a setup screen that names any missing setting. See [docs/self-hosting.md](docs/self-hosting.md) for Docker behind HTTPS, plain Node, and the Google limits.

## Status, read this first

- Gmail only. There is no Outlook or IMAP support.
- Signing in with your own Google account on a self-hosted copy works, but Google treats the `gmail.modify` scope as restricted. Until the app passes Google's verification, the consent screen shows an "unverified app" warning and the app is capped at 100 users. See [docs/self-hosting.md](docs/self-hosting.md).
- There is no server-side job runner. Snooze wake-ups, follow-up reminders and automation rules only run while MailFlow is open in a browser tab. Anything that uses AI waits for a button press.
- Unit tests cover the pure logic and the server guards. Playwright specs in `e2e/` drive the demo mailbox. There are no published AI quality scores (see [Evals](#evals)).

## Features

### AI assistant

- On your real account the assistant is an agent that runs in your browser on Chrome's built-in on-device model. Your mail never reaches the MailFlowAI server.
- Searches and reads your mailbox, opens emails, switches views and opens reply drafts for you to review. It never sends on its own.
- Every change to your mailbox (archive, trash, mark read or unread, star, labels, snooze, move to inbox) is a proposal shown as a preview card with Approve and Cancel. Approved actions can be undone, and the session activity list keeps an Undo for each.
- Treats all email content as untrusted data, only acts on email ids it was shown, shows its replies as plain text, and caps tool steps.
- The demo mailbox keeps the server assistant on Groq, with sample mail.

### Triage

- Sorts inbox mail into seven categories (needs reply, FYI, newsletter, receipt, promo, social, calendar). Each category is a Gmail label named `MailFlow/<category>`, so it is visible in Gmail itself.
- Sorting is opt-in. When it is on, a Sort inbox button sorts unsorted mail. Mail Gmail already sorted, mailing lists and calendar invitations are labeled without AI, and in the demo a whole run uses at most one AI credit.
- Digest: an overview of what arrived since you last looked and what is waiting for your reply.

### Automations

- Write rules in your own words, such as "archive anything from linkedin.com" or "label receipts as Finance and mark read". The AI turns the text into a structured rule that you can test before turning it on.
- Conditions: sender, recipient, subject or body text, mailing list, triage category, older than N days. Actions: add a label, archive, mark read, star, snooze, save a reply draft. Rules can never send, forward or delete mail.
- Matching is plain code, not AI. "Test rule" shows which loaded emails would match and what would happen.
- Rules run on the inbox mail loaded in the tab when the app opens, after each sync and every few minutes, at most once per email per rule, with a cap on actions per run. A run history lets you undo each action, including labels, archive, snooze and saved drafts.
- Optional auto-draft: for emails triage marks as needing a reply, save a Gmail draft in your voice, a few per run when you press Run now. Drafts are never sent automatically.

### Cleanup

- Scans your inbox headers and groups mail by sender: count, unread, read rate, last received.
- Bulk archive, trash or mark read for a sender, with a 10 second undo.
- Unsubscribe from `List-Unsubscribe`: one-click POST (RFC 8058), a prefilled `mailto:` message, or the sender's page. The one-click request is sent by your browser straight to the sender, never through the MailFlowAI server. The link is checked first (https only, public host names only, no credentials, no port) and the request carries no cookies and no referrer.
- Cold outreach detection: a local scoring heuristic plus an optional AI check, labeled `MailFlow/Cold`.

### Voice

- Learns your writing style from your recent sent mail and stores the profile in your browser.
- Drafts replies in your voice (shorter, friendlier or more formal on request), suggests smart reply chips when you ask for them, and improves text you wrote: shorter, longer, fix grammar, translate.

### Search, labels and accounts

- Search with AI: describe the mail you want ("invoices from Acme last month with attachments") and review the Gmail query it builds before it runs. If the AI is unavailable, it runs as a plain Gmail search.
- Labels in the sidebar: filter by a label, create, rename and delete labels (deleting a label never deletes mail). System and `MailFlow/` labels are hidden behind a toggle.
- Apply or remove labels from an open email, or select several messages in the list to archive, mark read or unread, label or trash them together.
- Up to three Google accounts signed in at once, with a switcher in the sidebar. Signing out of one leaves the others.

### Reading and attachments

- HTML mail is sanitized and rendered in a sandboxed frame with no scripts. Remote images and known tracking pixels are blocked by default, with a "trackers blocked" note and a per-sender choice to load images. Quoted text is collapsed.
- Attachments: preview images and PDFs, download any file, attach files in compose by picking, dragging or pasting them (up to 18 MB in total). Forwarding keeps the original attachments.

### Insights

- Mail per day over the last 30 days (received and sent), top senders and newsletters with the share you read, unread backlog by age, median time to reply, the hours your mail arrives, and an inbox health summary.
- Computed in your browser from message metadata, with a clear note when the numbers are based on a sample of your latest messages. Cached per account with a refresh button.
- Weekly digest written by the AI from aggregate numbers and sender names only, never message content, with three suggestions, each with a button: review the sender in Cleanup, create a Gmail filter, or show the unread mail to snooze.

### Speed and flow

- Command palette (`Ctrl/Cmd+K`) with fuzzy search, and keyboard shortcuts: `j`/`k`, `c`, `r`, `f`, `s`, `e`, `h`, `u`, `#`, `/`, `?`.
- Snooze: the message leaves the inbox under a `MailFlow/Snoozed` label and comes back when its time is due, if MailFlow is open at that time.
- Follow-up reminders: track a sent message and get nudged if nobody replied. Checked while the app is open.
- Text snippets with `;trigger` expansion, and a 10 second undo window on send.

### Install and offline

- Installable as an app (web app manifest and a service worker that caches the app shell only, never mail).
- The last 100 inbox messages of each account are saved in the browser, so the inbox shows instantly and stays readable offline. Signing out clears them.
- Mobile layout with a bottom tab bar and a More sheet for the other views.

### On-device AI

- Sorting, digests, cold outreach check, draft and smart replies, improve text, writing style, Insights summary and the assistant run in Chrome on your device, with no credits and no mail sent to any server.
- Needs desktop Chrome 148 or newer on Windows, macOS, Linux or a Chromebook Plus, about 22 GB of free disk space and a GPU with more than 4 GB of video memory, or 16 GB of RAM with 4 or more cores. Chrome downloads the model once, after MailFlowAI asks you. Not available on phones.
- Rule creation and AI search are typed text, so they can fall back to the server when on-device AI is not ready. Only what you typed is sent.
- The demo mailbox is sample mail, not Google data, so the demo uses Groq through the server.
- Details are in [docs/privacy.md](docs/privacy.md#on-device-ai).

### Privacy

- No database, no analytics, no accounts of ours. See [docs/privacy.md](docs/privacy.md) for exactly what is stored where and what is sent to Groq.
- No key to paste. AI over your real mail runs on your device. The server's Groq key only serves the demo and typed-text rule and search requests, with `AI_DAILY_CREDITS` credits per network address per UTC day (default 5), counted in server memory (best effort on serverless hosts). Nothing calls AI in the background.

## How it compares

Only facts found on each project's public page are listed. "Not stated" means I did not find it on the page I read, not that the product lacks it: those pages can be incomplete, so check before relying on a blank. Checked 2026-11-27, and these products change.

| | MailFlowAI | Inbox Zero | Mail-0/Zero | Superhuman | Shortwave |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Open source | Yes (MIT) | Yes, web and desktop apps | Yes (MIT) | Not stated | Not stated |
| Providers | Gmail | Gmail, Outlook | Gmail, and says "Outlook, and more" | Not stated | Gmail |
| Needs a database to self-host | No | Yes (PostgreSQL, Redis for local dev) | Yes (PostgreSQL) | Not applicable, hosted | Not applicable, hosted |
| AI drafting | Yes, in your style | Pre-drafted replies | AI-driven, details not stated | Yes | Yes, learns your writing style |
| Inbox categorization | Yes, as Gmail labels | Through its AI rules | Not stated | Auto Labels, Split Inbox | Split inbox |
| Plain-English automation rules | Yes, while the app is open | AI rules in plain English | Not stated | Not stated | AI filters in plain English |
| Bulk unsubscribe and cleanup | Yes | Yes | Not stated | Auto Archive | Not stated |
| Cold email blocking | Detects and labels | Yes | Not stated | Not stated | Not stated |
| Snooze and follow-up reminders | Yes, while the app is open | Reply tracking | Not stated | Not stated | Follow-up reminders, AI-powered snooze |
| Team features | No | Team comments | Not stated | Not stated | Shared threads, assignments |
| Native mobile apps | No, installable web app | iOS and Android apps | Not stated | Not stated | iOS and Android |
| Runs as a background service | No, browser only | Not stated | Not stated | Not applicable, hosted | Not applicable, hosted |

Where MailFlowAI is smaller: it has no Outlook, no team features, no native mobile apps, no automation while the app is closed, and a much shorter track record. Where it differs by design: nothing to host besides the web app itself.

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
| `npx tsc --noEmit` | Type check |
| `npm run eval` | Assistant tool-calling eval, needs a Groq key |
| `npx playwright test` | End-to-end specs in `e2e/` against the demo mailbox, after `npm run build:e2e` (builds with the dummy settings in `e2e/e2e.env`) |

CI runs type check, lint and a production build on every pull request, then the Playwright specs against `next start` when `playwright.config.ts` is present.

## Evals

`npm run eval` runs the cases in `evals/cases.json` against the real model and checks which tools the assistant calls and with what arguments. It needs a Groq key and network access.

```bash
GROQ_API_KEY=gsk_... npm run eval
```

Optional variables: `EVAL_MODEL` (default `openai/gpt-oss-120b`), `EVAL_THRESHOLD` (pass rate from 0 to 1, default `0.9`) and `EVAL_ONLY` (comma separated case ids). The process exits with a non-zero code when the pass rate is below the threshold.

This repository does not publish eval scores. Results depend on the model version and vary between runs, so run it yourself. The eval builds the assistant from the same module as `/api/chat` (system prompt, tools and limits) and lets the read tools answer from the demo mailbox. It only grades which UI actions the assistant takes and with what arguments, so it is a smoke test of tool selection, not a full measure of answer quality.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md).

## Contributing and security

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SECURITY.md](SECURITY.md)

## License

[MIT](LICENSE)
