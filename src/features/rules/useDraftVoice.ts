import { useRef, type MutableRefObject } from 'react';
import { useAppStore } from '@/store';
import { useVoiceProfile } from '@/features/voice/store';
import type { DraftVoice } from './draft';

export const useDraftVoice = (): MutableRefObject<DraftVoice> => {
  const { profile } = useVoiceProfile();
  const senderName = useAppStore((state) => state.user?.name);
  const voice = useRef<DraftVoice>({ style: profile, senderName });
  voice.current = { style: profile, senderName };
  return voice;
};
