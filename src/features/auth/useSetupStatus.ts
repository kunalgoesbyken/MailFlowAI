import { useEffect, useState } from 'react';
import { isOAuthConfigured } from '@/services/gmail/oauth';
import { SETUP_KEYS, SETUP_PATH, setupStatusSchema, varsFor, type SetupKey, type SetupStatus, type SetupVar } from './setup';

const fetchSetupStatus = async (): Promise<SetupStatus | null> => {
  try {
    const response = await fetch(SETUP_PATH, { cache: 'no-store' });
    if (!response.ok) return null;
    const parsed = setupStatusSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

const findMissing = (status: SetupStatus | null): SetupVar[] => {
  const missing = new Set<SetupKey>(status ? SETUP_KEYS.filter((key) => !status[key]) : []);
  if (!isOAuthConfigured()) missing.add('googleClientId');
  return varsFor(missing);
};

export const useSetupStatus = (): SetupVar[] => {
  const [missing, setMissing] = useState<SetupVar[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetchSetupStatus().then((status) => {
      if (!cancelled) setMissing(findMissing(status));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return missing;
};
