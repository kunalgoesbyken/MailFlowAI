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
export const signIn: Link = { label: 'Sign in with Google', href: SIGN_IN_PATH };
export const repo: Link = { label: 'View source', href: REPO_URL };
export const docs: Link = { label: 'Docs', href: DOCS_URL };

export const meta = {
  title: 'MailFlowAI: a free Gmail client with an AI assistant',
  description: 'A free, open-source Gmail client with an AI assistant. It sorts your inbox and drafts replies in your own style, and your mail stays in Gmail. Try the demo mailbox without signing in.',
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
  eyebrow: 'Open source',
  title: 'A free Gmail client with an assistant built in.',
  lead: 'MailFlowAI sorts your inbox, writes draft replies in your own style and helps you clear out what you never read. Your mail stays in Gmail.',
  notes: ['The demo is a sample mailbox. No sign-in, nothing is sent.', 'Works with Gmail today. More providers are coming.'],
  signInLabel: 'Or sign in with Google',
};

export type IntroIcon = 'sorting' | 'replies' | 'cleanup';
export type IntroRow = { icon: IntroIcon; strong: string; rest: string };

export const intro = {
  title: 'Sorted on arrival. Answered in your voice.',
  rows: [
    { icon: 'sorting', strong: 'Every email gets a category,', rest: ' saved as a real Gmail label.' },
    { icon: 'replies', strong: 'Draft replies sound like you,', rest: ' and you send them yourself.' },
    { icon: 'cleanup', strong: 'Cleanup ranks every sender,', rest: ' so unsubscribing takes a minute.' },
  ] satisfies IntroRow[],
};

export const statement = {
  headline: 'Your mail stays in Gmail.',
  body: 'There is no database. The sorting is stored as Gmail labels, and your settings stay in your browser.',
  link: { label: 'Read the privacy notes', href: repoFile('docs/privacy.md') },
  facts: [
    { term: 'Labels in Gmail', detail: 'Sorting is saved as Gmail labels, so you see it in any other mail app too.' },
    { term: 'Settings in your browser', detail: 'Nothing about you is kept on a server of ours.' },
    { term: 'Nothing sends itself', detail: 'The assistant drafts and acts on your mail but never sends a reply for you.' },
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
      id: 'sorting',
      rail: 'Sorting',
      title: 'Sorted when it arrives.',
      paragraphs: ['Seven triage categories become real Gmail labels, and cold outreach gets one more. Auto-sort is opt-in.', 'A daily digest lists what is waiting on you.'],
      visual: { kind: 'labels' },
    },
    {
      id: 'replies',
      rail: 'Replies',
      title: 'Read it, reply in your voice.',
      paragraphs: ['Draft replies are written to match how you write, so they sound like you.', 'The draft opens in the composer. Check it, then send it yourself.'],
      visual: { kind: 'demo', demo: 'replies' },
    },
    {
      id: 'cleanup',
      rail: 'Cleanup',
      title: 'Clear out what you never read.',
      paragraphs: ['Every sender is ranked with its count and how much of it you read. Unsubscribe in bulk, archive or trash with undo, and spot cold outreach.'],
      visual: { kind: 'demo', demo: 'cleanup' },
    },
  ] satisfies Feature[],
};

export type AskPrompt = { chip: string; text: string };

export const ask = {
  title: 'Ask your mailbox.',
  body: 'The assistant searches and reads your mail, opens things for you and drafts replies from a chat. It never sends one for you.',
  inputLabel: 'Example prompts for the assistant',
  prompts: [
    { chip: 'Search', text: 'Find the receipts from October' },
    { chip: 'Summarise', text: 'Summarise the Quillwork thread' },
    { chip: 'Draft', text: 'Draft a reply to Hannah about the ordering site' },
    { chip: 'Navigate', text: 'Take me to Cleanup' },
  ] satisfies AskPrompt[],
};

export const speed = {
  title: 'Everything from the keyboard.',
  body: 'Open the command palette to find any email, view or action from one box. The inbox also runs on single keys.',
  keysLabel: 'Single-key shortcuts',
};

export type MoreIcon = 'automations' | 'snooze' | 'insights' | 'offline' | 'accounts' | 'providers';
export type MoreItem = { icon: MoreIcon; term: string; detail: string };

export const more = {
  title: 'And a few more things.',
  items: [
    { icon: 'automations', term: 'Automations', detail: 'Write a rule in plain language, preview what it would do and undo it.' },
    { icon: 'snooze', term: 'Snooze and follow-ups', detail: 'Snooze mail and get a nudge when nobody replies. Timers run while a tab is open.' },
    { icon: 'insights', term: 'Insights', detail: 'Mailbox stats such as volume and top senders.' },
    { icon: 'offline', term: 'Offline reading', detail: 'Installs as an app and keeps your inbox readable offline.' },
    { icon: 'accounts', term: 'Multiple accounts', detail: 'Switch between several Gmail accounts.' },
    { icon: 'providers', term: 'More providers', detail: 'Gmail is supported today. Other mail providers are coming.' },
  ] satisfies MoreItem[],
};

export const selfHost = {
  id: 'self-host',
  title: 'Host it yourself.',
  paragraphs: [
    'On the hosted app, AI use is free with a small daily allowance of credits.',
    'When you host it yourself, you bring your own server key in .env.',
  ],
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
  lead: 'No sign-in. Nothing is sent.',
};

export const wordmark = 'MailFlowAI';

type FooterColumn = { title: string; links: Link[] };

export const footer = {
  line: 'A free, open-source Gmail client with an AI assistant.',
  use: { title: 'Use it', links: [{ label: 'Demo mailbox', href: tryDemo.href }, signIn] } satisfies FooterColumn,
  learn: {
    title: 'Learn',
    links: [docs, { label: 'Self-hosting', href: repoFile('docs/self-hosting.md') }, { label: 'Privacy notes', href: repoFile('docs/privacy.md') }],
  } satisfies FooterColumn,
  madeBy: { title: 'Made by', links: [{ label: 'Kunal Roy Choudhury', href: 'https://kunalrc.xyz' }] } satisfies FooterColumn,
  repoLabel: 'Repository',
  legal: { text: 'MailFlowAI is released under the', license: { label: 'MIT license', href: repoFile('LICENSE') } },
};
