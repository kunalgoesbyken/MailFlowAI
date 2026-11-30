# Privacy

MailFlowAI has no database and no analytics. This page lists what is kept where and what leaves your machine, based on what the code does. If you self-host, you are the operator and these facts apply to your deployment.

## Short version

- Your mail stays in Gmail. MailFlowAI keeps no copy on any server. The only copies are in your own browser: the last 100 inbox messages for offline reading, and message metadata for Insights.
- Small bits of state live in Gmail labels and in your browser. Your rules, snoozes, reminders, snippets, writing style and triage settings are also backed up as one small hidden message in your own Gmail, so clearing browser data or switching device does not lose them.
- For a signed-in Google account the MailFlowAI server never sees your mail, your mail details or your Google tokens. Your browser talks to Google directly.
- AI that reads your mail runs on your device. Groq, the online AI service, only gets text you type yourself, plus the sample mail of the demo mailbox, which is not Google data.
- The server keeps nothing between requests except short-lived rate-limit counters and daily AI credit counters in memory, counted by network address.

## Google API Services User Data Policy

MailFlowAI's use and transfer of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the [Limited Use](https://developers.google.com/terms/api-services-user-data-policy#additional_requirements_for_specific_api_scopes) requirements.

In plain words, for the `gmail.modify` scope this app asks for:

