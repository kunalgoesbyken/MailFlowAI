export const DEMO_HEADER = 'x-mailflow-demo';
export const DEMO_ACCOUNT = 'demo@mailflow.app';
export const DEMO_TOKEN = 'demo';
const DEMO_PARAM = 'demo';
const DEMO_FLAG = 'mailflow-demo';
const ON = '1';
const OFF = '0';

export const APP_PATH = '/app';
export const DEMO_ENTRY_PATH = `${APP_PATH}?${DEMO_PARAM}=${ON}`;
export const SIGN_IN_PATH = `${APP_PATH}?${DEMO_PARAM}=${OFF}`;
export const DEMO_EXIT_PATH = '/';

export const isDemoMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get(DEMO_PARAM);
  try {
    if (param === ON) sessionStorage.setItem(DEMO_FLAG, ON);
    if (param === OFF) sessionStorage.removeItem(DEMO_FLAG);
    return sessionStorage.getItem(DEMO_FLAG) === ON;
  } catch {
    return param === ON;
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
  } catch {
    return;
  }
};

export const exitDemo = (): void => {
  leaveDemo();
  window.location.assign(DEMO_EXIT_PATH);
};

export const demoScopedKey = (name: string): string => (isDemoMode() ? `${name}-demo` : name);

export const demoHeaders = (): Record<string, string> => ({ [DEMO_HEADER]: ON });

export const isDemoRequest = (req: Request): boolean => req.headers.get(DEMO_HEADER) === ON;
