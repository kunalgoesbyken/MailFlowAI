import { afterAll, expect, it, vi } from 'vitest';
import { POST as chat } from '../app/api/chat/route';
import { POST as cold } from '../app/api/ai/cold/route';
import { POST as digest } from '../app/api/ai/digest/route';
import { POST as draft } from '../app/api/ai/draft/route';
import { POST as improve } from '../app/api/ai/improve/route';
import { POST as insights } from '../app/api/ai/insights/route';
import { POST as rule } from '../app/api/ai/rule/route';
import { POST as search } from '../app/api/ai/search/route';
import { POST as smartReplies } from '../app/api/ai/smart-replies/route';
import { POST as style } from '../app/api/ai/style/route';
import { POST as triage } from '../app/api/ai/triage/route';
import { toColdCandidate } from '@/features/cleanup/cold';
import { COLD_AI_LIMITS } from '@/features/cleanup/limits';
import { TRIAGE_LIMITS } from '@/features/triage/categories';
import { splitByStructure } from '@/features/triage/classify';
import { buildDigestInput, toTriageInput } from '@/features/triage/selectors';
import { VOICE_LIMITS } from '@/features/voice/limits';
import { toStyleSamples, toThreadPayload } from '@/features/voice/thread';
import { EVAL_NOW, EVAL_SINCE, EVAL_USER, inboxEmails, sentEmails, threadOf } from './demo-mailbox';
import { tapGroq } from './groq-tap';
import cases from './cases.json';

type Handler = (request: Request) => Promise<Response>;

type Feature = { name: string; path: string; handler: Handler; body: () => unknown };

const DEMO_HEADERS = { 'content-type': 'application/json', 'x-mailflow-demo': '1' };
const LIVE = Boolean(process.env.GROQ_API_KEY);
const MAX_LIVE_CALLS = 25;
const THREAD_SUBJECT = 'Quote for a new ordering site';
const STYLE_PROFILE = {
  language: 'English',
  formality: 'casual',
  length: 'short',
  greeting: 'Hi,',
  signOff: 'Thanks,',
  emoji: 'never',
  phrases: ['sounds good', 'let me know'],
  notes: 'Direct and brief.',
};

process.env.GROQ_API_KEY ??= 'offline-estimate';
process.env.AI_DAILY_CREDITS = '1000';

const toScanned = (email: ReturnType<typeof inboxEmails>[number]) =>
  toColdCandidate({
    id: email.id,
    threadId: email.threadId,
    labelIds: email.labels,
    senderEmail: email.from.email,
    senderKey: email.from.email,
    senderName: email.from.name ?? email.from.email,
    subject: email.subject,
    snippet: email.snippet,
    dateMs: email.date.getTime(),
    hasReplyHeaders: false,
    isAutomated: false,
    unsubscribe: null,
  });

const triageEmails = () =>
  splitByStructure(inboxEmails(), new Set())
    .needsAi.slice(0, TRIAGE_LIMITS.maxBatch)
    .map(toTriageInput);

