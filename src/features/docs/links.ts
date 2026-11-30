import { repoFile } from '@/lib/links';
import { DOC_PAGES, docPath } from './pages';

const HASH = '#';
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const RELATIVE_PREFIX = /^(\.\.?\/)+/;

const basename = (file: string): string => file.slice(file.lastIndexOf('/') + 1);

const filePages = DOC_PAGES.flatMap((page) => (page.file ? [{ ...page, file: page.file }] : []));
const routeByName = new Map(filePages.map((page) => [basename(page.file), docPath(page.slug)]));
const titleByFile = new Map(filePages.map((page) => [page.file, page.title]));

export const resolveHref = (href: string): string => {
  if (href.startsWith(HASH) || href.startsWith('/') || SCHEME.test(href)) return href;
  const [file, ...hash] = href.split(HASH);
  const route = routeByName.get(basename(file));
  const suffix = hash.length ? `${HASH}${hash.join(HASH)}` : '';
  return route ? `${route}${suffix}` : repoFile(href.replace(RELATIVE_PREFIX, ''));
};

export const resolveAnchor = (href: string, anchors: Set<string>, file: string): string =>
  anchors.has(href.slice(HASH.length)) ? href : repoFile(`${file}${href}`);

export const linkLabel = (text: string): string => titleByFile.get(text) ?? text;
