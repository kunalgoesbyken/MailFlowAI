import { formatCount } from './format';

const COPY_LANGUAGE = 'en';
const rules = new Intl.PluralRules(COPY_LANGUAGE);

export const pluralForm = (count: number, one: string, many = `${one}s`): string =>
  rules.select(count) === 'one' ? one : many;

export const plural = (count: number, one: string, many?: string): string =>
  `${formatCount(count)} ${pluralForm(count, one, many)}`;
