import { APP_PATH } from '@/lib/routes';
import { session } from '@/lib/safe-storage';
import { DEFAULT_DEMO_PROFILE_ID, isDemoProfileId, type DemoProfileId } from './profile-ids';

const DEMO_HEADER = 'x-mailflow-demo';
export const DEMO_ACCOUNT = 'demo@mailflow.app';
export const DEMO_TOKEN = 'demo';
const DEMO_PARAM = 'demo';
const DEMO_FLAG = 'mailflow-demo';
const PROFILE_PARAM = 'provider';
const PROFILE_FLAG = 'mailflow-demo-provider';
const ON = '1';
const OFF = '0';
const DEMO_SUFFIX = '-demo';

export const DEMO_ENTRY_PATH = `${APP_PATH}?${DEMO_PARAM}=${ON}`;
export const SIGN_IN_PATH = `${APP_PATH}?${DEMO_PARAM}=${OFF}`;

export const isDemoMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get(DEMO_PARAM);
  if (param === ON) session.set(DEMO_FLAG, ON);
  if (param === OFF) {
    session.remove(DEMO_FLAG);
    session.remove(PROFILE_FLAG);
  }
  return param === ON || session.get(DEMO_FLAG) === ON;
};

const requestedProfile = (params: URLSearchParams): string | null =>
  params.get(PROFILE_PARAM) ?? (params.get(DEMO_PARAM) === ON ? DEFAULT_DEMO_PROFILE_ID : null);

export const demoProfileId = (): DemoProfileId => {
  if (typeof window === 'undefined') return DEFAULT_DEMO_PROFILE_ID;
  const requested = requestedProfile(new URLSearchParams(window.location.search));
  if (requested !== null && isDemoProfileId(requested)) session.set(PROFILE_FLAG, requested);
  else if (requested !== null) session.remove(PROFILE_FLAG);
  const stored = session.get(PROFILE_FLAG);
  if (isDemoProfileId(stored)) return stored;
  return isDemoProfileId(requested) ? requested : DEFAULT_DEMO_PROFILE_ID;
};

export const leaveDemo = (): void => {
  const url = new URL(window.location.href);
  if (url.searchParams.has(DEMO_PARAM)) {
    url.searchParams.delete(DEMO_PARAM);
    window.history.replaceState(window.history.state, '', url);
  }
  session.remove(DEMO_FLAG);
  session.remove(PROFILE_FLAG);
};

export const demoScopedKey = (name: string): string => (isDemoMode() ? `${name}${DEMO_SUFFIX}` : name);

export const isDemoScoped = (name: string): boolean => name.endsWith(DEMO_SUFFIX);

export const demoHeaders = (): Record<string, string> => ({ [DEMO_HEADER]: ON });

export const isDemoRequest = (req: Request): boolean => req.headers.get(DEMO_HEADER) === ON;
