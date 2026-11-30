import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { LOCAL_AI_ERROR, isLocalAiError } from './errors';
import { installFakeModel, removeFakeModel } from './fake-language-model';
import { useLocalAiStore } from './store';
import { callAi, type AiTask } from './task';

const hoisted = vi.hoisted(() => ({ aiPost: vi.fn(), isDemoMode: vi.fn() }));

vi.mock('@/lib/ai-client', () => ({ aiPost: hoisted.aiPost }));
vi.mock('@/features/demo/is-demo', () => ({ isDemoMode: hoisted.isDemoMode }));

const response = z.object({ answer: z.string() });

const local = vi.fn(async () => ({ answer: 'from device' }));

const typedOnly: AiTask<{ text: string; secret: string }, { answer: string }> = {
  path: '/api/ai/typed',
  response,
  local,
  serverBody: ({ text }) => ({ text }),
};

const mailTask: AiTask<{ text: string }, { answer: string }> = { path: '/api/ai/mail', response, local };

beforeEach(() => {
  hoisted.aiPost.mockReset().mockResolvedValue({ answer: 'from server' });
  hoisted.isDemoMode.mockReset().mockReturnValue(false);
  local.mockClear();
  useLocalAiStore.setState({ status: 'checking', progress: null, error: null, setupOpen: false });
});

afterEach(removeFakeModel);

describe('callAi', () => {
  it('sends everything to the server in demo mode and never looks at the device model', async () => {
    hoisted.isDemoMode.mockReturnValue(true);
    installFakeModel({ availability: 'available' });
    await expect(callAi(typedOnly, { text: 'hi', secret: 's' })).resolves.toEqual({ answer: 'from server' });
    expect(hoisted.aiPost).toHaveBeenCalledWith('/api/ai/typed', { text: 'hi', secret: 's' }, undefined, response, undefined);
    expect(local).not.toHaveBeenCalled();
    expect(useLocalAiStore.getState().status).toBe('checking');
  });

  it('runs on the device and sends nothing to the server when the model is ready', async () => {
    installFakeModel({ availability: 'available' });
    await expect(callAi(mailTask, { text: 'mail' })).resolves.toEqual({ answer: 'from device' });
    expect(hoisted.aiPost).not.toHaveBeenCalled();
  });

  it('never falls back to the server for mail content when the device is unsupported', async () => {
    installFakeModel({ availability: 'unavailable' });
    const error = await callAi(mailTask, { text: 'mail' }).catch((caught: unknown) => caught);
    expect(isLocalAiError(error, LOCAL_AI_ERROR.unsupported)).toBe(true);
    expect(hoisted.aiPost).not.toHaveBeenCalled();
    expect(local).not.toHaveBeenCalled();
  });

  it('asks for the download before running when the model is not downloaded, and does not touch the server', async () => {
    installFakeModel({ availability: 'downloadable' });
    const error = await callAi(mailTask, { text: 'mail' }).catch((caught: unknown) => caught);
    expect(isLocalAiError(error, LOCAL_AI_ERROR.needsDownload)).toBe(true);
    expect(useLocalAiStore.getState().setupOpen).toBe(true);
    expect(hoisted.aiPost).not.toHaveBeenCalled();
  });

  it('lets typed-text tasks fall back to the server with only the allowed fields', async () => {
    installFakeModel({ availability: 'unavailable' });
    await expect(callAi(typedOnly, { text: 'invoices', secret: 'label names' })).resolves.toEqual({ answer: 'from server' });
    expect(hoisted.aiPost).toHaveBeenCalledWith('/api/ai/typed', { text: 'invoices' }, undefined, response, undefined);
  });

  it('prefers the device for typed-text tasks when it is ready', async () => {
    installFakeModel({ availability: 'available' });
    await callAi(typedOnly, { text: 'invoices', secret: 'x' });
    expect(local).toHaveBeenCalledOnce();
    expect(hoisted.aiPost).not.toHaveBeenCalled();
  });
});
