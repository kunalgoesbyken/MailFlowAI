const COMBINING_DIACRITICS = /[̀-ͯ]/g;

export const foldText = (value: string): string =>
  value.normalize('NFKD').replace(COMBINING_DIACRITICS, '').toLowerCase();
