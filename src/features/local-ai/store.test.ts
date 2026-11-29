import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LOCAL_AI_ERROR, isLocalAiError } from './errors';
import { installFakeModel, removeFakeModel } from './fake-language-model';
import { downloadLocalAi, ensureLocalAiReady, refreshLocalAi, useLocalAiStore } from './store';

const reset = (): void => useLocalAiStore.setState({ status: 'checking', progress: null, error: null, setupOpen: false });

beforeEach(reset);
afterEach(removeFakeModel);

describe('refreshLocalAi', () => {
  it.each([
    ['available', 'ready'],
    ['downloadable', 'needs-download'],
    ['downloading', 'downloading'],
    ['unavailable', 'unsupported'],
  ] as const)('maps %s to %s', async (availability, status) => {
    installFakeModel({ availability });
    await expect(refreshLocalAi()).resolves.toBe(status);
    expect(useLocalAiStore.getState().status).toBe(status);
  });

  it('is unsupported when the browser has no LanguageModel', async () => {
    await expect(refreshLocalAi()).resolves.toBe('unsupported');
  });
});

describe('downloadLocalAi', () => {
  it('tracks download progress and ends ready once the model reports available', async () => {
    const fake = installFakeModel({ availability: 'downloadable' });
    await refreshLocalAi();
    const seen: (number | null)[] = [];
    const stop = useLocalAiStore.subscribe((state) => seen.push(state.progress));
    fake.api.availability = async () => 'available';
    await downloadLocalAi();
    stop();
    expect(seen).toContain(0.25);
    expect(seen).toContain(1);
    expect(useLocalAiStore.getState().status).toBe('ready');
    expect(fake.destroyed).toBe(1);
  });

  it('keeps the setup state and shows a plain message when the download fails', async () => {
    const fake = installFakeModel({ availability: 'downloadable' });
    fake.api.create = async () => {
      throw Object.assign(new Error('offline'), { name: 'NetworkError' });
    };
    await refreshLocalAi();
    await downloadLocalAi();
    const { status, error } = useLocalAiStore.getState();
    expect(status).toBe('needs-download');
    expect(error).toMatch(/download failed/i);
  });
});

describe('ensureLocalAiReady', () => {
  it('passes when ready', async () => {
    installFakeModel();
    await expect(ensureLocalAiReady()).resolves.toBeUndefined();
    expect(useLocalAiStore.getState().setupOpen).toBe(false);
  });

  it('opens the setup dialog and throws a needs-download error before the download', async () => {
    installFakeModel({ availability: 'downloadable' });
    const error = await ensureLocalAiReady().catch((caught: unknown) => caught);
    expect(isLocalAiError(error, LOCAL_AI_ERROR.needsDownload)).toBe(true);
    expect(useLocalAiStore.getState().setupOpen).toBe(true);
  });

  it('throws an unsupported error when the device cannot run the model', async () => {
    installFakeModel({ availability: 'unavailable' });
    const error = await ensureLocalAiReady().catch((caught: unknown) => caught);
    expect(isLocalAiError(error, LOCAL_AI_ERROR.unsupported)).toBe(true);
  });
});
