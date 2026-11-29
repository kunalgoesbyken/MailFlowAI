# Self-hosting

MailFlowAI is one Next.js app. There is no database to run. You need three things: a Google OAuth client, a Groq key (required for any AI feature), and somewhere to run Node.

## 1. Create the Google Cloud project

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable the **Gmail API** (APIs & Services, Library).
3. Configure the **OAuth consent screen** (APIs & Services, OAuth consent screen, or Google Auth Platform):
   - User type **External** (Internal only works inside a Google Workspace organisation).
   - Add the scope `https://www.googleapis.com/auth/gmail.modify`.
   - Leave the publishing status on **Testing** and add every Google account that will sign in as a **test user**.
4. Create credentials: **OAuth client ID**, type **Web application**.
   - Authorized redirect URIs: `http://localhost:3000/auth/callback` for local use, and `https://YOUR-DOMAIN/auth/callback` for production. The value must match `NEXT_PUBLIC_GMAIL_REDIRECT_URI` exactly, or `<your origin>/auth/callback` when that variable is unset.
5. Copy the client ID and client secret.

## 2. The unverified app and the 100 user limit

`gmail.modify` is a restricted scope. This has real consequences, and they are Google's rules, not something MailFlowAI can work around:

- **While the app is in Testing**, only the listed test users can sign in, up to 100 of them. Refresh tokens issued in Testing expire after 7 days, so those users will be asked to sign in again about once a week.
- **Every user sees an "unverified app" warning** and has to click through it, until the app is verified.
- **Going to Production without verification** keeps the unverified warning and the 100 user cap for the app's lifetime.
- **Verification** for restricted Gmail scopes requires a published privacy policy, a verified domain, a demo video, and an annual third-party security assessment (CASA), which is usually paid. Google's rules change, so read the current [OAuth verification requirements](https://support.google.com/cloud/answer/13463073) before planning around it.

The practical reading: self-hosting for yourself, a team, or a few dozen friends works fine in Testing mode. Running a public service for strangers needs verification. The shared demo at `/app?demo=1` avoids the problem because it never touches Google.

## 3. Environment variables

Copy `.env.example` to `.env.local` and fill it in.

| Variable | Where it is read | Required | Notes |
| :-- | :-- | :-- | :-- |
| `NEXT_PUBLIC_GMAIL_CLIENT_ID` | Browser and server, inlined at build time | Yes, to sign in | Rebuild after changing it. The server also uses it to check that incoming tokens were issued to your client. |
| `NEXT_PUBLIC_GMAIL_REDIRECT_URI` | Browser, inlined at build time | No | Defaults to `<origin>/auth/callback`. |
| `GMAIL_CLIENT_SECRET` | Server only, `/api/auth/token` | Yes, to sign in | Never prefix with `NEXT_PUBLIC_`. |
| `GROQ_API_KEY` | Server only, AI routes | For AI | The only key the AI uses. Users never enter a key. Without it every AI route answers 503 `ai_not_configured` and the app says AI is not configured on this server. |
| `AI_DAILY_CREDITS` | Server only, AI routes | No | AI requests each user may make per UTC day. Whole number from 1 to 10000, default 5. An invalid value makes AI routes answer 503. |
| `MAILFLOW_DEMO_AI` | Server only | No | Set to `off` so demo visitors cannot use `GROQ_API_KEY`. |
| `TRUSTED_PROXY_HOPS` | Server only | Behind a reverse proxy | How many proxies in front of the app append to `X-Forwarded-For`. The client IP is read that many entries from the right. Ignored on Vercel, which provides its own client IP header. |
| `NEXT_STANDALONE` | Build time | No | `1` emits a standalone server. The Dockerfile sets it. |

