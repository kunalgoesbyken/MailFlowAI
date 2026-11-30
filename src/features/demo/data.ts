import { DAY_MS, HOUR_MS, MINUTE_MS } from '@/lib/time';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { DEMO_ACCOUNT } from './is-demo';
import { CATEGORY_LABEL } from './label-ids';

export const DEMO_USER_NAME = 'Jordan Avery';

export type DemoSeed = {
  id: string;
  thread?: string;
  ago: number;
  from: string;
  to?: string;
  cc?: string;
  subject: string;
  body: string;
  labels: string[];
  headers?: Record<string, string>;
  html?: boolean;
};

export type DemoLabelSeed = { id: string; name: string };

export type DemoReminderSeed = {
  threadId: string;
  to: string;
  subject: string;
  sentAgo: number;
  remindAgo: number;
};

export const DEMO_LABELS: DemoLabelSeed[] = [
  { id: 'Label_demo_hiking', name: 'Hiking' },
  { id: 'Label_demo_receipts', name: 'Receipts' },
  { id: 'Label_demo_travel', name: 'Travel' },
];

const [HIKING, RECEIPTS, TRAVEL] = DEMO_LABELS.map(({ id }) => id);

const ME = `${DEMO_USER_NAME} <${DEMO_ACCOUNT}>`;

const { inbox: INBOX, sent: SENT, unread: UNREAD, starred: STARRED, important: IMPORTANT, draft: DRAFT, trash: TRASH, spam: SPAM } = SYSTEM_LABEL;
const { personal: PERSONAL, promotions: PROMOTIONS, updates: UPDATES, social: SOCIAL, forums: FORUMS } = CATEGORY_LABEL;

const oneClick = (domain: string, token: string): Record<string, string> => ({
  'List-Unsubscribe': `<https://${domain}/unsubscribe/${token}>, <mailto:unsubscribe@${domain}?subject=unsubscribe>`,
  'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
});

const mailtoOnly = (address: string): Record<string, string> => ({
  'List-Unsubscribe': `<mailto:${address}?subject=unsubscribe>`,
});

const HANNAH = 'Hannah Mercer <hannah@kestrelfinch.example>';
const MINA = 'Mina Kowalski <mina@fernhollow.example>';
const THEO = 'Theo Brandt <theo@fernhollow.example>';
const OSKAR = 'Oskar Lindqvist <oskar@paperkite.example>';
const INES = 'Ines Duarte <ines@lumenwild.example>';
const LEO = 'Leo Park <leo.park@postbox.example>';

