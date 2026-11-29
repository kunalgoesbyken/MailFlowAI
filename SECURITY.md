# Security Policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue or pull request.

Use GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Include what you found, the steps or a minimal proof of concept to reproduce it, and the version or commit you tested.

You can expect an acknowledgement within a few days. This is a small open-source project run by volunteers, so fixes are best effort, but reports that put user mailboxes at risk are handled first. Please give a reasonable time to fix before you disclose publicly.

## Supported versions

Only the latest commit on the default branch is supported. There are no maintained release branches.

## Scope

In scope:

- The route handlers in `app/api/*`: authentication, rate limiting, request size limits, SSRF protection in `/api/unsubscribe`, prompt-injection handling.
- Token handling in the browser and in `/api/auth/token`.
- Mail composition (header injection, attachment file names) and HTML rendering of email bodies (XSS, sandbox escapes, remote content that slips past image and tracker blocking).
- Automations doing anything outside their allowed actions, such as sending, forwarding or deleting mail.
- Anything that lets one user read or act on another user's mailbox.

Out of scope:

- Findings that need an already compromised browser or a malicious browser extension.
- Missing security headers on deployments that are not Vercel (`vercel.json` ships the headers, other hosts must add their own).
- Rate limits being per instance. This is documented behavior.
- Google's own "unverified app" warning and the 100 test user limit.
- Denial of service through volume alone.
- Reports about third-party services (Google, Groq, Vercel) themselves.

## Security design notes

- **OAuth client secret** lives only on the server. The code exchange and token refresh go through `/api/auth/token`.
- **Tokens** of every signed-in account are stored in `sessionStorage`, so they do not survive closing the browser session, but script running on the page can read them. Treat any XSS as critical.
- **Every AI route** requires a Google access token whose audience is the configured client id, plus per-IP and per-user rate limits, a byte cap on the body, and size caps on every field. Every user, and every client IP in demo mode, also has a daily AI credit allowance (`AI_DAILY_CREDITS`), kept in server memory and best effort on serverless hosts. Demo requests, which skip Google verification, share one global cap across all demo visitors and can be disabled with `MAILFLOW_DEMO_AI=off`. The client IP comes from the platform header on Vercel, or from `X-Forwarded-For` counted `TRUSTED_PROXY_HOPS` entries from the right; without that variable the header is ignored.
- **Email content is untrusted** in every prompt: it is stripped of control and hidden characters, size capped, escaped before being placed in tagged blocks, and the assistant can only act on email ids that were in the request context. The assistant cannot send mail, it only prefills a draft that the user reviews.
- **Unsubscribe requests** are made by the server only to public https hosts: no credentials, no custom ports, no IP literals, DNS answers must all be public addresses and the connection is pinned to the resolved address, redirects are limited and re-validated.
- **Outgoing mail** strips control characters from address headers, MIME-encodes the subject, encodes attachment file names per RFC 2231 and accepts only well-formed message ids for threading headers.
- **HTML mail** is sanitized with DOMPurify and rendered in an iframe sandbox without `allow-scripts`, with a Content Security Policy in the `srcdoc`. Remote images are blocked until the reader allows them for a sender.
- **Automations** are parsed by the AI into a zod-validated rule whose actions come from a fixed list (label, archive, mark read, star, snooze, save a draft). Matching is plain code, and drafts are never sent.
- **Dependencies** are installed from `package-lock.json`. Run `npm audit` if you self-host.

## Hardening checklist for operators

- Serve only over HTTPS and keep `GMAIL_CLIENT_SECRET` and `GROQ_API_KEY` out of the repository and the image.
- Put a reverse proxy in front that appends the client address to `X-Forwarded-For`, and set `TRUSTED_PROXY_HOPS` to the number of proxies you run. Without it, every visitor shares one rate-limit bucket. See [docs/self-hosting.md](docs/self-hosting.md#rate-limits).
- Add the same security headers that `vercel.json` sets if you are not on Vercel.
- Keep the OAuth consent screen on Testing with a short list of test users unless you have completed Google's verification.
