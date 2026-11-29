# Privacy

MailFlowAI has no database and no analytics. This page lists what is kept where and what leaves your machine, based on what the code does. If you self-host, you are the operator and these facts apply to your deployment.

## Short version

- Your mail stays in Gmail. MailFlowAI keeps no copy on any server. The only copies are in your own browser: the last 100 inbox messages for offline reading, and message metadata for Insights.
- Small bits of state live in Gmail labels and in your browser.
- When you use an AI feature, the text it needs is sent through the MailFlowAI server to Groq. Nothing else is.
- The server keeps nothing between requests except short-lived rate-limit counters and daily AI credit counters in memory.

## Where things are stored

| What | Where | Details |
| :-- | :-- | :-- |
| Google access and refresh tokens | Browser `sessionStorage` (`gmail_access_token`, `gmail_refresh_token`, `gmail_token_timestamp`) | The active account. Cleared when the tab or browser session ends. |
| Other signed-in accounts | Browser `sessionStorage` (`mailflow_parked_accounts`, `mailflow_active_account`) | Address and tokens of up to two more accounts, so you can switch without signing in again. Cleared like the tokens above. |
| Writing style profile | Browser `localStorage` (`mailflow-voice-profile:<account>`) | Summary of habits such as greeting and sign-off, one per account. Not the raw samples. |
| Snippets | Browser `localStorage` (`mailflow-snippets:<account>`) | Your trigger and text pairs, stored per account. |
| Triage settings | Browser `localStorage` (`mailflow-triage:<account>`) | On or off, and when you last opened the digest, one per account. |
| Remote image choices | Browser `localStorage` (`mailflow-remote-images`) | Pairs of account and sender address for which you chose to load images. |
| Pending sign-out cleanup | Browser `localStorage` (`mailflow-accounts-pending-clear`) | Addresses whose local data is still being removed after a sign-out, so the removal can finish on the next start. |
| Snoozed mail and follow-up reminders | Browser IndexedDB (`mailflow-flow`) | Message id, thread id, subject, sender name, wake or reminder time. |
| Automation rules | Browser IndexedDB (`mailflow-rules`) | Your rules, which messages each rule already handled, the run history with message subject and sender for undo, and the auto-draft setting. Per account. |
| Insights scan | Browser IndexedDB (`mailflow-insights`) | Per scanned message: id, thread id, date, sender address and name, and read, sent, inbox and newsletter flags. No subjects or bodies. Per account. |
| Triage categories | Gmail labels `MailFlow/<category>` | Visible in Gmail. Delete the labels to remove them. |
| Snoozed state | Gmail label `MailFlow/Snoozed` | Message is moved out of the inbox under this label. |
| Cold outreach flag | Gmail label `MailFlow/Cold` | Visible in Gmail. Added by the cold outreach cleanup and by a first-time sender rule when you turn one on. |
| Reply tracking labels | Gmail labels `MailFlow/Needs reply` and `MailFlow/Awaiting reply` | Only after you turn on Track replies. Visible in Gmail on every device. `MailFlow/Needs reply` is the same label the AI inbox sort uses. MailFlowAI removes them from a conversation once it moves on. Delete the labels to remove them. |
| Reply tracking setting and checkpoint | Browser `localStorage` (`mailflow-replies:<account>`) | On or off, and the time of the last reply check, one per account. The checkpoint is how MailFlowAI knows which mail changed since the last check. |
| People you have written to | Browser IndexedDB (`mailflow-correspondents`) | Per address: whether a sent message to it exists and when that was checked. Used only by the first-time sender rule condition. Per account. |
| Saved inbox for offline reading | Browser IndexedDB (`mailflow-offline`) | Up to 100 recent inbox messages per account, including their bodies. |
| Labels added by automations | Gmail labels you name, created under `MailFlow/` | Visible in Gmail. |
| Reply drafts from automations | Gmail drafts | Saved, never sent. Undo in the run history deletes them. |

The demo keeps its own copies: IndexedDB databases get a `-demo` suffix, and per-account entries use the demo address. Exit demo deletes all of them.

Because the browser holds snoozes, reminders and rules, clearing site data or switching browsers loses them. Snoozed mail is still in Gmail under `MailFlow/Snoozed`, but it will not come back on its own without the stored record.

## What the MailFlowAI server sees

- **Sign-in:** the authorization code and, later, the refresh token pass through `/api/auth/token` so the client secret stays on the server. They are forwarded to Google and not stored or logged.
- **AI requests:** your Google access token is sent to prove who you are. The server asks Google's `tokeninfo` and Gmail profile endpoints to check it and to read your address, caches the result in memory for up to 5 minutes, and uses the address only as a rate-limit and credit-counter key.
- **Assistant mailbox tools:** when the assistant searches or reads mail, the server calls the Gmail API with your access token on your behalf, so those messages pass through the server on their way to the model.
- **Unsubscribe:** the server posts to the unsubscribe URL taken from a message header. It does not send mail content.
- **Logs:** the AI and unsubscribe route handlers log only an error name, not request bodies, mail content or keys. Your hosting platform may keep its own request logs.

