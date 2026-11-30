import { useSnippetsStore } from '@/features/flow/snippets-store';
import { useReplyTrackingStore } from '@/features/replies/store';
import { useTriageStore } from '@/features/triage/store';
import { useVoiceStore } from '@/features/voice/store';
import { notifyLocalChange } from './changes';

useSnippetsStore.subscribe((state, previous) => {
  if (state.snippets !== previous.snippets) notifyLocalChange();
});

useTriageStore.subscribe((state, previous) => {
  if (state.mode !== previous.mode || state.lastDigestAt !== previous.lastDigestAt) notifyLocalChange();
});

useReplyTrackingStore.subscribe((state, previous) => {
  if (state.mode !== previous.mode) notifyLocalChange();
});

useVoiceStore.subscribe((state, previous) => {
  if (state.voice !== previous.voice) notifyLocalChange();
});
