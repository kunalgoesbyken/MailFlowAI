import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { z } from 'zod';
import { useAppStore } from '@/store';
import { styleProfileShape, type StyleProfile } from './schemas';
import { accountScopedStorage, rehydrateOnAccountChange } from '@/features/accounts/scoped-storage';

const STORAGE_KEY = 'mailflow-voice-profile';

const storedSchema = z.object({
  owner: z.string(),
  profile: styleProfileShape,
  trainedAt: z.number(),
  sampleCount: z.number(),
});

type StoredVoice = z.infer<typeof storedSchema>;

const legacyOwner = (raw: string): string | null => {
  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw)?.state?.voice);
    return parsed.success ? parsed.data.owner : null;
  } catch {
    return null;
  }
};

type VoiceState = {
  voice: StoredVoice | null;
  setVoice: (voice: StoredVoice) => void;
  clearVoice: () => void;
};

const useVoiceStore = create<VoiceState>()(
  persist(
    (set) => ({
      voice: null,
      setVoice: (voice) => set({ voice }),
      clearVoice: () => set({ voice: null }),
    }),
    {
      name: STORAGE_KEY,
      storage: accountScopedStorage(STORAGE_KEY, legacyOwner),
      skipHydration: true,
      partialize: (state) => ({ voice: state.voice }),
      merge: (persisted, current) => {
        const parsed = storedSchema.safeParse((persisted as { voice?: unknown } | undefined)?.voice);
        return { ...current, voice: parsed.success ? parsed.data : null };
      },
    }
  )
);

rehydrateOnAccountChange(() => useVoiceStore.persist.rehydrate());

let hydrated = false;

export type VoiceProfileState = {
  profile: StyleProfile | null;
  trainedAt: number | null;
  sampleCount: number;
  save: (profile: StyleProfile, sampleCount: number) => void;
  clear: () => void;
};

export const useVoiceProfile = (): VoiceProfileState => {
  const voice = useVoiceStore((state) => state.voice);
  const setVoice = useVoiceStore((state) => state.setVoice);
  const clearVoice = useVoiceStore((state) => state.clearVoice);
  const userEmail = useAppStore((state) => state.user?.emailAddress);

  useEffect(() => {
    if (hydrated) return;
    hydrated = true;
    void useVoiceStore.persist.rehydrate();
  }, []);

  const owned = voice && userEmail && voice.owner === userEmail.toLowerCase() ? voice : null;

  return {
    profile: owned?.profile ?? null,
    trainedAt: owned?.trainedAt ?? null,
    sampleCount: owned?.sampleCount ?? 0,
    save: (profile, sampleCount) => {
      if (!userEmail) return;
      setVoice({ owner: userEmail.toLowerCase(), profile, trainedAt: Date.now(), sampleCount });
    },
    clear: clearVoice,
  };
};
