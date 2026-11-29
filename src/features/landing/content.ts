import { DEMO_ENTRY_PATH, SIGN_IN_PATH } from '@/features/demo/is-demo';
import type { DemoId } from './demos';

export { SCALE, SCHEMES, SHOTS, VIEWPORTS, shotOf, shotSrc } from './shots';
export type { Device, Scheme, ShotId, ShotSpec } from './shots';

export const REPO_URL = 'https://github.com/kunalgoesbyken/MailFlowAI';
const repoFile = (path: string): string => `${REPO_URL}/blob/HEAD/${path}`;
export const DOCS_URL = `${REPO_URL}/tree/main/docs`;

export type Link = { label: string; href: string };

export const DISPLAY_FONT_URL = '/landing/fonts/fraunces-latin-wght.woff2';

export const tryDemo: Link = { label: 'Try the demo', href: DEMO_ENTRY_PATH };
export const openDemo: Link = { label: 'Open the demo', href: tryDemo.href };
export const signIn: Link = { label: 'Sign in with Gmail', href: SIGN_IN_PATH };
export const docs: Link = { label: 'Docs', href: DOCS_URL };

export const meta = {
  title: 'MailFlowAI: a free Gmail client with an AI email assistant',
  description: 'Free, open-source Gmail client with an AI email assistant. Bulk unsubscribe, inbox rules in plain words, snooze. Mail stays in Gmail. Try the demo, no sign-in.',
  image: { url: '/landing/og.jpg', width: 1200, height: 630, alt: 'The MailFlowAI inbox with the demo mailbox.' },
  skip: 'Skip to content',
};

export const nav = {
  brand: 'MailFlowAI',
  links: [
    { label: 'Features', href: '#features' },
    { label: 'Self-host', href: '#self-host' },
    docs,
  ] satisfies Link[],
  github: { label: 'Source' },
  demo: { label: 'Open demo', href: tryDemo.href },
};

export const hero = {
  eyebrow: 'Free and open source',
  title: 'A free Gmail client that cleans up your inbox.',
  lead: 'MailFlowAI works with Gmail. Unsubscribe from senders in bulk, write rules in plain words and ask an assistant to search your mail and draft replies.',
  notes: ['The demo is a sample mailbox. No Google account needed, nothing is sent.', 'Gmail only for now.'],
};

export type IntroIcon = 'cleanup' | 'automations' | 'assistant';
export type IntroRow = { icon: IntroIcon; strong: string; rest: string };

export const intro = {
  title: 'Less mail, fewer clicks.',
  rows: [
    { icon: 'cleanup', strong: 'Unsubscribe in bulk,', rest: ' with no AI and no credits used.' },
    { icon: 'automations', strong: 'Rules in plain words,', rest: ' tested first, with every action undoable.' },
    { icon: 'assistant', strong: 'An assistant that drafts,', rest: ' and you press send yourself.' },
  ] satisfies IntroRow[],
};

export const statement = {
  headline: 'What leaves your browser.',
  body: 'MailFlowAI has no database, so there is no stored copy of your mail. This is what moves, and when.',
  link: { label: 'Read the full privacy notes', href: repoFile('docs/privacy.md') },
  facts: [
    { term: 'No stored mailbox', detail: 'Your mail stays in Gmail. The only copies are in your own browser: the last 100 inbox messages for offline reading, and message details for Insights.' },
    { term: 'Straight to Gmail', detail: 'Listing, labels, sending, snooze, rules and cleanup scans go from your browser to the Gmail API without touching our server.' },
    { term: 'Only on a button press', detail: 'Nothing calls the AI in the background. When you use it, the text it needs goes through our server to Groq: a snippet of up to 240 characters per email when sorting, up to 8 recent messages of a thread for a draft, and email bodies cut to 3000 characters when the assistant reads one.' },
  ],
};

export type FeatureVisual = { kind: 'labels' } | { kind: 'demo'; demo: DemoId };
export type Feature = { id: string; rail: string; title: string; paragraphs: string[]; visual: FeatureVisual };

export const features = {
  id: 'features',
  label: 'Features',
  labelsCaption: 'Labels in your Gmail',
  items: [
    {
      id: 'cleanup',
      rail: 'Cleanup',
      title: 'Clear out what you never read.',
      paragraphs: [
        'Every sender is ranked by how much they send and how much of it you read. Unsubscribe with one click where the sender allows it, or archive and trash in bulk with a short window to undo.',
        'Ranking and unsubscribing need no AI, so they never use a credit.',
      ],
      visual: { kind: 'demo', demo: 'cleanup' },
    },
    {
      id: 'sorting',
      rail: 'Sorting',
      title: 'Sorted into Gmail labels.',
      paragraphs: ['Seven triage categories become real Gmail labels, and cold outreach gets one more. Sorting is opt-in and runs when you press Sort inbox.', 'A digest lists what arrived since you last looked and what is waiting on you.'],
      visual: { kind: 'labels' },
    },
    {
      id: 'replies',
      rail: 'Replies',
      title: 'Draft replies that sound like you.',
      paragraphs: ['Drafts are written to match how you write. The draft opens in the composer. Check it, then send it yourself.'],
      visual: { kind: 'demo', demo: 'replies' },
    },
  ] satisfies Feature[],
};

