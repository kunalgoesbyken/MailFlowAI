import { SETUP_KEYS, SETUP_VARS, type SetupStatus } from '../setup';

const isSet = (value: string | undefined): boolean => Boolean(value?.trim());

export const readSetupStatus = (env: NodeJS.ProcessEnv = process.env): SetupStatus =>
  Object.fromEntries(SETUP_KEYS.map((key) => [key, isSet(env[SETUP_VARS[key].env])])) as SetupStatus;
