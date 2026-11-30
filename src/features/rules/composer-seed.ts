let seed = '';

export const seedRuleText = (text: string): void => {
  seed = text;
};

export const peekRuleSeed = (): string => seed;

export const clearRuleSeed = (): void => {
  seed = '';
};
