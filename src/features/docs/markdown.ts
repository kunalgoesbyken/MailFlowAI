const FENCE = '```';
const HEADING = /^(#{1,6})\s+(.*)$/;
const BLOCK_BREAK = /\n{2,}/;
const NON_SLUG = /[^\p{L}\p{N}\s_-]/gu;
const SPACES = /\s+/g;

type Line = { text: string; depth: number; title: string };

const scan = (markdown: string): Line[] => {
  let inFence = false;
  return markdown.split('\n').map((text) => {
    if (text.startsWith(FENCE)) inFence = !inFence;
    const match = inFence ? null : HEADING.exec(text);
    return { text, depth: match ? match[1].length : 0, title: match ? match[2].trim() : '' };
  });
};

const join = (lines: Line[]): string => lines.map((line) => line.text).join('\n').trim();

export const slugify = (title: string): string => title.toLowerCase().replace(NON_SLUG, '').trim().replace(SPACES, '-');

export const sectionOf = (markdown: string, title: string, depth = 2): string => {
  const lines = scan(markdown);
  const start = lines.findIndex((line) => line.depth === depth && line.title === title);
  if (start < 0) throw new Error(`Missing section "${title}" in the docs source`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.depth > 0 && line.depth <= depth);
  return join(end < 0 ? rest : rest.slice(0, end));
};

export const introOf = (markdown: string): string => {
  const lines = scan(markdown).slice(1);
  const end = lines.findIndex((line) => line.depth > 0);
  return join(end < 0 ? lines : lines.slice(0, end));
};

export const headingsOf = (markdown: string, depth = 2): string[] =>
  scan(markdown)
    .filter((line) => line.depth === depth)
    .map((line) => line.title);

export const anchorsOf = (markdown: string): Set<string> =>
  new Set(
    scan(markdown)
      .filter((line) => line.depth > 0)
      .map((line) => slugify(line.title)),
  );

export const blocksOf = (markdown: string): string[] => markdown.split(BLOCK_BREAK);

export const firstBlock = (markdown: string): string => blocksOf(markdown)[0];

export const edgeBlocks = (markdown: string): string => {
  const blocks = blocksOf(markdown);
  return [blocks[0], blocks[blocks.length - 1]].join('\n\n');
};
