import type { Element, ElementContent } from 'hast';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CodeBlock } from './CodeBlock';
import { linkLabel, resolveAnchor, resolveHref } from './links';
import { anchorsOf, slugify } from './markdown';

const LANGUAGE_PREFIX = 'language-';
const TABLE_LABEL = 'Table';
const BASE_DEPTH = 2;

type HeadingTag = 'h2' | 'h3' | 'h4';

const textOf = (node: ElementContent): string => {
  if (node.type === 'text') return node.value;
  return node.type === 'element' ? node.children.map(textOf).join('') : '';
};

const languageOf = (code: Element): string | undefined => {
  const classes = code.properties.className;
  const match = Array.isArray(classes) ? classes.find((name) => String(name).startsWith(LANGUAGE_PREFIX)) : undefined;
  return match ? String(match).slice(LANGUAGE_PREFIX.length) : undefined;
};

const headingFor =
  (depth: number, shift: number): NonNullable<Components['h2']> =>
  ({ node, children }) => {
    const Tag = `h${depth - shift}` as HeadingTag;
    return <Tag id={slugify(node ? node.children.map(textOf).join('') : '')}>{children}</Tag>;
  };

const HASH = '#';

type Source = { shift: number; anchors: Set<string>; file: string };

const componentsFor = ({ shift, anchors, file }: Source): Components => ({
  h2: headingFor(2, shift),
  h3: headingFor(3, shift),
  h4: headingFor(4, shift),
  a: ({ node: _node, href = '', children, ...props }) => (
    <a {...props} href={href.startsWith(HASH) ? resolveAnchor(href, anchors, file) : resolveHref(href)}>
      {typeof children === 'string' ? linkLabel(children) : children}
    </a>
  ),
  pre: ({ node }) => {
    const code = node?.children.find((child): child is Element => child.type === 'element' && child.tagName === 'code');
    return code ? <CodeBlock code={textOf(code).trimEnd()} language={languageOf(code)} /> : null;
  },
  table: ({ node: _node, children }) => (
    <div className="docs__scroll" role="region" aria-label={TABLE_LABEL} tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
});

export function DocsMarkdown({ markdown, file, depth = BASE_DEPTH }: { markdown: string; file: string; depth?: number }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={componentsFor({ shift: depth - BASE_DEPTH, anchors: anchorsOf(markdown), file })}>
      {markdown}
    </ReactMarkdown>
  );
}
