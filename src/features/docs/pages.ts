import { DOCS_PATH } from '@/lib/routes';

export type DocPage = { slug: string; label: string; title: string; description: string; file?: string };

export const DOC_PAGES: DocPage[] = [
  {
    slug: '',
    label: 'Overview',
    title: 'Docs',
    description: 'Guides for MailFlowAI, a free, open-source Gmail client: what it does, how it works, how to run your own copy and what it does with your data.',
  },
  {
    slug: 'features',
    label: 'Features',
    title: 'Features',
    description: 'What MailFlowAI does, from the assistant and inbox cleanup to rules, search, insights and offline reading.',
  },
  {
    slug: 'how-it-works',
    label: 'How it works',
    title: 'How it works',
    description: 'Where your mail and settings live, what the server does and where the limits are.',
    file: 'ARCHITECTURE.md',
  },
  {
    slug: 'self-hosting',
    label: 'Self-hosting',
    title: 'Self-hosting',
    description: 'Run your own copy with your own Google OAuth client and Groq key, on Vercel, Docker or Node.',
    file: 'docs/self-hosting.md',
  },
  {
    slug: 'privacy-and-data',
    label: 'Privacy and data',
    title: 'Privacy and data',
    description: 'What is kept where, what leaves your browser and what goes to Groq.',
    file: 'docs/privacy.md',
  },
  {
    slug: 'shortcuts',
    label: 'Keyboard shortcuts',
    title: 'Keyboard shortcuts',
    description: 'Every keyboard shortcut in the mail client.',
  },
];

export const docPath = (slug: string): string => (slug ? `${DOCS_PATH}/${slug}` : DOCS_PATH);

export const findDocPage = (slug: string): DocPage | undefined => DOC_PAGES.find((page) => page.slug === slug);
