# Self-hosting

MailFlowAI is one Next.js app. There is no database to run. You need three things: a Google OAuth client ID (no secret), a Groq key (used by the demo and by AI features that only see text you type), and somewhere to run Node. It works with Gmail only.

Why run your own copy: Google limits an app that uses the `gmail.modify` scope to 100 users until it passes a paid security review (see [section 2](#2-testing-mode-or-production)). With your own copy, you and the people you invite use your own Google project, so the shared limit never applies to you.

Short version:

1. Make a Google Cloud project and an OAuth client ([section 1](#1-create-the-google-cloud-project)).
2. Make a free Groq key ([section 3](#3-get-a-groq-key)).
3. Deploy with the Vercel button in the [README](../README.md#deploy-your-own), or run Docker or Node ([section 5](#5-run-it)).
4. Add `https://YOUR-DOMAIN` to the OAuth client's authorized JavaScript origins.

If a setting is missing, the sign in page shows a setup screen that names it.

## 1. Create the Google Cloud project

Google renamed the consent screen pages to **Google Auth Platform**, with the sections Overview, Branding, Audience, Clients and Data Access. If your console still shows "OAuth consent screen" and "Credentials", the same steps apply.

1. **Create a project.** Open the [Google Cloud Console](https://console.cloud.google.com/projectcreate), name it (for example `mailflow`) and create it. Make sure it is the selected project in the top bar.
2. **Turn on the Gmail API.** Open [the Gmail API page](https://console.cloud.google.com/apis/library/gmail.googleapis.com) and click **Enable**.
3. **Set up the consent screen.** Go to Google Auth Platform and click **Get started**:
   - App information: an app name (shown to users) and a support email.
   - Audience: choose **External**. **Internal** only works for accounts inside one Google Workspace organization and gives everyone else `org_internal`.
   - Contact information: an email address.
   - Finish: tick **I agree to the Google API Services: User Data Policy**, then **Continue** and **Create**.
4. **Add the Gmail scope.** Go to **Data Access**, click **Add or remove scopes**, find `https://www.googleapis.com/auth/gmail.modify` (or paste it under manually added scopes), then **Update** and **Save**. Add no other scopes. MailFlowAI asks for this one only, and Google shows the unverified screen when the scopes in the app and in the console do not match.
5. **Add test users.** Go to **Audience**, find **Test users**, click **Add users**, enter every Google address that will sign in (including yours) and save. Skip this if you plan to publish ([section 2](#2-testing-mode-or-production)).
6. **Create the OAuth client.** Go to **Clients**, click **Create client**, and choose application type **Web application**:
   - Name: anything. It only shows in the console.
   - Authorized JavaScript origins: add `http://localhost:3000` for local use, and `https://YOUR-DOMAIN` for production. These are origins: a scheme, a host and a port if it is not the default, with no path and no trailing slash. `http` is allowed only for `localhost`. No wildcards. MailFlowAI signs in with Google Identity Services in the browser, so it uses origins.
   - Leave **Authorized redirect URIs** empty. Sign in happens in a Google popup, not by redirecting the page.
   - Leave **Use this client for an AI-powered agent** off. It is for clients that talk to Google's Workspace MCP servers, which MailFlowAI does not use. It cannot be changed after the client is made.
7. **Copy the client ID.** It ends in `.apps.googleusercontent.com`. You do not need the client secret: MailFlowAI never uses it, and nothing in this app should hold it. Origin changes can take from 5 minutes to a few hours to apply.

Sources: [Configure the OAuth consent screen](https://developers.google.com/workspace/guides/configure-oauth-consent), [Create access credentials](https://developers.google.com/workspace/guides/create-credentials), [Manage OAuth clients](https://support.google.com/cloud/answer/6158849), [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes).

## 2. Testing mode or production

`gmail.modify` is a restricted scope. These are Google's rules, not something MailFlowAI can work around. Your app has a publishing status, set under **Audience**.

| | Testing | In production, not verified | In production, verified |
| :-- | :-- | :-- | :-- |
| Who can sign in | Only the listed test users, up to 100 | Any Google account, but only 100 new users in total | Anyone |
| Warning screen | Yes, a warning that the app is not verified | Yes, "unverified app". Users click **Advanced**, then continue | No |
| Consent | Lapses after 7 days, so the Google popup asks again about weekly | Does not lapse after 7 days | Does not lapse after 7 days |
| Cost | Free | Free | Verification is free. The yearly security assessment does not apply while the server never stores or receives Gmail data (see below) |
| Good for | Trying it out, yourself, a few friends | You and people you trust | A public service |

What Google says:

- In Testing, "test user authorizations expire seven days after consent, and any refresh token expires with them", and the list holds up to 100 users ([Manage app audience](https://support.google.com/cloud/answer/15549945), [OAuth 2.0 token expiry](https://developers.google.com/identity/protocols/oauth2#expiration)).
- An app that shows the unverified screen is limited to 100 new users in total. The cap is for the life of the project and cannot be reset ([Unverified apps](https://support.google.com/cloud/answer/7454865), [Manage app audience](https://support.google.com/cloud/answer/15549945)).
- Restricted scopes need Google's verification, and then an annual security assessment by a Google-approved assessor (CASA) for apps whose servers store or transmit that data. The assessment is not required for an app that keeps Google user data client-side, which is how MailFlowAI works: the server never receives your mail or your Google tokens ([Restricted scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification), [Security assessment](https://support.google.com/cloud/answer/13465431)). Verification itself, with a domain, a privacy page and a demo video, is still needed to remove the unverified screen and the 100 user cap.
- Apps that are only for your own Google account can use **Personal** audience, which needs no verification and shows no unverified screen. It is a one-way choice made when you set up the project, and it cannot be switched to External later ([Manage app audience](https://support.google.com/cloud/answer/15549945)).

Which to pick:

- **Just you, or a few people:** use Testing and accept signing in again each week. Or publish to production without verifying, so tokens last, and click through the unverified screen. Fine for personal use.
- **A team of up to 100:** publish to production without verifying. Every person sees the warning screen once.
- **A public service for strangers:** you need verification. MailFlowAI's hosted copy is not verified yet, which is why the demo at `/app?demo=1` exists: it never touches Google.

To publish, go to **Audience** and click **Publish app**. You do not have to submit for verification. The app then stays unverified, with the warning screen and the 100 user cap.

Google's rules change, so read the current [verification requirements](https://support.google.com/cloud/answer/13463073) before you plan around them, and confirm with Google that the client-side design exempts your copy from the assessment.

## 3. Get a Groq key

The demo mailbox and the AI features that only see text a user typed (describing a rule and describing a search) use one Groq key on the server. Users never enter a key. AI that reads real mail runs on the user's device and never reaches the server.

1. Sign up at [console.groq.com](https://console.groq.com/).
2. Open [API Keys](https://console.groq.com/keys) and create a key. It starts with `gsk_`.
3. Set it as `GROQ_API_KEY`. Do not prefix it with `NEXT_PUBLIC_`.

Groq has a free plan with rate limits that depend on the model. Check [Groq's rate limits](https://console.groq.com/docs/rate-limits) for current numbers. `AI_DAILY_CREDITS` (see [AI credits](#ai-credits)) keeps one person from using all of it. What Groq keeps about requests is in [docs/privacy.md](privacy.md#groq-data-retention).

## 4. Environment variables

Copy `.env.example` to `.env.local` and fill it in.

| Variable | Where it is read | Required | Notes |
| :-- | :-- | :-- | :-- |
| `NEXT_PUBLIC_GMAIL_CLIENT_ID` | Browser, inlined at build time | Yes, to sign in | Rebuild after changing it. This is the only Google setting. There is no client secret and no redirect URI. |
| `GROQ_API_KEY` | Server only, AI routes | For demo AI and typed-text AI | The only key the server AI uses. Without it every AI route answers 503 `ai_not_configured` and the sign in page says AI is off. |
| `AI_DAILY_CREDITS` | Server only, AI routes | No | Server AI requests each client IP may make per UTC day. Whole number from 1 to 10000, default 5. An invalid value makes AI routes answer 503. |
| `MAILFLOW_AI` | Server only | No | Set to `off` so nobody can use `GROQ_API_KEY`: not demo visitors and not the typed-text routes. `MAILFLOW_DEMO_AI=off` still works as an alias. |
| `TRUSTED_PROXY_HOPS` | Server only | Behind a reverse proxy | How many proxies in front of the app append to `X-Forwarded-For`. The client IP is read that many entries from the right. Ignored on Vercel, which provides its own client IP header. |
| `NEXT_STANDALONE` | Build time | No | `1` emits a standalone server. The Dockerfile sets it. |

Every AI request is made with `GROQ_API_KEY`, so you pay for what your users spend. `AI_DAILY_CREDITS` is what bounds that cost per person. See [AI credits](#ai-credits).

The setup check: `GET /api/setup` returns `true` or `false` for `NEXT_PUBLIC_GMAIL_CLIENT_ID` and `GROQ_API_KEY`, and never their values. The sign in page uses it to show which settings are missing.

## 5. Run it

### Locally

```bash
npm install
npm run dev
```

Open http://localhost:3000/app. Add `?demo=1` for the sample mailbox without signing in.

### Vercel

The quickest way is the Deploy button in the [README](../README.md#deploy-your-own). It clones the repository into your GitHub account and asks for the two settings. By hand:

1. Make the Google OAuth client and the Groq key first ([section 1](#1-create-the-google-cloud-project) and [section 3](#3-get-a-groq-key)).
2. Import the repository in Vercel. The framework is detected as Next.js.
3. Add `NEXT_PUBLIC_GMAIL_CLIENT_ID` and `GROQ_API_KEY` for Production (and Preview if you want it).
4. Deploy, then add `https://YOUR-DOMAIN` to the OAuth client's authorized JavaScript origins. Use your production domain. Preview deployments get their own URLs, which Google would also need to know.
5. `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.

`vercel.json` adds security headers only. The AI routes are ordinary route handlers and answers stream, so check your plan's function duration limit if long assistant answers get cut off. The Deploy button format is described in [Vercel's Deploy Button docs](https://vercel.com/docs/deploy-button/environment-variables).

### Docker

```bash
docker build \
  --build-arg NEXT_PUBLIC_GMAIL_CLIENT_ID=your-client-id.apps.googleusercontent.com \
  -t mailflowai .

docker run -p 3000:3000 \
  -e NEXT_PUBLIC_GMAIL_CLIENT_ID=your-client-id.apps.googleusercontent.com \
  -e GROQ_API_KEY=gsk_your_key \
  mailflowai
```

- The `NEXT_PUBLIC_*` values are baked in at build time, so they are build arguments. Passing them only at `docker run` is not enough for the browser code.
- The Groq key is read at runtime, so pass it with `-e` or an env file, and never build it into the image.
- The image runs the standalone server as a non-root user on port 3000.
- Put it behind HTTPS. Google requires an https origin for anything except `localhost`.
- Behind a reverse proxy, also pass `-e TRUSTED_PROXY_HOPS=1` (or the number of proxies you run) so rate limits are per visitor. See [Rate limits](#rate-limits).
- For a quick local try, use `http://localhost:3000` as the authorized JavaScript origin.

### Without Docker, on your own server

```bash
npm ci
npm run build
npm start
```

Run it behind a reverse proxy that terminates TLS and appends the client address to `X-Forwarded-For`, and set `TRUSTED_PROXY_HOPS` to the number of proxies that do so (usually `1`). See [Rate limits](#rate-limits) for why.

### Cloudflare

Not supported, and not tested. Running Next.js 15 on Cloudflare needs an adapter such as OpenNext. Use Vercel, Docker or Node.

## 6. Things to know when running it for others

- The rate limiters live in process memory. They are per server instance and reset on restart, so on a multi-instance deployment each instance counts separately.
- Anyone who can reach the demo or the typed-text routes (`/api/ai/rule`, `/api/ai/search`) can spend `GROQ_API_KEY` up to the daily credits per client IP and the global request cap below, which all callers share. Set `MAILFLOW_AI=off` if you do not want that.
- The AI credit counters are in process memory too. On serverless hosts such as Vercel they are per instance and reset on a cold start, so the limit is best effort.
- Background features (snooze wake-ups, follow-up reminders, automation rules) run in the open browser tab. With the tab closed, nothing happens until the next visit. Nothing in the background calls AI: sorting the inbox, reply drafts, smart replies and digests run only when the user presses the button, so they never spend credits on their own.
- AI on a real Gmail account runs in the user's Chrome, so it needs desktop Chrome 148 or newer and about 22 GB of free disk space (see [docs/privacy.md](privacy.md#on-device-ai)). Users on other browsers or phones get no AI on a real account, apart from rule creation and AI search, which use your Groq key.
- Settings sync copies each user's rules, snoozes, reminders, snippets, writing style and sort settings into a hidden message in that user's own Gmail under the label `MailFlow/Sync`. It uses the same `gmail.modify` scope and nothing is stored on your server.
- Security headers come from `vercel.json`. Outside Vercel, add equivalent headers in your proxy.

## Rate limits

Request limits are in `src/lib/ai-route.ts` (`AI_ROUTE_LIMITS` and `GLOBAL_LIMITS`). Assistant message, context and step limits are in `src/features/assistant/limits.ts`.

| Limit | Applies to | Default |
| :-- | :-- | :-- |
| Per client IP | Every AI request | 60 per minute |
| Global cap | All server AI requests from every caller, together | 200 per 10 minutes |
| Output tokens | Every server AI request | 1024 per answer |

The global cap bounds the cost of a public deployment, no matter how many addresses the requests come from. The daily credits below apply on top of these limits.

### AI credits

Each client IP gets `AI_DAILY_CREDITS` credits per UTC day, for the demo and for signed-in users alike. The server never learns who is signed in and never receives a Google token, so the client IP is the only key. People behind one shared address (an office, a mobile carrier) share one allowance.

- One credit is one user-initiated AI action. A whole assistant chat turn, with all its tool calls, costs one. A batched action (sorting the inbox, the cold email check) is served by a route that opts into runs: the server charges the first request, returns an `x-ai-run` header (a UUID it made up, valid only for that caller), and later requests that send it back are free until the route's batch cap (20 for sorting, 3 for the cold check) or 10 minutes pass. Run ids sent to other routes, or ids the server did not issue, are ignored and charged as usual. A run whose first request fails is refunded and gets no id.
- The credit is reserved before Groq is called and refunded when Groq fails (5xx, network error, timeout, provider rate limit, answered to the user as "AI is busy, try again in a minute." with the code `ai_busy`). Requests rejected for being invalid are not refunded.
- When a user has none left, the route answers `429` with `{ "error": "credits_exhausted", "resetAt": "<ISO time>" }`.
- Every AI response carries `x-ai-credits-remaining`, `x-ai-credits-limit` and `x-ai-credits-reset` (ISO time). `GET /api/ai/credits` returns the same numbers without spending a credit.
- Counters live in server memory, and expired entries are pruned, so memory stays bounded. On serverless hosts counts are per instance and reset on cold starts, so treat the limit as best effort. Behind your own proxy, set `TRUSTED_PROXY_HOPS`, or every visitor shares one allowance.

How the client IP is found:

- **On Vercel**, from the platform's `x-vercel-forwarded-for` header. Nothing to configure.
- **Behind your own proxy**, from `X-Forwarded-For`, counting `TRUSTED_PROXY_HOPS` entries from the right. Entries further left are written by the client and are not trusted. Set the number to exactly the proxies you run: too high and clients can pick their own address, too low and every request looks like it comes from your proxy.
- **With `TRUSTED_PROXY_HOPS` unset**, the server does not trust the header at all. Every request then falls into one shared per-IP bucket with a higher limit, and all visitors share one daily credit allowance. The global request cap still applies.

## Troubleshooting

When Google refuses a sign in, MailFlowAI shows a short message with the reason and what to do. It never prints Google's raw error text. The table uses Google's names for the errors, because those are what you will see on Google's own pages.

| What you see | Cause | Fix |
| :-- | :-- | :-- |
| `Error 400: origin_mismatch` in the Google popup | The page's origin is not in the OAuth client's list. The usual causes are a different scheme (`http` or `https`), host or port, or a trailing slash or path in the entry. | Add the exact `https://YOUR-DOMAIN` under Clients, Authorized JavaScript origins. Changes can take from 5 minutes to a few hours. Preview URLs on Vercel are different origins and need their own entry. |
| `Error 403: access_denied` on a Google page, "has not completed the Google verification process", "only developer-approved testers" | The app is in Testing and the account is not on the test user list. | Audience, Test users, add the address. Or publish the app ([section 2](#2-testing-mode-or-production)). |
| The app's "Sign in was cancelled" screen (`access_denied` in the address) | The person pressed Cancel, or did not allow the Gmail permission. | Try again and allow access. On a copy in Testing, check the account is a test user. |
| `Error 403: org_internal` | The audience is **Internal**, so only accounts in your Google Workspace organization can sign in. | Audience, change the user type to **External**, or sign in with an account from that organization. |
| "Google hasn't verified this app" | Normal for an unverified app that asks for a restricted scope. | Click **Advanced**, then the link to continue. It goes away only after Google verifies the app. After 100 new users the cap blocks more ([section 2](#2-testing-mode-or-production)). |
| The app shows "Google needs a quick confirmation" with a Continue button | Google sign in tokens last about an hour and the app has no refresh token. It asks Google for a new one by itself, and shows Continue when the browser blocked the quiet pop-up. | Click Continue. It is one click and opens a Google window for about a second. |
| "Your browser blocked the Google window" | A pop-up blocker stopped the sign in window. | Allow pop-ups for the site, then try again. |
| "Could not load Google sign in" | The browser could not load `accounts.google.com/gsi/client`, for example because of an ad blocker, a firewall or no connection. | Allow `accounts.google.com`, then try again. |
| Sign in works, then asks again after a week | The app is in Testing. Google lets a test user's consent lapse after 7 days. | Publish the app to production, unverified is fine for personal use. |
| "This copy is not set up right" (`invalid_client`, `origin_mismatch`, `oauth_not_configured`) | `NEXT_PUBLIC_GMAIL_CLIENT_ID` is missing or does not match the Google client, or the origin is not authorized. | Check `NEXT_PUBLIC_GMAIL_CLIENT_ID` and the authorized JavaScript origins. Redeploy. |
| The sign in page says "Finish setting up MailFlowAI" | A required setting is missing on the server, and the page lists which. | Set it and redeploy. `NEXT_PUBLIC_GMAIL_CLIENT_ID` is read at build time, so rebuild. |
| `AI is not configured on this server` | No `GROQ_API_KEY` on the server. AI routes answer 503 `ai_not_configured` until it is set. | Set `GROQ_API_KEY`. |
| Everyone runs out of credits quickly | `AI_DAILY_CREDITS` is low, or `TRUSTED_PROXY_HOPS` is unset so every demo visitor shares one allowance. | Raise `AI_DAILY_CREDITS`, or set `TRUSTED_PROXY_HOPS`. |
| Client ID change has no effect | It is inlined at build time. | Rebuild. |
