import { DEMO_ENTRY_PATH, SIGN_IN_PATH } from '@/features/demo/is-demo';

export const REPO_URL = 'https://github.com/kunalgoesbyken/MailFlowAI';
const repoFile = (path: string): string => `${REPO_URL}/blob/HEAD/${path}`;

export type Link = { label: string; href: string };

export const DISPLAY_FONT_URL = '/landing/fonts/fraunces-latin-wght.woff2';

export type ShotName = 'inbox' | 'thread' | 'cleanup' | 'palette';
type Size = { width: number; height: number };
type Shot = { alt: string; desktop: Size; phone: Size };

const DESKTOP: Size = { width: 1600, height: 1000 };
const PHONE: Size = { width: 780, height: 700 };

export const SHOTS: Record<ShotName, Shot> = {
  inbox: { alt: 'The MailFlowAI inbox showing the sample mailbox from the demo.', desktop: DESKTOP, phone: PHONE },
  thread: { alt: 'An open email thread with the assistant panel and a drafted reply.', desktop: DESKTOP, phone: PHONE },
  cleanup: { alt: 'The cleanup screen listing senders with counts, read share and unsubscribe links.', desktop: DESKTOP, phone: PHONE },
  palette: { alt: 'The command palette open over the inbox.', desktop: DESKTOP, phone: PHONE },
};

export const shotSrc = (name: ShotName, phone: boolean): string => `/landing/${name}${phone ? '-phone' : ''}.webp`;

export const tryDemo: Link = { label: 'Try the demo', href: DEMO_ENTRY_PATH };
export const openDemo: Link = { label: 'Open the demo', href: tryDemo.href };
export const signIn: Link = { label: 'Sign in with Google', href: SIGN_IN_PATH };
export const repo: Link = { label: 'View source', href: REPO_URL };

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
  ] satisfies Link[],
  github: { label: 'Source' },
  demo: { label: 'Open demo', href: tryDemo.href },
};

export const hero = {
  eyebrow: { tag: 'MIT', label: 'Free and open source' },
  title: 'A free Gmail client with an assistant built in.',
  lead: 'MailFlowAI sorts your inbox, writes draft replies in your own style and helps you clear out what you never read. Your mail stays in Gmail.',
  notes: ['The demo is a sample mailbox. No sign-in, nothing is sent.', 'Works with Gmail today. More providers are coming.'],
  signInLabel: 'Or sign in with Google',
};

export const statement = {
  title: 'Your mail stays in Gmail.',
  body: 'There is no database. The sorting is stored as Gmail labels, and your settings stay in your browser.',
  link: { label: 'Read the privacy notes', href: repoFile('docs/privacy.md') },
  facts: [
    { term: 'Free', detail: 'AI has a small daily allowance of credits on the hosted app.' },
    { term: 'MIT licensed', detail: 'Read it, fork it and host it yourself.' },
    { term: 'No database', detail: 'Labels in Gmail, settings in your browser.' },
  ],
};

export type Tone = 'marigold' | 'blue' | 'ink';
export type FeatureVisual = { kind: 'labels'; caption: string } | { kind: 'shot'; shot: ShotName };
export type Feature = { id: string; rail: string; title: string; paragraphs: string[]; visual: FeatureVisual; tone: Tone };

export const features = {
  id: 'features',
  label: 'Features',
  items: [
    {
      id: 'sorting',
      rail: 'Sorting',
      title: 'Sorted when it arrives.',
      paragraphs: ['Seven triage categories become real Gmail labels, and cold outreach gets one more. Auto-sort is opt-in.', 'A daily digest lists what is waiting on you.'],
      visual: { kind: 'labels', caption: 'Labels in your Gmail' },
      tone: 'marigold',
    },
    {
      id: 'replies',
      rail: 'Replies',
      title: 'Read it, reply in your voice.',
      paragraphs: [
        'Draft replies are written to match how you write, so they sound like you.',
        'The assistant searches and reads your mail, acts on it and drafts replies. It never sends one for you.',
      ],
      visual: { kind: 'shot', shot: 'thread' },
      tone: 'blue',
    },
    {
      id: 'cleanup',
      rail: 'Cleanup',
      title: 'Clear out what you never read.',
      paragraphs: ['Every sender is ranked with its count and how much of it you read. Unsubscribe in bulk, archive or trash with undo, and spot cold outreach.'],
      visual: { kind: 'shot', shot: 'cleanup' },
      tone: 'ink',
    },
  ] satisfies Feature[],
};

export const speed = {
  title: 'Everything from the keyboard.',
  body: 'Open the command palette to find any email, view or action from one box. The inbox also runs on single keys.',
  keysLabel: 'Single-key shortcuts',
};

export type MoreIcon = 'automations' | 'snooze' | 'insights' | 'offline' | 'accounts';
export type MoreItem = { icon: MoreIcon; term: string; detail: string };

export const more = {
  title: 'And a few more things.',
  items: [
    { icon: 'automations', term: 'Automations', detail: 'Write a rule in plain language, preview what it would do and undo it.' },
    { icon: 'snooze', term: 'Snooze and follow-ups', detail: 'Snooze mail and get a nudge when nobody replies. Timers run while a tab is open.' },
    { icon: 'insights', term: 'Insights', detail: 'Mailbox stats such as volume and top senders.' },
    { icon: 'offline', term: 'Offline reading', detail: 'Installs as an app and keeps your inbox readable offline.' },
    { icon: 'accounts', term: 'Multiple accounts', detail: 'Switch between several Gmail accounts.' },
  ] satisfies MoreItem[],
  providers: { term: 'More providers', detail: 'Gmail is supported today. Other mail providers are coming.' },
};

export const selfHost = {
  id: 'self-host',
  title: 'Free, and yours to host.',
  paragraphs: [
    'MailFlowAI is MIT licensed. On the hosted app, AI use is free with a small daily allowance of credits.',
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
  lead: 'MIT licensed. Read it, fork it, host it.',
};

export const wordmark = 'MailFlowAI';

type FooterColumn = { title: string; links: Link[] };

export const footer = {
  line: 'A free, open-source Gmail client with an AI assistant.',
  use: { title: 'Use it', links: [{ label: 'Demo mailbox', href: tryDemo.href }, signIn] } satisfies FooterColumn,
  source: {
    title: 'Source',
    links: [
      { label: 'Self-hosting', href: repoFile('docs/self-hosting.md') },
      { label: 'Privacy notes', href: repoFile('docs/privacy.md') },
      { label: 'MIT license', href: repoFile('LICENSE') },
    ],
  } satisfies FooterColumn,
  madeBy: { title: 'Made by', links: [{ label: 'Kunal Roy Choudhury', href: 'https://kunalrc.xyz' }] } satisfies FooterColumn,
  repoLabel: 'Repository',
};