export const DEMO_SEEDS: DemoSeed[] = [
  {
    id: 'demo-hannah-1',
    ago: 4 * DAY_MS + 3 * HOUR_MS,
    from: HANNAH,
    subject: 'Quote for a new ordering site?',
    body: `Hi Jordan,

Ines from Lumenwild passed on your name. We run Kestrel & Finch, a small bakery with two shops, and our online ordering page is held together with tape. Customers can't pick a pickup time, and we get a lot of phone calls because of it.

Could you give us a rough quote for rebuilding it? Nothing fancy: menu, pickup slots, card payments, and a simple page for us to mark orders as ready.

Thanks,
Hannah`,
    labels: [INBOX, PERSONAL],
  },
  {
    id: 'demo-sent-hannah',
    thread: 'demo-hannah-1',
    ago: 3 * DAY_MS + 22 * HOUR_MS,
    from: ME,
    to: HANNAH,
    subject: 'Re: Quote for a new ordering site?',
    body: `Hey Hannah,

Thanks for reaching out - and say thanks to Ines for me. Happy to put a quote together.

A few quick questions first:
- Roughly how many orders a day across both shops?
- Do you already take card payments somewhere, or is this new?
- Should pickup slots be per shop, or shared?
- Any date you need it live by?

Once I know that I can send a proper number within a day.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-hannah-2',
    thread: 'demo-hannah-1',
    ago: 20 * HOUR_MS,
    from: HANNAH,
    subject: 'Re: Quote for a new ordering site?',
    body: `Hi Jordan,

Answers below:
- About 60 orders a day on weekdays, closer to 140 on Saturdays.
- We use a card reader in the shops, but nothing online yet.
- Per shop, please. The Harbour Street shop closes at 3pm on Sundays.
- We'd love it live before the holiday rush, so early December if that's realistic.

What would something like this cost, and how long would it take? If it helps, we can do a call this week.

Hannah`,
    labels: [INBOX, UNREAD, IMPORTANT, PERSONAL],
  },
  {
    id: 'demo-mina-review',
    ago: 5 * HOUR_MS,
    from: MINA,
    subject: 'Can you review PR #214 before Thursday?',
    body: `Hey Jordan,

I opened PR #214 with the new checkout retry logic. It touches the payment webhook handler, so I'd really like a second pair of eyes before we ship it on Thursday.

The tricky part is the idempotency key: I store it before the call and clear it on success. Does that look safe to you if the worker crashes between the two?

No rush today, but Wednesday evening at the latest would be great.

Mina`,
    labels: [INBOX, UNREAD, STARRED, PERSONAL],
  },
  {
    id: 'demo-recruiter',
    ago: DAY_MS + 3 * HOUR_MS,
    from: 'Daniel Ortiz <daniel.ortiz@quillwork.example>',
    subject: 'Senior frontend contract at Quillwork Robotics',
    body: `Hi Jordan,

I lead hiring at Quillwork Robotics. We build the dashboards warehouse teams use to run our picking robots, and we need a senior frontend contractor for about four months, fully remote.

The stack is React and TypeScript with a lot of live data over websockets. Your write-up on rendering large tables caught our eye.

Would you be open to a 20 minute chat next week? If the timing is wrong, no worries at all.

Best,
Daniel Ortiz
Talent, Quillwork Robotics`,
    labels: [INBOX, UNREAD, PERSONAL],
  },
  {
    id: 'demo-ruth',
    ago: 2 * DAY_MS + 4 * HOUR_MS,
    from: 'Ruth Abernathy <ruth@abernathybooks.example>',
    subject: 'Two receipts missing for October',
    body: `Hello Jordan,

I'm closing your October books and two expenses have no receipt attached:

1. Cloudnest Hosting, 24.00, on October 3
2. Train ticket, 41.50, on October 19

Could you forward them when you get a chance? I'd like to file by the end of next week.

Kind regards,
Ruth Abernathy
Abernathy Bookkeeping`,
    labels: [INBOX, STARRED, PERSONAL],
  },
  {
    id: 'demo-leo-hike',
    ago: 9 * HOUR_MS,
    from: LEO,
    subject: 'Saturday hike?',
    body: `yo! weather looks good for Saturday. thinking the ridge loop, leave around 8, back by 2. Sam and Priya are in. you coming? I can drive.`,
    labels: [INBOX, UNREAD, PERSONAL],
  },
  {
    id: 'demo-cold-1',
    ago: 7 * HOUR_MS,
    from: 'Brad Kessler <brad@leadspring.example>',
    subject: 'Re: quick question about your website',
    body: `Hi Jordan,

Just following up on my last email. I came across your portfolio and noticed your site isn't capturing leads from visitors.

We help freelancers grow your business with qualified leads and appointment setting. Most clients see 3x more calls in the first month.

Do you have 15 minutes this week for a quick call? Here's my calendar to book a call.

Brad Kessler
Leadspring Partners`,
    labels: [INBOX, UNREAD],
  },
  {
    id: 'demo-cold-2',
    ago: 3 * DAY_MS + 6 * HOUR_MS,
    from: 'Elena Varga <elena@brightrank.example>',
    subject: 'Partnership opportunity: guest post + backlinks',
    body: `Hello,

I'm reaching out from Brightrank Media. We'd love to offer you a partnership opportunity: we write a guest post for your blog and include backlinks to trusted partners.

We also offer a free audit of your SEO services setup. Are you the right person to talk to about this?

Best regards,
Elena`,
    labels: [INBOX, UNREAD],
  },
  {
    id: 'demo-theo-1',
    ago: 2 * DAY_MS + 2 * HOUR_MS,
    from: THEO,
    subject: 'Deploy freeze next week?',
    body: `Hey,

Ops wants a deploy freeze from Monday to Wednesday next week while they move the database. Does that clash with anything on your side? I know the invoice export was meant to go out Tuesday.

Theo`,
    labels: [INBOX, PERSONAL],
  },
  {
    id: 'demo-sent-theo',
    thread: 'demo-theo-1',
    ago: 2 * DAY_MS + HOUR_MS,
    from: ME,
    to: THEO,
    subject: 'Re: Deploy freeze next week?',
    body: `Hey Theo,

Good catch. The invoice export can ship this Friday instead - it's done, just waiting on review. So the freeze works for me.

One thing: can we keep the feature flag service out of the freeze? Flipping flags isn't a deploy.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-theo-2',
    thread: 'demo-theo-1',
    ago: DAY_MS + 20 * HOUR_MS,
    from: THEO,
    subject: 'Re: Deploy freeze next week?',
    body: `Perfect, Friday works. Ops are fine with flags staying live.

Can you post the export release notes in the team channel before you ship? Support wants a heads-up.

Theo`,
    labels: [INBOX, UNREAD, PERSONAL],
  },
  {
    id: 'demo-meetup',
    ago: 3 * DAY_MS + 5 * HOUR_MS,
    from: 'Carla Mendes <carla@frontendfolks.example>',
    subject: 'Talk slot at Frontend Folks in December?',
    body: `Hi Jordan,

We're planning the December Frontend Folks meetup and have one 20 minute slot left. Someone suggested you could talk about the table rendering work you wrote about.

The date is Thursday the 11th, 7pm, at the usual co-working space. Would you be up for it? I need to confirm speakers by Friday.

Carla`,
    labels: [INBOX, UNREAD, PERSONAL],
  },
  {
    id: 'demo-ana',
    ago: 4 * DAY_MS + 6 * HOUR_MS,
    from: 'Ana Avery <ana.avery@postbox.example>',
    subject: 'photos from Sunday',
    body: `Hi!! Finally uploaded the photos from Mum's birthday. The one of you and the cake is my favourite. Shared album is in your inbox from the photo app. Call this week?

Ana x`,
    labels: [INBOX, PERSONAL, HIKING],
  },
  {
    id: 'demo-fieldnotes-1',
    ago: DAY_MS + 2 * HOUR_MS,
    from: 'Frontend Field Notes <issue@fieldnotes.example>',
    subject: 'Field Notes #112: the cost of re-renders',
    body: `This week in Frontend Field Notes:

- Why your memoized list still re-renders, with three fixes
- A tour of view transitions in real apps
- Five small CSS features you can use today

Read the full issue on our site. You are receiving this because you subscribed to Frontend Field Notes.`,
    labels: [INBOX, UPDATES],
    headers: oneClick('fieldnotes.example', 'fn-7c1e'),
  },
  {
    id: 'demo-fieldnotes-2',
    ago: 8 * DAY_MS + 2 * HOUR_MS,
    from: 'Frontend Field Notes <issue@fieldnotes.example>',
    subject: 'Field Notes #111: forms without the pain',
    body: `This week in Frontend Field Notes:

- Form validation that does not fight the browser
- Testing focus order with one small helper
- Reader question: is a monorepo worth it for two apps?

You are receiving this because you subscribed to Frontend Field Notes.`,
    labels: [INBOX, UPDATES],
    headers: oneClick('fieldnotes.example', 'fn-7c1e'),
  },
  {
    id: 'demo-fieldnotes-3',
    ago: 13 * DAY_MS + 2 * HOUR_MS,
    from: 'Frontend Field Notes <issue@fieldnotes.example>',
    subject: 'Field Notes #110: shipping smaller bundles',
    body: `This week in Frontend Field Notes:

- Measuring what actually ships to the browser
- Lazy loading routes without layout shift
- Job board: six remote frontend roles

You are receiving this because you subscribed to Frontend Field Notes.`,
    labels: [INBOX, UPDATES],
    headers: oneClick('fieldnotes.example', 'fn-7c1e'),
  },
  {
    id: 'demo-margins-1',
    ago: 2 * DAY_MS + 8 * HOUR_MS,
    from: 'Tiny Margins <hello@tinymargins.example>',
    subject: 'Pricing your first retainer',
    body: `Hey there,

This week's Tiny Margins is about retainers: how to price them, what to include, and the one clause that saves you from scope creep.

Plus: a reader's story of going from hourly billing to fixed projects.

Unsubscribe any time from the link in the footer.`,
    labels: [INBOX, PROMOTIONS],
    headers: oneClick('tinymargins.example', 'tm-42aa'),
  },
  {
    id: 'demo-margins-2',
    ago: 9 * DAY_MS + 4 * HOUR_MS,
    from: 'Tiny Margins <hello@tinymargins.example>',
    subject: 'The late invoice playbook',
    body: `Hey there,

Clients paying late? This issue covers polite reminders that work, when to charge a late fee, and how to stop it happening next time.

Unsubscribe any time from the link in the footer.`,
    labels: [INBOX, UNREAD, PROMOTIONS],
    headers: oneClick('tinymargins.example', 'tm-42aa'),
  },
  {
    id: 'demo-notedeck',
    ago: 6 * DAY_MS + HOUR_MS,
    from: 'Notedeck <updates@notedeck.example>',
    subject: "What's new in Notedeck: offline mode",
    body: `Offline mode is here. Your notes now sync when you reconnect, and conflicts show side by side so nothing gets lost.

Also new: keyboard shortcuts for every menu item, and faster search on large notebooks.`,
    labels: [INBOX, UPDATES],
    headers: oneClick('notedeck.example', 'nd-19f0'),
  },
  {
    id: 'demo-ines-1',
    ago: 5 * DAY_MS + 3 * HOUR_MS,
    from: INES,
    subject: 'Thank you + a short testimonial',
    body: `Hi Jordan,

The new booking flow has been live for a month and no-shows are down by a third. Our front desk is very happy.

As promised, here's a short testimonial you can use: "Jordan rebuilt our booking system in five weeks and it just works. Clear updates the whole way through."

Thanks again,
Ines
Lumenwild Studio`,
    labels: [INBOX, PERSONAL],
  },
  {
    id: 'demo-sent-ines',
    thread: 'demo-ines-1',
    ago: 5 * DAY_MS + HOUR_MS,
    from: ME,
    to: INES,
    subject: 'Re: Thank you + a short testimonial',
    body: `Hey Ines,

This made my week - thank you. A third fewer no-shows is a great result.

I'll add the quote to my site this weekend. If anything odd shows up in the booking flow, just reply here and I'll take a look.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-oakline-1',
    ago: 10 * HOUR_MS,
    from: 'Oakline Outfitters <deals@oakline.example>',
    subject: '48 hours only: 30% off rain shells',
    body: `Our winter sale starts now. Take 30% off rain shells, fleeces and trail boots for the next 48 hours. Free returns on every order.

Shop the sale before it ends Sunday at midnight.`,
    labels: [INBOX, UNREAD, PROMOTIONS],
    headers: oneClick('oakline.example', 'oo-55d2'),
  },
  {
    id: 'demo-oakline-2',
    ago: 4 * DAY_MS + 2 * HOUR_MS,
    from: 'Oakline Outfitters <deals@oakline.example>',
    subject: 'New in: the Ridgeline daypack',
    body: `Meet the Ridgeline daypack: 22 litres, a laptop sleeve, and a rain cover tucked in the base. Members get early access this week.`,
    labels: [INBOX, PROMOTIONS],
    headers: oneClick('oakline.example', 'oo-55d2'),
  },
  {
    id: 'demo-oakline-3',
    ago: 11 * DAY_MS + 5 * HOUR_MS,
    from: 'Oakline Outfitters <deals@oakline.example>',
    subject: 'Your member points are about to expire',
    body: `You have 320 member points that expire at the end of the month. Use them on anything in store or online.`,
    labels: [INBOX, PROMOTIONS],
    headers: oneClick('oakline.example', 'oo-55d2'),
  },
  {
    id: 'demo-mosaic-1',
    ago: 2 * DAY_MS + 5 * HOUR_MS,
    from: 'Mosaic Coffee Roasters <hello@mosaicroasters.example>',
    subject: 'This month: a washed Ethiopian you will love',
    body: `Our coffee of the month is a washed Ethiopian with notes of jasmine and stone fruit. Subscribers get 15% off their next bag.`,
    labels: [INBOX, PROMOTIONS],
    headers: mailtoOnly('leave@mosaicroasters.example'),
  },
  {
    id: 'demo-mosaic-2',
    ago: 7 * DAY_MS + 3 * HOUR_MS,
    from: 'Mosaic Coffee Roasters <hello@mosaicroasters.example>',
    subject: 'Brew guide: better pour-over in 4 steps',
    body: `Four small changes that make a big difference to your pour-over: grind size, water temperature, bloom time and a steady pour.`,
    labels: [INBOX, UNREAD, PROMOTIONS],
    headers: mailtoOnly('leave@mosaicroasters.example'),
  },
  {
    id: 'demo-cloudnest-1',
    ago: 3 * DAY_MS + 9 * HOUR_MS,
    from: 'Cloudnest Billing <billing@cloudnest.example>',
    subject: 'Your Cloudnest receipt for November',
    body: `Thanks for your payment.

Plan: Starter VPS x2
Amount: 24.00
Paid with card ending 4417

You can download a PDF of this receipt from your billing page.`,
    labels: [INBOX, UPDATES],
  },
  {
    id: 'demo-cloudnest-2',
    ago: 13 * DAY_MS + 5 * HOUR_MS,
    from: 'Cloudnest Billing <billing@cloudnest.example>',
    subject: 'Upcoming renewal for jordanavery.dev',
    body: `Your domain jordanavery.dev renews in 14 days for 12.00. No action is needed if your card on file is up to date.`,
    labels: [INBOX, UPDATES],
  },
  {
    id: 'demo-ridely',
    ago: 6 * DAY_MS + 3 * HOUR_MS,
    from: 'Ridely <receipts@ridely.example>',
    subject: 'Your Tuesday evening ride',
    body: `Thanks for riding with Ridely.

Trip: Harbour Street to Central Station
Total: 14.80

Rate your driver in the app.`,
    labels: [INBOX, UPDATES, RECEIPTS, TRAVEL],
  },
  {
    id: 'demo-shipyard-1',
    ago: 4 * HOUR_MS,
    from: 'Shipyard CI <notifications@shipyard.example>',
    subject: '[fernhollow/checkout] Build #1882 failed on main',
    body: `Build #1882 failed on main.

Step: integration tests
Failing test: webhook retries keep the idempotency key
Triggered by: Mina Kowalski

View the build log for details.`,
    labels: [INBOX, UNREAD, UPDATES],
    headers: oneClick('shipyard.example', 'sy-3b7f'),
  },
  {
    id: 'demo-shipyard-2',
    ago: DAY_MS + 6 * HOUR_MS,
    from: 'Shipyard CI <notifications@shipyard.example>',
    subject: '[fernhollow/checkout] Build #1876 passed',
    body: `Build #1876 passed on main in 6m 12s. All 412 tests passed.`,
    labels: [INBOX, UPDATES],
    headers: oneClick('shipyard.example', 'sy-3b7f'),
  },
  {
    id: 'demo-shipyard-3',
    ago: 2 * DAY_MS + 7 * HOUR_MS,
    from: 'Shipyard CI <notifications@shipyard.example>',
    subject: '[fernhollow/checkout] Build #1871 failed on invoice-export',
    body: `Build #1871 failed on invoice-export.

Step: lint
Triggered by: Jordan Avery`,
    labels: [INBOX, UPDATES],
    headers: oneClick('shipyard.example', 'sy-3b7f'),
  },
  {
    id: 'demo-codeforge-1',
    ago: 5 * HOUR_MS + 10 * MINUTE_MS,
    from: 'Codeforge <notifications@codeforge.example>',
    subject: '[fernhollow/checkout] Mina requested your review on #214',
    body: `Mina Kowalski requested your review on pull request #214: Retry failed checkout webhooks.

12 files changed, 340 additions, 96 deletions.`,
    labels: [INBOX, UNREAD, UPDATES],
    headers: oneClick('codeforge.example', 'cf-0d4c'),
  },
  {
    id: 'demo-codeforge-2',
    ago: DAY_MS + 2 * HOUR_MS,
    from: 'Codeforge <notifications@codeforge.example>',
    subject: '[fernhollow/checkout] Theo commented on #209',
    body: `Theo Brandt commented on pull request #209: Invoice CSV export.

"Looks good. Can we add the currency column before we ship?"`,
    labels: [INBOX, UPDATES],
    headers: oneClick('codeforge.example', 'cf-0d4c'),
  },
  {
    id: 'demo-slotwise',
    ago: 14 * HOUR_MS,
    from: 'Slotwise <reminders@slotwise.example>',
    subject: 'Reminder: Intro call with Priya Natarajan tomorrow at 10:00',
    body: `This is a reminder of your meeting tomorrow at 10:00.

Event: Intro call
With: Priya Natarajan
Where: video call link in the calendar invite`,
    labels: [INBOX, UPDATES],
  },
  {
    id: 'demo-vaultline',
    ago: 2 * DAY_MS + 6 * HOUR_MS,
    from: 'Vaultline Security <no-reply@vaultline.example>',
    subject: 'New sign-in to your Vaultline account',
    body: `We noticed a new sign-in to your account from Firefox on Linux. If this was you, there is nothing to do. If not, change your master password from the app.`,
    labels: [INBOX, UPDATES],
  },
  {
    id: 'demo-linkhub-1',
    ago: 3 * DAY_MS + 2 * HOUR_MS,
    from: 'Linkhub <notifications@linkhub.example>',
    subject: 'You appeared in 9 searches this week',
    body: `You appeared in 9 searches this week. People from Quillwork Robotics and 3 other companies viewed your profile.`,
    labels: [INBOX, SOCIAL],
    headers: oneClick('linkhub.example', 'lh-88e1'),
  },
  {
    id: 'demo-linkhub-2',
    ago: 10 * DAY_MS + 3 * HOUR_MS,
    from: 'Linkhub <notifications@linkhub.example>',
    subject: 'Carla Mendes and 4 others shared new posts',
    body: `Catch up on posts from your network, including Carla Mendes on organising local tech meetups.`,
    labels: [INBOX, SOCIAL],
    headers: oneClick('linkhub.example', 'lh-88e1'),
  },
  {
    id: 'demo-forum',
    ago: 5 * DAY_MS + 8 * HOUR_MS,
    from: 'Self-Hosters Forum <digest@selfhosters.example>',
    subject: 'Weekly digest: 14 new topics',
    body: `Top topics this week: backing up a home server on a budget, reverse proxies explained, and which mini PC for a first homelab.`,
    labels: [INBOX, FORUMS],
    headers: oneClick('selfhosters.example', 'sh-21b9'),
  },
  {
    id: 'demo-bank',
    ago: 8 * DAY_MS + 5 * HOUR_MS,
    from: 'Bramblewood Credit Union <statements@bramblewood.example>',
    subject: 'Your October statement is ready',
    body: `Your October statement for the account ending 0921 is ready to view in online banking.`,
    labels: [INBOX, UPDATES, RECEIPTS],
  },
  {
    id: 'demo-building',
    ago: DAY_MS + 2 * HOUR_MS,
    from: 'Maple Court Residences <office@maplecourt.example>',
    subject: 'Water shut-off on Thursday, 9am to 1pm',
    body: `Dear residents,

Water will be shut off on Thursday from 9am to 1pm while we replace a valve in the basement. Please plan accordingly.

Maple Court building office`,
    labels: [INBOX, UNREAD, UPDATES],
  },
  {
    id: 'demo-mina-staging',
    ago: 8 * DAY_MS + 6 * HOUR_MS,
    from: MINA,
    subject: 'Staging is flaky again',
    body: `Staging timed out three times this morning. Did the worker change last week touch the queue settings? I can't find anything in the logs.

Mina`,
    labels: [INBOX, PERSONAL],
  },
  {
    id: 'demo-sent-mina',
    thread: 'demo-mina-staging',
    ago: 8 * DAY_MS + 3 * HOUR_MS,
    from: ME,
    to: MINA,
    subject: 'Re: Staging is flaky again',
    body: `Hey Mina,

Yep, that was me - sorry. I bumped the worker concurrency and staging only has one small database. I've rolled it back and it looks stable now.

I'll add a separate setting for staging so this doesn't happen again.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-phishing-sample',
    ago: 15 * DAY_MS,
    from: '"billing@cloudnest.example" <alerts@billing-cloudnest.example>',
    subject: 'Phishing sample: <img src=x onerror="window.__mfXss=1"> confirm your Cloudnest card',
    body: `<p>Phishing sample. MailFlow strips the scripts, frames, forms and trackers hidden in this message.</p>
<script>window.parent.__mfXss = 'script';</script>
<img src="x" onerror="window.parent.__mfXss = 'onerror'" alt="Broken image">
<iframe src="https://frame.billing-cloudnest.example/login" title="Hidden frame"></iframe>
<img src="https://cdn.billing-cloudnest.example/banner.png" alt="Cloudnest banner" width="300" height="80">
<img src="https://cdn.billing-cloudnest.example/open.gif?u=jordan" width="1" height="1" alt="">
<p><a href="javascript:window.parent.__mfXss = 'link'">Confirm your card</a></p>
<p><a href="https://billing-cloudnest.example/login">Sign in to Cloudnest</a></p>
<form action="https://billing-cloudnest.example/collect"><input name="card"><button>Submit</button></form>
<svg onload="window.parent.__mfXss = 'svg'"><circle r="4"></circle></svg>
<p>Cloudnest will never ask for your card number by email.</p>`,
    labels: [INBOX, UNREAD],
    html: true,
  },
  {
    id: 'demo-sent-oskar-1',
    ago: 6 * DAY_MS + 4 * HOUR_MS,
    from: ME,
    to: OSKAR,
    subject: 'Invoice #4471 has the wrong VAT number',
    body: `Hey Oskar,

Thanks for the business cards - they look great. Small problem though: invoice #4471 has an old VAT number on it, so my bookkeeper can't use it.

Could you send a corrected copy? The right number is in my account details.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-sent-oskar-2',
    thread: 'demo-sent-oskar-1',
    ago: 3 * DAY_MS + 2 * HOUR_MS,
    from: ME,
    to: OSKAR,
    subject: 'Re: Invoice #4471 has the wrong VAT number',
    body: `Hey Oskar,

Just bumping this one. I need the corrected invoice before my bookkeeper files at the end of next week.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-sent-leo',
    ago: 10 * DAY_MS + 2 * HOUR_MS,
    from: ME,
    to: LEO,
    subject: 'dinner thursday?',
    body: `Hey Leo,

Free Thursday for dinner? That new noodle place near the station finally opened. 7:30 work for you?

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-sent-gareth',
    ago: 12 * DAY_MS + 3 * HOUR_MS,
    from: ME,
    to: 'Gareth Holm <gareth@holmjoinery.example>',
    subject: 'Handoff notes for the joinery site',
    body: `Hey Gareth,

The site is all yours now. Quick summary:
- Logins are in the shared vault, under Holm Joinery
- New projects go in the Projects page, photos are resized automatically
- Hosting renews every March, I've set a reminder for you

If anything breaks in the next month, it's on me - just email.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-sent-ruth',
    ago: 13 * DAY_MS + 4 * HOUR_MS,
    from: ME,
    to: 'Ruth Abernathy <ruth@abernathybooks.example>',
    subject: 'September receipts',
    body: `Hey Ruth,

All the September receipts are in the shared folder now, sorted by date. The two big ones are the new laptop and the conference ticket.

Let me know if anything is missing.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-sent-priya',
    ago: 7 * DAY_MS + 2 * HOUR_MS,
    from: ME,
    to: 'Priya Natarajan <priya@northlightdesign.example>',
    subject: 'Feedback on the mockups',
    body: `Hey Priya,

Went through the mockups - really nice work. Two small things:
- The checkout button gets lost on mobile, maybe make it sticky?
- Can we show delivery cost before the last step?

Everything else is good to build. Talk tomorrow.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-sent-building',
    ago: 9 * DAY_MS + 5 * HOUR_MS,
    from: ME,
    to: 'Maple Court Residences <office@maplecourt.example>',
    subject: 'Parcel for unit 4B',
    body: `Hey there,

A courier says they left a parcel for me at the office yesterday. Could you hold it until Friday? I'm away until then.

Cheers,
Jordan (unit 4B)`,
    labels: [SENT],
  },
  {
    id: 'demo-sent-cloudnest',
    ago: 11 * DAY_MS + 4 * HOUR_MS,
    from: ME,
    to: 'Cloudnest Support <support@cloudnest.example>',
    subject: 'Charged twice in October',
    body: `Hey,

Looks like I was charged twice for my Starter VPS on October 3. Could you refund one of them? Account email is this one.

Cheers,
Jordan`,
    labels: [SENT],
  },
  {
    id: 'demo-cc-release-notes',
    ago: 6 * HOUR_MS,
    from: MINA,
    to: THEO,
    cc: ME,
    subject: 'Release notes draft for review',
    body: `Theo, here is the first draft of the release notes. Jordan is on copy so he can sanity check the payment section.

Mina`,
    labels: [PERSONAL],
  },
  {
    id: 'demo-draft-gareth',
    ago: 6 * HOUR_MS,
    from: ME,
    to: 'Gareth Holm <gareth@holmjoinery.example>',
    subject: 'Joinery site: two follow-up questions',
    body: `Hi Gareth,

Two quick things before I close out the handoff:
- Which host are the order emails sent from?
- Is the old booking form still linked from the footer?

Thanks,
Jordan`,
    labels: [DRAFT],
  },
  {
    id: 'demo-draft-standup',
    ago: 2 * DAY_MS,
    from: ME,
    to: '',
    subject: 'Notes for Thursday standup',
    body: `- checkout retry PR waiting on review
- staging flakiness: check the seed script
- ask Theo about the deploy freeze`,
    labels: [DRAFT],
  },
  {
    id: 'demo-trash-oakline',
    ago: 7 * HOUR_MS,
    from: 'Oakline Outfitters <deals@oakline.example>',
    subject: 'Last chance: free shipping ends tonight',
    body: `Free shipping on every order ends at midnight. Shop the Ridgeline range before it is gone.`,
    labels: [TRASH, PROMOTIONS],
  },
  {
    id: 'demo-trash-notedeck',
    ago: 9 * HOUR_MS,
    from: 'Notedeck <updates@notedeck.example>',
    subject: 'Your Notedeck trial ends in 3 days',
    body: `Your trial ends soon. Pick a plan to keep your notes synced across devices.`,
    labels: [TRASH, UPDATES],
  },
  {
    id: 'demo-spam-prize',
    ago: 6 * HOUR_MS,
    from: 'Prize Desk <winner@lucky-draw-now.example>',
    subject: 'You have been selected: claim your reward',
    body: `Congratulations! Reply with your bank details to claim a reward you never entered for.`,
    labels: [SPAM],
  },
  {
    id: 'demo-spam-seo',
    ago: 8 * HOUR_MS,
    from: 'Rank Boost <offers@rank-boost-fast.example>',
    subject: 'Page one on Google in 7 days, guaranteed',
    body: `We can put your site on page one of Google in a week. Reply YES for a free audit.`,
    labels: [SPAM],
  },
];

export const DEMO_REMINDERS: DemoReminderSeed[] = [
  {
    threadId: 'demo-sent-oskar-1',
    to: 'oskar@paperkite.example',
    subject: 'Re: Invoice #4471 has the wrong VAT number',
    sentAgo: 3 * DAY_MS + 2 * HOUR_MS,
    remindAgo: 2 * HOUR_MS,
  },
];