Every AI request is made with `GROQ_API_KEY`, so you pay for what your users spend. `AI_DAILY_CREDITS` is what bounds that cost per person. See [AI credits](#ai-credits).

## 4. Run it

### Locally

```bash
npm install
npm run dev
```

Open http://localhost:3000/app. Add `?demo=1` for the sample mailbox without signing in.

### Vercel

1. Import the repository in Vercel. The framework is detected as Next.js.
2. Add the environment variables above for Production (and Preview if you want it).
3. Add `https://YOUR-DOMAIN/auth/callback` to the OAuth client's redirect URIs.
4. Deploy. `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.

`vercel.json` adds security headers only. The AI routes are ordinary route handlers and answers stream, so check your plan's function duration limit if long assistant answers get cut off.

### Docker

```bash
docker build \
  --build-arg NEXT_PUBLIC_GMAIL_CLIENT_ID=your-client-id.apps.googleusercontent.com \
  --build-arg NEXT_PUBLIC_GMAIL_REDIRECT_URI=https://mail.example.com/auth/callback \
  -t mailflowai .

docker run -p 3000:3000 \
  -e NEXT_PUBLIC_GMAIL_CLIENT_ID=your-client-id.apps.googleusercontent.com \
  -e GMAIL_CLIENT_SECRET=your-client-secret \
  -e GROQ_API_KEY=gsk_your_key \
  mailflowai
```

- The `NEXT_PUBLIC_*` values are baked in at build time, so they are build arguments. Passing them only at `docker run` is not enough for the browser code.
- The secret and the Groq key are read at runtime, so pass them with `-e` or an env file, and never build them into the image.
- The image runs the standalone server as a non-root user on port 3000.
- Put it behind HTTPS. Google requires an https redirect URI for anything except `localhost`.
- Behind a reverse proxy, also pass `-e TRUSTED_PROXY_HOPS=1` (or the number of proxies you run) so rate limits are per visitor. See [Rate limits](#rate-limits).

### Without Docker, on your own server

```bash
npm ci
npm run build
npm start
```

Run it behind a reverse proxy that terminates TLS and appends the client address to `X-Forwarded-For`, and set `TRUSTED_PROXY_HOPS` to the number of proxies that do so (usually `1`). See [Rate limits](#rate-limits) for why.

## 5. Things to know when running it for others

- The rate limiters live in process memory. They are per server instance and reset on restart, so on a multi-instance deployment each instance counts separately.
- Anyone who can reach the demo route can spend `GROQ_API_KEY` up to the daily credits per client IP and the global demo cap below. Set `MAILFLOW_DEMO_AI=off` if you do not want that.
- The AI credit counters are in process memory too. On serverless hosts such as Vercel they are per instance and reset on a cold start, so the limit is best effort.
- Background features (snooze wake-ups, follow-up reminders, automation rules) run in the open browser tab. With the tab closed, nothing happens until the next visit. Nothing in the background calls AI: sorting the inbox, reply drafts, smart replies and digests run only when the user presses the button, so they never spend credits on their own.
- Security headers come from `vercel.json`. Outside Vercel, add equivalent headers in your proxy.

## Rate limits

Request limits are in `src/lib/ai-route.ts` (`AI_ROUTE_LIMITS` and `DEMO_LIMITS`). Assistant message, context and step limits are in `src/features/assistant/limits.ts`.

| Limit | Applies to | Default |
| :-- | :-- | :-- |
| Per client IP | Every AI request | 60 per minute |
| Per signed-in user | Every AI request with a Google token | 20 per minute |
| Global demo cap | All demo AI requests, together | 200 per 10 minutes |

The global demo cap bounds the cost of a public demo, no matter how many addresses the requests come from. The daily credits below apply on top of these limits.

### AI credits

Each user gets `AI_DAILY_CREDITS` credits per UTC day. The counter is keyed by the verified Google address, or by client IP for demo requests, which have no Google account.

- One credit is one user-initiated AI action. A whole assistant chat turn, with all its tool calls, costs one. A batched action (sorting the inbox, the cold email check) is served by a route that opts into runs: the server charges the first request, returns an `x-ai-run` header (a UUID it made up, valid only for that caller), and later requests that send it back are free until the route's batch cap (20 for sorting, 3 for the cold check) or 10 minutes pass. Run ids sent to other routes, or ids the server did not issue, are ignored and charged as usual. A run whose first request fails is refunded and gets no id.
- The credit is reserved before Groq is called and refunded when Groq fails (5xx, network error, timeout, provider rate limit, answered to the user as "AI is busy, try again in a minute." with the code `ai_busy`). Requests rejected for being invalid are not refunded.
- When a user has none left, the route answers `429` with `{ "error": "credits_exhausted", "resetAt": "<ISO time>" }`.
- Every AI response carries `x-ai-credits-remaining`, `x-ai-credits-limit` and `x-ai-credits-reset` (ISO time). `GET /api/ai/credits` returns the same numbers without spending a credit.
- Counters live in server memory, and expired entries are pruned, so memory stays bounded. On serverless hosts counts are per instance and reset on cold starts, so treat the limit as best effort. Behind your own proxy, set `TRUSTED_PROXY_HOPS`, or every demo visitor shares one allowance.

How the client IP is found:

- **On Vercel**, from the platform's `x-vercel-forwarded-for` header. Nothing to configure.
- **Behind your own proxy**, from `X-Forwarded-For`, counting `TRUSTED_PROXY_HOPS` entries from the right. Entries further left are written by the client and are not trusted. Set the number to exactly the proxies you run: too high and clients can pick their own address, too low and every request looks like it comes from your proxy.
- **With `TRUSTED_PROXY_HOPS` unset**, the server does not trust the header at all. Every request then falls into one shared per-IP bucket with a higher limit, and all demo visitors share one daily credit allowance. The per-user and global demo limits still apply.

## Troubleshooting

| Symptom | Likely cause |
| :-- | :-- |
| `redirect_uri_mismatch` from Google | The redirect URI in the OAuth client does not match `NEXT_PUBLIC_GMAIL_REDIRECT_URI` or your origin exactly, including scheme and trailing slash. |
| `Access blocked: app has not completed verification` | The signing-in account is not on the test user list. |
| Sign-in works but returns after a week | Refresh tokens from apps in Testing expire after 7 days. |
| `OAuth is not configured` | `GMAIL_CLIENT_SECRET` or `NEXT_PUBLIC_GMAIL_CLIENT_ID` is missing on the server. |
| `AI is not configured on this server` | No `GROQ_API_KEY` on the server. AI routes answer 503 `ai_not_configured` until it is set. |
| Everyone runs out of credits quickly | `AI_DAILY_CREDITS` is low, or `TRUSTED_PROXY_HOPS` is unset so every demo visitor shares one allowance. |
| Client ID change has no effect | It is inlined at build time. Rebuild. |
