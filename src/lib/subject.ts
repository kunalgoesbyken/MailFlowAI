export type SubjectPrefixKind = 'reply' | 'forward';

const REPLY_PREFIXES = [
  're',
  'aw',
  'sv',
  'vs',
  'antw',
  'rif',
  'r',
  'res',
  'odp',
  'ynt',
  'atb',
  'bls',
  'odg',
  'vá',
  'απ',
  'σχετ',
  'השב',
  'رد',
  '回复',
  '回覆',
  '답장',
  '회신',
];

const FORWARD_PREFIXES = [
  'fw',
  'fwd',
  'wg',
  'tr',
  'i',
  'enc',
  'rv',
  'vb',
  'vl',
  'pd',
  'doorst',
  'ilt',
  'İlt',
  'prs',
  'továbbítás',
  'πρθ',
  'הועבר',
  '转发',
  '轉寄',
  '전달',
];

const PREFIX_SEPARATORS = [':', '：'];
const COUNTER_OPENERS = ['[', '('];

const normalizePrefix = (value: string): string => value.normalize('NFKC').trim().toLowerCase();

const PREFIX_KINDS = new Map<string, SubjectPrefixKind>([
  ...REPLY_PREFIXES.map((prefix): [string, SubjectPrefixKind] => [normalizePrefix(prefix), 'reply']),
  ...FORWARD_PREFIXES.map((prefix): [string, SubjectPrefixKind] => [normalizePrefix(prefix), 'forward']),
]);

const separatorIndex = (subject: string): number => {
  const positions = PREFIX_SEPARATORS.map((separator) => subject.indexOf(separator)).filter((index) => index > 0);
  return positions.length === 0 ? -1 : Math.min(...positions);
};

const withoutCounter = (prefix: string): string => {
  const cut = COUNTER_OPENERS.map((opener) => prefix.indexOf(opener)).filter((index) => index > 0);
  return cut.length === 0 ? prefix : prefix.slice(0, Math.min(...cut));
};

export const subjectPrefixKind = (subject: string): SubjectPrefixKind | null => {
  const trimmed = subject.trimStart();
  const end = separatorIndex(trimmed);
  if (end === -1) return null;
  return PREFIX_KINDS.get(normalizePrefix(withoutCounter(trimmed.slice(0, end)))) ?? null;
};

export const replySubject = (subject: string): string =>
  subjectPrefixKind(subject) === 'reply' ? subject : `Re: ${subject}`;

export const forwardSubject = (subject: string): string =>
  subjectPrefixKind(subject) === 'forward' ? subject : `Fwd: ${subject}`;
