import { describe, expect, it, vi } from 'vitest';

type Compose = { isOpen: boolean; to: string; subject: string; body: string };

vi.mock('@/store', async () => {
  const { create } = await import('zustand');
  type State = { compose: Compose; setCompose: (compose: Compose) => void };
  const useAppStore = create<State>((set) => ({
    compose: { isOpen: false, to: '', subject: '', body: '' },
    setCompose: (compose) => set({ compose }),
  }));
  return { useAppStore };
});

vi.mock('@/features/attachments/compose-store', () => ({ setComposeAttachments: () => undefined }));

const { useAppStore } = await import('@/store');
const { hasWaitingRestores, restoreToComposer, restoreWaitingOnClose } = await import('./compose-restore');

const outgoing = (subject: string) => ({ to: 'a@example.org', subject, body: `${subject} body` });
const compose = () => useAppStore.getState().compose;
const closeComposer = () => useAppStore.getState().setCompose({ ...compose(), isOpen: false });

describe('restoreToComposer', () => {
  it('opens the cancelled message when the composer is closed', () => {
    expect(restoreToComposer(outgoing('First'), { remindInDays: null })).toBe('restored');
    expect(compose()).toMatchObject({ isOpen: true, subject: 'First', body: 'First body' });
    closeComposer();
  });

  it('waits for the open composer to close instead of overwriting it', () => {
    const stop = restoreWaitingOnClose();
    useAppStore.getState().setCompose({ ...compose(), isOpen: true, to: 'b@example.org', subject: 'Typing', body: 'unsent words' });

    expect(restoreToComposer(outgoing('Cancelled'), { remindInDays: 3 })).toBe('queued');
    expect(compose().subject).toBe('Typing');
    expect(hasWaitingRestores()).toBe(true);

    closeComposer();
    expect(compose()).toMatchObject({ isOpen: true, subject: 'Cancelled' });
    expect(hasWaitingRestores()).toBe(false);

    stop();
    closeComposer();
  });
});
