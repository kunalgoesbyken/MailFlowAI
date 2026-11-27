import { describe, expect, it, vi } from 'vitest';
import type { GmailLabel, LabelMethods } from '@/services/gmail/labels';
import { createLabelService, type LabelIndex } from './label-service';

const setup = (labels: GmailLabel[], overrides: Partial<LabelMethods> = {}) => {
  const methods: LabelMethods = {
    listLabels: vi.fn(async () => labels),
    createLabel: vi.fn(async (name: string) => {
      const label = { id: `new-${name}`, name };
      labels.push(label);
      return label;
    }),
    updateLabel: vi.fn(async (id: string, name: string) => ({ id, name })),
    deleteLabel: vi.fn(async () => undefined),
    batchModifyMessages: vi.fn(async () => undefined),
    ...overrides,
  };
  const seen: LabelIndex[] = [];
  const service = createLabelService(async () => methods, (index) => seen.push(index));
  return { methods, service, seen };
};

describe('createLabelService', () => {
  it('indexes only MailFlow labels and loads them once', async () => {
    const { service, methods } = setup([
      { id: 'a', name: 'MailFlow/Receipt' },
      { id: 'b', name: 'Receipt' },
      { id: 'c', name: 'INBOX' },
    ]);
    expect(Object.fromEntries(await service.load())).toEqual({ a: 'receipt' });
    await service.load();
    expect(methods.listLabels).toHaveBeenCalledTimes(1);
  });

  it('shares one request between concurrent loads', async () => {
    const { service, methods } = setup([]);
    await Promise.all([service.load(), service.load(), service.load()]);
    expect(methods.listLabels).toHaveBeenCalledTimes(1);
  });

  it('moves messages to the category label and removes every other category label', async () => {
    const { service, methods } = setup([
      { id: 'recv', name: 'MailFlow/Receipt' },
      { id: 'promo', name: 'MailFlow/Promo' },
    ]);
    const result = await service.assign(['m1', 'm2'], 'receipt');
    expect(result).toEqual({ added: 'recv', removed: ['promo'] });
    expect(methods.batchModifyMessages).toHaveBeenCalledWith(['m1', 'm2'], ['recv'], ['promo']);
    expect(methods.createLabel).not.toHaveBeenCalled();
  });

  it('creates a missing label and remembers it', async () => {
    const { service, methods } = setup([]);
    const first = await service.assign(['m1'], 'promo');
    expect(first.added).toBe('new-MailFlow/Promo');
    await service.assign(['m2'], 'promo');
    expect(methods.createLabel).toHaveBeenCalledTimes(1);
  });

  it('recovers when another tab created the label first', async () => {
    const labels: GmailLabel[] = [];
    const { service } = setup(labels, {
      createLabel: vi.fn(async () => {
        labels.push({ id: 'raced', name: 'MailFlow/Promo' });
        throw new Error('Label name exists');
      }),
    });
    expect((await service.assign(['m1'], 'promo')).added).toBe('raced');
  });

  it('rethrows when creation fails and the label still does not exist', async () => {
    const { service } = setup([], {
      createLabel: vi.fn(async () => {
        throw new Error('quota');
      }),
    });
    await expect(service.assign(['m1'], 'promo')).rejects.toThrow('quota');
  });

  it('forgets its cache when a batch update fails so the next call re-reads Gmail', async () => {
    const { service, methods } = setup([{ id: 'a', name: 'MailFlow/Receipt' }], {
      batchModifyMessages: vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined),
    });
    await expect(service.assign(['m1'], 'receipt')).rejects.toThrow('boom');
    await service.assign(['m1'], 'receipt');
    expect(methods.listLabels).toHaveBeenCalledTimes(2);
  });

  it('reset clears the index and notifies listeners', async () => {
    const { service, seen } = setup([{ id: 'a', name: 'MailFlow/Receipt' }]);
    await service.load();
    service.reset();
    expect(seen[seen.length - 1].size).toBe(0);
  });
});
