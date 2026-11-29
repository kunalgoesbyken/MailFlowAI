export const AGENT_LIMITS = {
  maxSteps: 6,
  maxProposalsPerTurn: 4,
  maxTargets: 50,
  maxLabelChars: 60,
  maxDraftChars: 6000,
  historyEntries: 10,
  previewRows: 8,
  labelsShown: 30,
  activityEntries: 50,
} as const;

export const PROMPT_LEVELS = [
  { entries: AGENT_LIMITS.historyEntries * 2, resultChars: 2400 },
  { entries: AGENT_LIMITS.historyEntries, resultChars: 900 },
  { entries: 4, resultChars: 300 },
] as const;
