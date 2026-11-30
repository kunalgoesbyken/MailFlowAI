import type { ReactNode } from 'react';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DocsMarkdown } from './DocsMarkdown';
import { Shortcuts } from './Shortcuts';
import { edgeBlocks, firstBlock, headingsOf, introOf, sectionOf } from './markdown';
import { DOC_PAGES, docPath } from './pages';
import { getShortcutGroups } from '@/features/flow/shortcuts';

export type DocContent = { headings: string[]; body: ReactNode };

const README = 'README.md';
const ARCHITECTURE = 'ARCHITECTURE.md';
const SELF_HOSTING = 'docs/self-hosting.md';
const PRIVACY = 'docs/privacy.md';
const FEATURES_DEPTH = 3;
const SECTION_DEPTH = 2;
const CRLF = '\r\n';
const LF = '\n';

const read = async (file: string): Promise<string> => (await readFile(path.join(process.cwd(), file), 'utf8')).split(CRLF).join(LF);

const withoutTitle = (markdown: string): string => markdown.slice(markdown.indexOf('\n')).trim();

const markdownDoc = (markdown: string, file: string, depth = SECTION_DEPTH): DocContent => ({
  headings: headingsOf(markdown, depth),
  body: <DocsMarkdown markdown={markdown} file={file} depth={depth} />,
});

const section = (title: string, body: string): string => `## ${title}\n\n${body}`;

const pageList = (): string =>
  DOC_PAGES.filter((page) => page.slug)
    .map((page) => `- [${page.label}](${docPath(page.slug)}): ${page.description}`)
    .join('\n');

const overview = async (): Promise<DocContent> => {
  const readme = await read(README);
  return markdownDoc(
    [
      section('What MailFlowAI is', firstBlock(introOf(readme))),
      section('In these docs', pageList()),
      section('Status, read this first', sectionOf(readme, 'Status, read this first')),
    ].join('\n\n'),
    README,
  );
};

const features = async (): Promise<DocContent> => markdownDoc(sectionOf(await read(README), 'Features'), README, FEATURES_DEPTH);

const howItWorks = async (): Promise<DocContent> => {
  const architecture = await read(ARCHITECTURE);
  return markdownDoc(
    [
      firstBlock(introOf(architecture)),
      section('Where state lives', edgeBlocks(sectionOf(architecture, 'Where state lives'))),
      section('Known limitations', sectionOf(architecture, 'Known limitations')),
    ].join('\n\n'),
    ARCHITECTURE,
  );
};

const wholeFile = (file: string) => async (): Promise<DocContent> => markdownDoc(withoutTitle(await read(file)), file);

const shortcuts = async (): Promise<DocContent> => ({
  headings: getShortcutGroups().map((group) => group.title),
  body: <Shortcuts />,
});

const LOADERS: Record<string, () => Promise<DocContent>> = {
  '': overview,
  features,
  'how-it-works': howItWorks,
  'self-hosting': wholeFile(SELF_HOSTING),
  'privacy-and-data': wholeFile(PRIVACY),
  shortcuts,
};

export const loadDoc = (slug: string): Promise<DocContent> => LOADERS[slug]();
