export const TONE_IDS = ['voice', 'shorter', 'friendlier', 'formal'] as const;
export type ToneId = (typeof TONE_IDS)[number];

export const DEFAULT_TONE: ToneId = 'voice';

export const TONES: Record<ToneId, { label: string; instruction: string }> = {
  voice: {
    label: 'My voice',
    instruction: 'Write exactly the way the user would, following the style profile when there is one.',
  },
  shorter: {
    label: 'Shorter',
    instruction: 'Keep the user voice but make the reply as short as it can be while still answering.',
  },
  friendlier: {
    label: 'Friendlier',
    instruction: 'Keep the user voice but make it warmer and more personable.',
  },
  formal: {
    label: 'More formal',
    instruction: 'Keep the user voice but make it more formal and professional.',
  },
};

export const IMPROVE_ACTIONS = ['shorter', 'longer', 'fix', 'translate'] as const;
export type ImproveAction = (typeof IMPROVE_ACTIONS)[number];

export const IMPROVE_INSTRUCTIONS: Record<ImproveAction, string> = {
  shorter: 'Make the text clearly shorter. Keep every point the author makes.',
  longer: 'Expand the text a little with natural phrasing. Do not add any new fact, date, name, number or commitment.',
  fix: 'Fix spelling, grammar and punctuation only. Keep the wording and tone.',
  translate: 'Translate the text into the language in targetLanguage. Keep the tone and the formatting.',
};
