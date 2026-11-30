import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

const UNSAFE_ELEMENTS = ['img', 'a'];

const REMARK_PLUGINS = [remarkGfm];

const CELL = 'border border-line px-2 py-1 text-start align-top';

const COMPONENTS: Components = {
  table: ({ node: _node, ...props }) => (
    <div className="mb-2 max-w-full overflow-x-auto rounded-lg border border-line">
      <table className="w-max min-w-full border-collapse text-xs" {...props} />
    </div>
  ),
  th: ({ node: _node, ...props }) => <th className={`${CELL} bg-surface-muted font-semibold`} {...props} />,
  td: ({ node: _node, ...props }) => <td className={CELL} {...props} />,
  pre: ({ node: _node, ...props }) => <pre className="mb-2 overflow-x-auto rounded-lg bg-chip p-2 text-xs" {...props} />,
};

const STYLES = [
  '[&_p]:mb-2 [&_p]:whitespace-pre-line [&_p:last-child]:mb-0',
  '[&_ul]:mb-2 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:ps-5 [&_li]:mb-0.5',
  '[&_:is(h1,h2,h3,h4)]:mb-1 [&_:is(h1,h2,h3,h4)]:text-sm [&_:is(h1,h2,h3,h4)]:font-semibold',
  '[&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-chip [&_:not(pre)>code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em]',
  '[&_blockquote]:mb-2 [&_blockquote]:border-s-2 [&_blockquote]:border-line [&_blockquote]:ps-3 [&_blockquote]:text-ink-muted',
  '[&_hr]:my-2 [&_hr]:border-line',
].join(' ');

export function AssistantMarkdown({ text }: { text: string }) {
  return (
    <div className={STYLES}>
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={COMPONENTS} disallowedElements={UNSAFE_ELEMENTS} unwrapDisallowed>
        {text}
      </ReactMarkdown>
    </div>
  );
}