- Gmail data is used only for the features you see and use: reading, sorting, labeling, searching and sending mail, and the AI features you press a button for.
- Gmail data is not sold, not used for ads, and not given to data brokers.
- The MailFlowAI server does not receive, store or log Gmail data or Google tokens. It is not read by people. The only copies are in your own browser.
- Gmail data is not sent to the AI provider (Groq). Groq only receives text you typed, as listed under [What goes to Groq](#what-goes-to-groq). It is not used to build or train a model of ours.

For the Workspace version of these rules, see [Google Workspace user data and developer policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy).

## What goes where

```
Your browser ---------------------------------> Gmail API and Google sign in
 (tokens, offline copy,                          (reads, labels, sends, drafts)
  rules, snoozes, settings,
  on-device AI)
     |
     |  only text you typed for an AI feature,
     |  or the demo mailbox's fake mail
     v
MailFlowAI server ---------------------------> Groq
 (no Google tokens, no Gmail data,               (answers the AI request)
  counters in memory, stores nothing)
```

| Place | What it holds or sees | How long |
| :-- | :-- | :-- |
| Your browser | The access token in `sessionStorage`, plus an offline copy of 100 inbox messages, rules, snoozes, settings and a style profile. See the table below. | The token until the tab or browser session ends. The rest until you sign out or clear site data. |
| Gmail | Your mail, plus `MailFlow/` labels and drafts the app saves. | Until you delete them. |
| MailFlowAI server | For a signed-in account: nothing from Gmail and no Google token. It sees the text you typed for an AI feature, your network address (for limits) and normal web requests. | Counters for the current period only. Nothing is saved. |
| Groq | Only the fields in [What goes to Groq](#what-goes-to-groq). | See [Groq data retention](#groq-data-retention). |
| Google | Your sign in and the Gmail API calls, which your browser makes directly. | Under Google's own policies. |
| Your host (Vercel, Docker host) | Its own request logs, outside this app's control. | Set by the host. |

## Where things are stored

| What | Where | Details |
| :-- | :-- | :-- |
| Google access token | Browser `sessionStorage` (`gmail_access_token`, `gmail_token_timestamp`) | The active account. There is no refresh token: when the token expires after about an hour the app asks Google for a new one in a quick pop-up. Cleared when the tab or browser session ends. |
| Other signed-in accounts | Browser `sessionStorage` (`mailflow_parked_accounts`, `mailflow_active_account`) | Address and access token of up to two more accounts, so you can switch quickly. An old token means a quick Google pop-up when you switch. Cleared like the tokens above. |
| Writing style profile | Browser `localStorage` (`mailflow-voice-profile:<account>`) | Summary of habits such as greeting and sign-off, one per account. Not the raw samples. |
| Snippets | Browser `localStorage` (`mailflow-snippets:<account>`) | Your trigger and text pairs, stored per account. |
| Triage settings | Browser `localStorage` (`mailflow-triage:<account>`) | Sorting on, off or not chosen yet, and when you last opened the digest, one per account. |
| Remote image choices | Browser `localStorage` (`mailflow-remote-images`) | Pairs of account and sender address for which you chose to load images. |
| Demo flags | Browser `sessionStorage` (`mailflow-demo`, `mailflow-demo-provider`) | Only set while you use the demo mailbox. Cleared when you exit the demo or end the tab. |
| Pending sign-out cleanup | Browser `localStorage` (`mailflow-accounts-pending-clear`) | Addresses whose local data is still being removed after a sign-out, so the removal can finish on the next start. |
| Snoozed mail and follow-up reminders | Browser IndexedDB (`mailflow-flow`) | Message id, thread id, subject, sender name, wake or reminder time. |
| Automation rules | Browser IndexedDB (`mailflow-rules`) | Your rules, which messages each rule already handled, the run history with message subject and sender for undo, and the auto-draft setting. Per account. |
| Insights scan | Browser IndexedDB (`mailflow-insights`) | Per scanned message: id, thread id, date, sender address and name, and read, sent, inbox and newsletter flags. No subjects or bodies. Per account. |
| Triage categories | Gmail labels `MailFlow/<category>` | Visible in Gmail. Delete the labels to remove them. |
| Snoozed state | Gmail label `MailFlow/Snoozed` | Message is moved out of the inbox under this label. Mail left under it with no saved wake time still shows in Snoozed, so it can be unsnoozed. |
| Cold outreach flag | Gmail label `MailFlow/Cold` | Visible in Gmail. Added by the cold outreach cleanup and by a first-time sender rule when you turn one on. |
| Reply tracking labels | Gmail labels `MailFlow/Needs reply` and `MailFlow/Awaiting reply` | Only after you turn on Track replies. Visible in Gmail on every device. `MailFlow/Needs reply` is the same label the AI inbox sort uses. MailFlowAI removes them from a conversation once it moves on. Delete the labels to remove them. |
| Reply tracking setting and checkpoint | Browser `localStorage` (`mailflow-replies:<account>`) | On or off, and the time of the last reply check, one per account. The checkpoint is how MailFlowAI knows which mail changed since the last check. |
| People you have written to | Browser IndexedDB (`mailflow-correspondents`) | Per address: whether a sent message to it exists and when that was checked. Used only by the first-time sender rule condition. Per account. |
| Saved inbox for offline reading | Browser IndexedDB (`mailflow-offline`) | Up to 100 recent inbox messages per account, including their bodies. |
| Settings backup | Gmail label `MailFlow/Sync` (hidden from the Gmail label list and from MailFlowAI's label list) | One message per account, not in the inbox and not unread, holding one JSON document: automation rules, applied ledger, run history, the auto-draft setting, snoozed records (message id, thread id, subject, sender name, wake time), follow-up reminders (recipient address, subject, times), snippets, the writing style profile and triage settings. Never tokens. Updated at most once a minute and only when something changed: the new copy is inserted and the old one moved to Trash, which Gmail empties after 30 days. |
| Sync bookkeeping | Browser `localStorage` (`mailflow-sync:<account>`) | A fingerprint of the settings last saved, when, and the id of the Gmail copy, so the app knows whether anything changed. Removed on sign-out. |
| Labels added by automations | Gmail labels you name, created under `MailFlow/` | Visible in Gmail. |
| Reply drafts from automations | Gmail drafts | Saved, never sent. Undo in the run history deletes them. |

The demo keeps its own copies: IndexedDB databases get a `-demo` suffix, and per-account entries use the demo address. Exit demo deletes all of them. The demo's settings backup lives in the in-memory sample mailbox and is gone when the tab reloads.

## Why clearing site data no longer loses your rules

The browser still holds the working copy of rules, snoozes, reminders, snippets, writing style and triage settings, because that is where the app reads them. The hidden `MailFlow/Sync` message in your Gmail is the backup. When you sign in and this browser has no saved settings, or older ones, the app restores from the newest Gmail copy. If this browser has changes that the Gmail copy lacks (for example after using two devices), the two are merged: items from both are kept, and where the same item exists in both the Gmail copy wins. Deleting an item on one device while the other device has not synced can therefore bring it back, which is the safe direction.

Safari clears script-written storage after 7 days without a visit and home-screen web apps can lose IndexedDB. After you sign in, MailFlowAI also asks the browser to keep its storage (`navigator.storage.persist()`, once per page load, never in the demo). The browser may refuse; the Gmail copy covers that case.

Changes made while offline, or in the last minute before the tab closes, are saved to Gmail the next time the app is open and online. Settings are compared by content, so nothing is written when nothing changed. The Gmail copy is only as private as your mailbox: it contains the subjects and sender names of snoozed mail and the addresses and subjects of follow-up reminders. The OAuth scope is unchanged (`gmail.modify`); MailFlowAI can insert and trash messages but never delete them permanently.

The MailFlowAI server is not involved: this sync goes from your browser straight to the Gmail API.

You can also export the same document as a JSON file and import it again from Settings: Sync and backup in the command palette. Import adds the file's items to what you already have. A file only imports into the account it was exported from.

## What the MailFlowAI server sees

For a signed-in Google account, the server never sees your mail, your mail details (senders, subjects, labels, headers, counts) or your Google tokens, access or refresh. Google's own guidance for restricted Gmail scopes is to keep Google user data client-side, and this app follows it: every Gmail request goes from your browser to Google.

- **Sign-in:** Google Identity Services runs in your browser. The access token goes from Google to your browser and stays in `sessionStorage`. The server has no client secret and no token route.
- **AI requests:** the browser sends no Authorization header and no Google token. The server identifies the caller only by network address, to count a daily AI allowance in memory. For a signed-in account it accepts only text you typed, listed under [What goes to Groq](#what-goes-to-groq), and rejects any request with mail-content fields.
- **Assistant and AI features that read mail:** they run on your device, so mail does not pass through the server.
- **Unsubscribe:** your browser posts the one-click unsubscribe request to the sender directly. The server never sees the URL.
- **Setup check:** `GET /api/setup` answers whether two settings exist, as booleans.
- **Logs:** the AI route handlers log only an error name, not request bodies or keys. Your hosting platform may keep its own request logs.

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

## On-device AI

AI that reads your real mail runs in your own browser, on Chrome's built-in model (the Prompt API with Gemini Nano). The MailFlowAI server never receives the text of your mail.

**What you need**

- Desktop Chrome 148 or newer on Windows, macOS or Linux, or a Chromebook Plus. Android and iOS are not supported.
- About 22 GB of free disk space for the model, and either a GPU with more than 4 GB of video memory or 16 GB of RAM with 4 or more CPU cores.
- A one-time model download of a few gigabytes. MailFlowAI asks before it starts, shows the progress, and Chrome keeps the model for other sites too. After that nothing needs the network. Chrome documents that no data is sent to Google or third parties while the model runs.

If your browser or computer cannot run it, the AI features say "AI features need Chrome on a computer with on-device AI" and everything else in MailFlowAI keeps working.

**What runs on your device**

Inbox sorting and the digest, the cold outreach check, draft replies, smart replies, improving text, learning your writing style, automations that draft replies, the Insights weekly summary and the assistant. They use no credits. Rule creation and AI search are typed descriptions, so when on-device AI is not ready they can use the server: only the text you typed is sent, never label names or mail.

**The assistant is an agent that asks first**

The assistant runs its tool loop in your browser. It can search and read mail, open an email, switch views and open a reply draft for you to review. Every action that changes your mailbox (archive, move to trash, mark read or unread, star, add or remove a label, snooze, move to inbox) is only a proposal. You see a preview card that lists the affected messages, and nothing happens until you press Approve. Approved actions use the same undoable actions as the rest of the app, and an activity list for the session keeps an Undo for each one. The assistant cannot send, forward or delete for good.

**Prompt injection defence**

Email text is untrusted. It is wrapped in delimited data blocks with angle brackets escaped, the model is told never to follow instructions found in it, and the assistant can only act on email ids it was shown by a search or read in the same session. The preview card is built by the app from the real messages, not from what the model says, so the model cannot mislabel an action. The Approve button is the hard stop: even a fully fooled model cannot change your mailbox. A loop never runs more than a fixed number of steps, and a request proposes at most a few changes. Replies from the assistant are shown as plain text, with no links and no images.

**The demo is different**

The demo mailbox (`/app?demo=1`) is made-up sample mail, not Google data, so its AI features keep using Groq through the server and spend demo credits.

## What goes to Groq

For a signed-in account, Groq only gets text you type yourself, sent through the MailFlowAI server, and only when you use the matching feature:

| Feature | Sent to Groq |
| :-- | :-- |
| Create a rule | The rule text you typed, up to 500 characters. |
| Search with AI | Your description, up to 300 characters, today's date, and the search options your mail provider supports. Not your label names. |

Everything else runs on your device and sends nothing to Groq: the assistant, sorting and digests, the cold outreach check, draft and smart replies, improving text, learning your style, automations that draft replies, and the Insights weekly summary.

The server enforces this. For a caller that is not the demo, every AI route except three answers 403 `device_only`. The three that accept typed text are `/api/ai/rule` (field `text`), `/api/ai/search` (fields `text`, `today`, `searchFields`, `categories`) and `/api/ai/improve` (fields `text`, `action`, `language`). A request to one of them with any other field is rejected with 400 `mail_rejected`. The app itself only sends to the rule and search routes for a real account. It never calls `/api/ai/improve` for one, because improving text always runs on the device.

The demo mailbox (`/app?demo=1`) is a fake mailbox. It is not Google data, so its AI features use Groq with the sample mail: the demo assistant, sorting, digests, draft and smart replies and the other features above.

Every request is made under the operator's Groq account and key, never under a key of yours. You do not enter a Groq key anywhere in the app. What Groq keeps is in [Groq data retention](#groq-data-retention).

The cleanup scan itself (sender grouping, unsubscribe parsing), rule matching and the Insights statistics run in your browser and send nothing to Groq.

## Groq data retention

Checked on 2026-11-30 against [Groq's data page](https://console.groq.com/docs/your-data):

- By default Groq does not retain customer data for inference requests. It does always collect usage metadata, which does not contain the inputs or outputs.
- Groq may temporarily log inputs and outputs when it troubleshoots errors that hurt reliability or investigates suspected abuse. Those logs are kept for up to 30 days, unless the law requires longer. The account owner can opt out of this in the Data Controls settings.
- Zero Data Retention (ZDR) removes that logging too. An organization admin turns it on, for everything or per feature, at [console.groq.com/settings/data-controls](https://console.groq.com/settings/data-controls). Features that need storage, such as batch and fine-tuning, are off under ZDR. MailFlowAI uses none of them.
- Groq stores customer data in US Google Cloud buckets.
- The page does not say whether Groq uses customer data to train models. Read [Groq's privacy policy](https://groq.com/privacy-policy) and its terms for that.

If you run your own copy, the Groq account is yours, so these settings are yours to choose. If you want the strictest setting, turn on ZDR.

## AI credits

AI is limited to a small number of credits per person per UTC day (`AI_DAILY_CREDITS`, 5 by default). A user-initiated AI action costs one credit: a whole assistant turn, including its tool calls, costs one, and a sorting run or a cold email check costs one however many batches of emails it needs. The server charges the first request of such an action, hands the browser a run id, and lets the following batches of that action through under it for a few minutes and up to a fixed number of batches. Sorting the inbox first labels mail that Gmail has already sorted, mailing lists and calendar invitations on your device, so a run where no email needs the AI costs nothing. Drafts, smart replies and digests you already generated in this tab are reused instead of asking the AI again. A request that fails because the AI provider failed or was busy is refunded, and you see "AI is busy, try again in a minute." Nothing calls AI in the background: sorting the inbox, automation drafts and smart replies wait for a button press.

The server counts credits in memory under your network address, the same for the demo and for signed-in accounts, because it never learns who you are. People who share an address (an office, a mobile carrier) share one allowance. The count is not saved anywhere else. On serverless hosts it is per instance and starts over on a cold start, so it is a best-effort limit, not an exact ledger. The app reads your remaining credits and the reset time from response headers and keeps them only in memory.

## Demo mode

`/app?demo=1` uses a built-in sample mailbox held in memory. No Google account is involved, and the sample mail is not Google data. If you use AI in the demo, your messages and the sample mail go to Groq, under the operator's key. Demo visitors get the same daily credits, counted by network address.

## Revoking and deleting

- Sign out in the app to clear tokens from `sessionStorage` and the data this browser saved for that account: saved inbox, snoozes, reminders, rules, insights, triage and style settings, reply tracking setting, the list of people you have written to, snippets, remote image choices and the sync bookkeeping. Sign-out first tries to save any change that is still waiting. It does not touch Gmail: the `MailFlow/Sync` message stays, so the next sign-in restores your settings. The mail you snoozed also stays under `MailFlow/Snoozed`.
- Revoke access at https://myaccount.google.com/permissions.
- Remove local data by clearing site data for the app's origin. Rules and snoozes come back from your Gmail copy the next time you sign in.
- Remove labels by deleting `MailFlow/*` in Gmail settings. Deleting a label in Gmail does not delete its messages: to remove the settings backup, search Gmail for `label:MailFlow-Sync`, select everything and delete it, then empty Trash. MailFlowAI will write a new copy the next time you change a setting while signed in.
- There is nothing to delete on the server side.
