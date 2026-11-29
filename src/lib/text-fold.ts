const compose = (value: string): string => value.normalize('NFKC');

export const foldText = (value: string): string => compose(compose(value).toUpperCase().toLowerCase());
