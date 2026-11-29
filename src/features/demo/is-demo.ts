import { APP_PATH } from '@/lib/routes';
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
  try {
    if (param === ON) sessionStorage.setItem(DEMO_FLAG, ON);
    if (param === OFF) {
      sessionStorage.removeItem(DEMO_FLAG);
      sessionStorage.removeItem(PROFILE_FLAG);
    }
    return sessionStorage.getItem(DEMO_FLAG) === ON;
  } catch {
    return param === ON;
  }
};

const requestedProfile = (params: URLSearchParams): string | null =>
  params.get(PROFILE_PARAM) ?? (params.get(DEMO_PARAM) === ON ? DEFAULT_DEMO_PROFILE_ID : null);

export const demoProfileId = (): DemoProfileId => {
  if (typeof window === 'undefined') return DEFAULT_DEMO_PROFILE_ID;
  const requested = requestedProfile(new URLSearchParams(window.location.search));
  try {
    if (requested !== null && isDemoProfileId(requested)) sessionStorage.setItem(PROFILE_FLAG, requested);
    else if (requested !== null) sessionStorage.removeItem(PROFILE_FLAG);
    const stored = sessionStorage.getItem(PROFILE_FLAG);
    return isDemoProfileId(stored) ? stored : DEFAULT_DEMO_PROFILE_ID;
  } catch {
    return isDemoProfileId(requested) ? requested : DEFAULT_DEMO_PROFILE_ID;
  }
};

export const leaveDemo = (): void => {
  const url = new URL(window.location.href);
  if (url.searchParams.has(DEMO_PARAM)) {
    url.searchParams.delete(DEMO_PARAM);
    window.history.replaceState(window.history.state, '', url);
  }
  try {
    sessionStorage.removeItem(DEMO_FLAG);
    sessionStorage.removeItem(PROFILE_FLAG);
  } catch {
    return;
  }
};

export const demoScopedKey = (name: string): string => (isDemoMode() ? `${name}${DEMO_SUFFIX}` : name);

export const isDemoScoped = (name: string): boolean => name.endsWith(DEMO_SUFFIX);

export const demoHeaders = (): Record<string, string> => ({ [DEMO_HEADER]: ON });

export const isDemoRequest = (req: Request): boolean => req.headers.get(DEMO_HEADER) === ON;
