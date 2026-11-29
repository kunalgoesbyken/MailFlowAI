import { DEMO_ENTRY_PATH, SIGN_IN_PATH } from '@/features/demo/is-demo';

export const REPO_URL = 'https://github.com/kunalgoesbyken/MailFlowAI';
const repoFile = (path: string): string => `${REPO_URL}/blob/HEAD/${path}`;

export type Link = { label: string; href: string };

export type ShotName = 'inbox' | 'cleanup' | 'palette' | 'thread';
type Size = { width: number; height: number };
type Shot = { alt: string; desktop: Size; phone: Size };

const DESKTOP: Size = { width: 1100, height: 760 };
const PHONE_LIST: Size = { width: 536, height: 470 };

export const SHOTS: Record<ShotName, Shot> = {
  inbox: { alt: 'The MailFlowAI inbox showing the sample mailbox from the demo.', desktop: { width: 960, height: 780 }, phone: PHONE_LIST },
  cleanup: { alt: 'The cleanup screen listing senders with counts, read share and unsubscribe links.', desktop: DESKTOP, phone: PHONE_LIST },
  palette: { alt: 'The command palette open over the inbox, searching for hannah.', desktop: DESKTOP, phone: { width: 576, height: 330 } },
  thread: { alt: 'An open email thread about a quote for a bakery ordering site.', desktop: DESKTOP, phone: PHONE_LIST },
};

export const shotSrc = (name: ShotName, phone: boolean): string => `/landing/${name}${phone ? '-phone' : ''}.webp`;

export const tryDemo: Link = { label: 'try the demo', href: DEMO_ENTRY_PATH };
export const signIn: Link = { label: 'sign in with google', href: SIGN_IN_PATH };
export const github: Link = { label: 'github', href: REPO_URL };

export const meta = {
  title: 'mailflow: a free, open-source ai for your gmail',
  description: 'An open-source Gmail client with an AI assistant. It sorts mail and drafts replies in your voice, and you press send. Try the demo mailbox without signing in.',
  image: { url: '/landing/og.jpg', width: 1200, height: 630, alt: 'The MailFlowAI inbox with the demo mailbox.' },
  skip: 'skip to content',
};

export const nav = {
  brand: 'mailflow',
  links: [{ label: 'self-host', href: '#self-host' }, github] satisfies Link[],
};

export const hero = {
  title: 'a free, open‑source ai for your gmail.',
  lead: 'it sorts mail and drafts replies in your voice. you hit send.',
  note: 'the demo is a sample mailbox. no sign-in, nothing gets sent.',
};

export const runsOn = {
  title: 'what it runs on',
  rows: [
    { term: 'mail', detail: 'gmail only, through the gmail api. no outlook or imap.' },
    { term: 'ai', detail: 'groq, with the server’s key or your own key kept in your browser.', model: true },
    { term: 'storage', detail: 'no database. sorting lives in gmail labels, settings in your browser.' },
    { term: 'devices', detail: 'any modern browser. installs as an app and keeps your inbox readable offline.' },
    { term: 'timers', detail: 'snooze, reminders and automations run only while a tab is open.' },
  ],
};

export const screens = {
  title: 'three screens from the demo',
  tabs: [
    {
      id: 'cleanup',
      shot: 'cleanup',
      label: 'cleanup',
      heading: 'senders, ranked',
      body: 'every sender with its count and read share. archive or trash one in bulk with undo, or unsubscribe in one click.',
    },
    {
      id: 'palette',
      shot: 'palette',
      label: 'command palette',
      heading: 'ctrl k for everything',
      body: 'find any email, view or action from one box. the inbox runs on single keys too.',
      keys: true,
    },
    {
      id: 'thread',
      shot: 'thread',
      label: 'a thread',
      heading: 'remote images wait for you',
      body: 'html mail renders in a sandbox and known tracking pixels are dropped. reply yourself, or reply with ai in your voice.',
    },
  ] satisfies { id: string; shot: ShotName; label: string; heading: string; body: string; keys?: boolean }[],
};

export const labels = {
  title: 'sorting you can see in gmail',
  facts: [
    'seven categories as real gmail labels, plus one for cold outreach.',
    'auto-sort is opt-in, with a digest of what waits on you.',
  ],
  panel: 'gmail labels',
};

export const features = {
  title: 'the rest of it',
  items: [
    { term: 'assistant', detail: 'searches, reads and drafts. never sends.' },
    { term: 'your voice', detail: 'drafts that sound like your sent mail.' },
    { term: 'automations', detail: 'plain-english rules you preview and undo.' },
    { term: 'search', detail: 'describe an email, get a gmail search.' },
    { term: 'labels', detail: 'create, apply, act on many at once.' },
    { term: 'follow-ups', detail: 'snooze, reply nudges, snippets, undo send.' },
    { term: 'accounts', detail: 'several gmail accounts at once.' },
    { term: 'attachments', detail: 'preview images and pdfs, attach files.' },
    { term: 'insights', detail: 'volume, top senders and an ai digest.' },
  ],
};

export const selfHost = {
  id: 'self-host',
  title: 'host your own',
  steps: [
    { title: 'clone it', code: `git clone ${REPO_URL}.git\ncd MailFlowAI\nnpm install\ncp .env.example .env.local`, note: 'node is all it needs. there is no database to set up.' },
    { title: 'add your keys', note: 'a google oauth web client with the gmail api on. the groq key is optional.' },
    { title: 'run it', code: 'npm run dev', note: 'then open localhost:3000/app. vercel and docker work too.' },
  ],
  guide: { label: 'read the self-hosting guide', href: repoFile('docs/self-hosting.md') },
  copy: { idle: 'copy', done: 'copied' },
};

export const close = {
  title: 'try it on a sample mailbox',
  lead: 'mit licensed. read it, fork it, host it.',
  dialogTitle: 'open the demo?',
  dialogBody: 'no sign-in and nothing to install. the send button stays yours.',
  source: { label: 'view on github', href: REPO_URL },
};

export const footer = {
  line: 'an open-source gmail client with an ai assistant.',
  columns: [
    { title: 'use it', links: [tryDemo, signIn] },
    {
      title: 'source',
      links: [
        github,
        { label: 'self-hosting', href: repoFile('docs/self-hosting.md') },
        { label: 'privacy notes', href: repoFile('docs/privacy.md') },
        { label: 'mit license', href: repoFile('LICENSE') },
      ],
    },
    { title: 'made by', links: [{ label: 'kunal roy choudhury', href: 'https://kunalrc.xyz' }] },
  ] satisfies { title: string; links: Link[] }[],
};
