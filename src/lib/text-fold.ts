const COMBINING_DIACRITICS = /[\u0300-\u036f]/g;

const compose = (value: string): string => value.normalize('NFKC');

export const foldText = (value: string): string => compose(compose(value).toUpperCase().toLowerCase());

export const foldIgnoringAccents = (value: string): string =>
  foldText(value.normalize('NFKD').replace(COMBINING_DIACRITICS, ''));