Everything else, including inbox listing, labeling, sending, attachments, snooze, automations, reply tracking, Insights and cleanup scanning, goes from your browser straight to the Gmail API.

## Reply tracking and the catch-up on open

MailFlowAI has no background worker, so nothing runs while the app is closed. Reply tracking is off until you answer the one-time prompt with Track replies (or turn it on in Automations). When it is on, one check runs when the app opens, when you turn it on, from the Catch up now command, and right after you send a message.

- **What it reads:** the headers (`From`, `To`, `Cc`, `List-Id`, `List-Unsubscribe`, `Precedence`, `Auto-Submitted`, `In-Reply-To`, `References`), the dates and Gmail's own labels of messages that changed since the last check, and the threads they belong to. No message text is analysed and nothing is sent to Groq or any other service.
- **What it writes:** the Gmail labels `MailFlow/Needs reply` and `MailFlow/Awaiting reply`, added to and removed from your messages with the Gmail batch label call. It never sends, forwards, archives or deletes mail. The toast after a check says what changed and has an Undo.
- **Needs reply:** the newest message in a conversation is from someone else, your address is in `To` (not only `Cc`), it has no mailing list or automation headers, it is not in Gmail's Promotions, Social, Updates or Forums categories, and you have not answered it.
- **Awaiting reply:** the newest message is yours, it went to real people, and it is at least 3 days old with no answer. A thread you already follow with a reminder is shown once, under its reminder.
- **First-time sender (rule condition):** MailFlowAI asks Gmail whether you ever sent mail to the sender's address (a search of your Sent mail, one address at a time, remembered in `mailflow-correspondents`) and requires that the message is not a reply and has no mailing list headers. At most 25 addresses are looked up per run.
- **Quota:** a check reads at most 80 conversations, uses one label request per direction and never loops over your whole mailbox.

Turning reply tracking off stops the checks. Labels already added stay until you delete them.

## What goes to Groq

Only when you use the matching feature, and only these fields:

| Feature | Sent to Groq |
| :-- | :-- |
| Assistant chat | Your messages, a small context block (current view, up to 10 recent emails with id, subject, sender, date, a 200 character snippet), and anything the assistant reads with its tools: search results, email bodies truncated to 3000 characters, thread messages truncated to 1200 characters each. |
| Triage and digest | For each email: id, sender, subject, a snippet of up to 240 characters. Batches of up to 25 (triage) or 40 (digest). |
| Cold outreach check | Sender, subject and a snippet of up to 300 characters for the emails you ask it to check, at most 20 per request. |
| Draft reply, smart replies | Up to 8 (draft) or 3 (smart replies) recent thread messages, each up to 1500 characters, plus your style profile. |
| Improve text | The text you selected, up to 8000 characters, and the target language for translation. |
| Learn my style | Up to 20 of your recent sent messages, each cut to 500 characters. |
| Create a rule | The rule text you typed, up to 500 characters. |
| Automations that draft replies, auto-draft | The same as draft reply above, plus the rule's instruction for the reply, up to 300 characters. |
| Search with AI | Your description, up to 300 characters, today's date, and the names of your labels (up to 200). |
| Insights weekly digest | Aggregate numbers only (message counts, unread backlog, median reply time, busiest hour, newsletter read share) and up to 12 top senders, each as a display name or domain cut to 40 characters with its count and read share. No addresses, subjects or bodies. |

What Groq does with that data is governed by Groq's terms and your account settings there. Read [Groq's privacy policy](https://groq.com/privacy-policy) and check your data controls in the Groq console. Every request is made under the operator's Groq account and key, never under a key of yours. You do not enter a Groq key anywhere in the app.

The cleanup scan itself (sender grouping, unsubscribe parsing), rule matching and the Insights statistics run in your browser and send nothing to Groq.

## AI credits

AI is limited to a small number of credits per person per UTC day (`AI_DAILY_CREDITS`, 5 by default). A user-initiated AI request costs one credit, and a whole assistant turn, including its tool calls, costs one. A request that fails because the AI provider failed is refunded. Nothing calls AI in the background: sorting the inbox, automation drafts and smart replies wait for a button press.

The server counts credits in memory under your verified Google address (the same address used as a rate-limit key), or under the client IP for demo visitors who have no Google account. The count is not saved anywhere else. On serverless hosts it is per instance and starts over on a cold start, so it is a best-effort limit, not an exact ledger. The app reads your remaining credits and the reset time from response headers and keeps them only in memory.

## Demo mode

`/app?demo=1` uses a built-in sample mailbox held in memory. No Google account is involved. If you use the demo assistant, your messages and the sample mail it reads go to Groq like any other AI request, under the operator's key. Demo visitors get the same daily credits, counted by client IP.

## Revoking and deleting

- Sign out in the app to clear tokens from `sessionStorage` and the data this browser saved for that account: saved inbox, snoozes, reminders, rules, insights, triage and style settings, reply tracking setting, the list of people you have written to, snippets, and remote image choices.
- Revoke access at https://myaccount.google.com/permissions.
- Remove local data by clearing site data for the app's origin.
- Remove labels by deleting `MailFlow/*` in Gmail settings.
- There is nothing to delete on the server side.