export type AskPrompt = { chip: string; text: string };

export const ask = {
  title: 'Ask your mailbox.',
  body: 'The assistant searches and reads your mail, opens things for you and drafts replies from a chat. It never sends one for you. On the hosted app, each question uses one of your 5 free AI credits a day.',
  inputLabel: 'Example prompts for the assistant',
  prompts: [
    { chip: 'Search', text: 'Find the receipts from October' },
    { chip: 'Find', text: 'What is still waiting on a reply from me?' },
    { chip: 'Draft', text: 'Draft a reply to Hannah about the ordering site' },
    { chip: 'Navigate', text: 'Take me to Cleanup' },
  ] satisfies AskPrompt[],
};

export const speed = {
  title: 'Everything from the keyboard.',
  body: 'Open the command palette to find any email, view or action from one box. The inbox also runs on single keys.',
  keysLabel: 'Single-key shortcuts',
};

export type MoreIcon = 'automations' | 'snooze' | 'insights' | 'offline' | 'accounts' | 'trackers';
export type MoreItem = { icon: MoreIcon; term: string; detail: string };

export const more = {
  title: 'And a few more things.',
  items: [
    { icon: 'automations', term: 'Automations', detail: 'Preview what a rule would do, turn it on, and undo any run from its history. Rules never send, forward or delete.' },
    { icon: 'snooze', term: 'Snooze and follow-ups', detail: 'Snooze mail and get a nudge when nobody replies. Timers run while a tab is open.' },
    { icon: 'insights', term: 'Insights', detail: 'Mailbox stats such as volume and top senders.' },
    { icon: 'offline', term: 'Offline reading', detail: 'Installs as an app and keeps your inbox readable offline.' },
    { icon: 'accounts', term: 'Multiple accounts', detail: 'Switch between up to three Gmail accounts.' },
    { icon: 'trackers', term: 'Tracker blocking', detail: 'Remote images and known tracking pixels are blocked until you allow a sender.' },
  ] satisfies MoreItem[],
};

const DEPLOY_ENV = ['NEXT_PUBLIC_GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GROQ_API_KEY'];
const DEPLOY_URL = 'https://vercel.com/new/clone';

const deployUrl = (): string => {
  const query = new URLSearchParams({
    'repository-url': REPO_URL,
    env: DEPLOY_ENV.join(','),
    envDescription: 'A Google OAuth web client ID and secret with the Gmail API turned on, and a Groq API key.',
    envLink: repoFile('docs/self-hosting.md'),
  });
  return `${DEPLOY_URL}?${query}`;
};

export const selfHost = {
  id: 'self-host',
  title: 'Run your own copy.',
  paragraphs: [
    'Google lets an unverified Gmail app have only 100 test users, so signing in on the hosted app is limited. The demo is open to everyone, and your own copy runs on your own Google client.',
    'On the hosted app, AI is free with 5 credits a day. On your own copy, you add your own Groq key in .env.',
  ],
  deploy: { label: 'Deploy your own', href: deployUrl() } satisfies Link,
  steps: [
    { title: 'Clone and install', code: `git clone ${REPO_URL}.git\ncd MailFlowAI\nnpm install\ncp .env.example .env.local`, note: 'Node is all it needs. There is no database to set up.' },
    { title: 'Fill in .env.local', note: 'Add a Google OAuth web client with the Gmail API turned on, and your Groq key.' },
    { title: 'Run it', code: 'npm run dev', note: 'Then open localhost:3000/app. Vercel and Docker work too.' },
  ],
  guide: { label: 'Read the self-hosting guide', href: repoFile('docs/self-hosting.md') },
  copy: { idle: 'Copy', done: 'Copied' },
};

export const close = {
  title: 'Try it on a sample mailbox.',
  lead: 'No Google account needed. Nothing is sent.',
};

export const wordmark = 'MailFlowAI';

type FooterColumn = { title: string; links: Link[] };

export const footer = {
  line: 'A free, open-source Gmail client with cleanup, rules and an AI assistant.',
  use: { title: 'Use it', links: [{ label: 'Demo mailbox', href: tryDemo.href }, signIn] } satisfies FooterColumn,
  learn: {
    title: 'Learn',
    links: [docs, { label: 'Self-hosting', href: repoFile('docs/self-hosting.md') }, { label: 'Privacy notes', href: repoFile('docs/privacy.md') }],
  } satisfies FooterColumn,
  madeBy: { title: 'Made by', links: [{ label: 'Kunal Roy Choudhury', href: 'https://kunalrc.xyz' }] } satisfies FooterColumn,
  repoLabel: 'Repository',
  legal: { text: 'MailFlowAI is released under the', license: { label: 'MIT license', href: repoFile('LICENSE') } },
};