const features: Feature[] = [
  { name: 'triage', path: '/api/ai/triage', handler: triage, body: () => ({ emails: triageEmails() }) },
  {
    name: 'digest',
    path: '/api/ai/digest',
    handler: digest,
    body: () => ({ emails: buildDigestInput(inboxEmails(), new Map(), EVAL_SINCE) }),
  },
  {
    name: 'cold check',
    path: '/api/ai/cold',
    handler: cold,
    body: () => ({ items: inboxEmails().slice(0, COLD_AI_LIMITS.batchSize).map(toScanned) }),
  },
  {
    name: 'draft reply',
    path: '/api/ai/draft',
    handler: draft,
    body: () => ({
      threadNewestFirst: toThreadPayload(threadOf(THREAD_SUBJECT), EVAL_USER.emailAddress, VOICE_LIMITS.threadMessages),
      intent: 'Say yes and promise a rough quote by Friday.',
      tone: 'voice',
      style: STYLE_PROFILE,
      senderName: EVAL_USER.name,
    }),
  },
  {
    name: 'smart replies',
    path: '/api/ai/smart-replies',
    handler: smartReplies,
    body: () => ({
      threadNewestFirst: toThreadPayload(threadOf(THREAD_SUBJECT), EVAL_USER.emailAddress, VOICE_LIMITS.smartReplyMessages, VOICE_LIMITS.smartReplyMessageChars),
      style: STYLE_PROFILE,
    }),
  },
  {
    name: 'improve',
    path: '/api/ai/improve',
    handler: improve,
    body: () => ({
      text: 'hi hannah, thanks for reaching out. i can do the ordering site, menu and pickup slots and card payments. ill send a rough number by friday, does that work',
      action: 'fix',
    }),
  },
  { name: 'style training', path: '/api/ai/style', handler: style, body: () => ({ samples: toStyleSamples(sentEmails()) }) },
  {
    name: 'rule creation',
    path: '/api/ai/rule',
    handler: rule,
    body: () => ({ text: 'Archive newsletters from fieldnotes.example and label them Reading' }),
  },
  {
    name: 'ai search',
    path: '/api/ai/search',
    handler: search,
    body: () => ({
      text: 'unread emails from Hannah about the quote last month',
      today: new Date(EVAL_NOW).toISOString().slice(0, 10),
      labels: ['Hiking', 'Receipts', 'Travel'],
    }),
  },
  {
    name: 'insights digest',
    path: '/api/ai/insights',
    handler: insights,
    body: () => ({
      locale: 'en-US',
      days: 7,
      received: 41,
      sent: 9,
      previousReceived: 35,
      previousSent: 12,
      inboxUnread: 18,
      unreadOlderThanMonth: 6,
      medianReplyMinutes: 190,
      replies: 7,
      busiestHour: 10,
      newsletterReadPercent: 22,
      senders: [
        { id: 's1', name: 'Frontend Field Notes', count: 6, readPercent: 17, newsletter: true },
        { id: 's2', name: 'Oakline Outfitters', count: 5, readPercent: 0, newsletter: true },
        { id: 's3', name: 'Shipyard CI', count: 4, readPercent: 50, newsletter: false },
        { id: 's4', name: 'Mina Kowalski', count: 4, readPercent: 100, newsletter: false },
      ],
    }),
  },
  {
    name: 'assistant chat',
    path: '/api/chat',
    handler: chat,
    body: () => ({
      messages: [{ id: 'm1', role: 'user', parts: [{ type: 'text', text: 'What needs a reply today?' }] }],
      context: cases.context,
    }),
  },
];

const tap = tapGroq(LIVE);

afterAll(() => {
  tap.restore();
  const rows = tap.usage.map(
    ({ feature, requests, inputTokens, outputTokens, maxOutputTokens }) =>
      `${feature.padEnd(16)}${String(requests).padStart(4)}${String(inputTokens).padStart(9)}${(LIVE ? String(outputTokens) : '-').padStart(9)}${String(maxOutputTokens ?? '-').padStart(10)}`
  );
  const header = `${'feature'.padEnd(16)}${'reqs'.padStart(4)}${'in'.padStart(9)}${'out'.padStart(9)}${'max_out'.padStart(10)}`;
  console.log(`\n${LIVE ? 'live usage from Groq' : 'offline estimate (request characters / 4)'}\n${[header, ...rows].join('\n')}`);
});

it('prints input and output tokens for every AI feature on demo mailbox data', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const selected = process.env.EVAL_ONLY?.split(',');
  const run = features.filter((feature) => !selected || selected.includes(feature.name));
  expect(run.length).toBeLessThanOrEqual(MAX_LIVE_CALLS);

  for (const feature of run) {
    await tap.measure(feature.name, async () => {
      const response = await feature.handler(
        new Request(`http://localhost${feature.path}`, { method: 'POST', headers: DEMO_HEADERS, body: JSON.stringify(feature.body()) })
      );
      await response.text();
    });
  }

  expect(tap.usage.every((entry) => entry.requests > 0)).toBe(true);
});
