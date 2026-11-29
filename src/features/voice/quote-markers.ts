export const QUOTE_MARKER = '>';

const SIGNATURE_DELIMITER = '--';
const ATTRIBUTION_ENDINGS = [':', '：'];
const ORIGINAL_MESSAGE_FENCE = '-----';
const OUTLOOK_RULE_CHAR = '_';
const OUTLOOK_RULE_MIN_LENGTH = 20;

export const isSignatureDelimiter = (line: string): boolean => line.trimEnd() === SIGNATURE_DELIMITER;

export const isOriginalMessageMarker = (line: string): boolean => {
  const trimmed = line.trim();
  const title = trimmed.slice(ORIGINAL_MESSAGE_FENCE.length, -ORIGINAL_MESSAGE_FENCE.length);
  const fenced =
    trimmed.startsWith(ORIGINAL_MESSAGE_FENCE) &&
    trimmed.endsWith(ORIGINAL_MESSAGE_FENCE) &&
    Array.from(title).some((char) => char !== ORIGINAL_MESSAGE_FENCE[0] && char.trim() !== '');
  const rule = trimmed.length >= OUTLOOK_RULE_MIN_LENGTH && Array.from(trimmed).every((char) => char === OUTLOOK_RULE_CHAR);
  return fenced || rule;
};

export const isAttribution = (line: string): boolean => {
  const trimmed = line.trimEnd();
  return ATTRIBUTION_ENDINGS.some((ending) => trimmed.endsWith(ending));
};
