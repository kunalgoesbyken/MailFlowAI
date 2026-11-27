import { describe, expect, it, vi } from 'vitest';
import { getCommands, registerCommand, registerCommands, subscribeCommands, type Command } from './commands';

const command = (id: string): Command => ({ id, title: id, group: 'test', run: () => undefined });

const ids = () => getCommands().map((entry) => entry.id);

describe('command registry', () => {
  it('registers, lists and unregisters commands', () => {
    const unregister = registerCommands([command('reg-a'), command('reg-b')]);
    expect(ids()).toEqual(expect.arrayContaining(['reg-a', 'reg-b']));
    unregister();
    expect(ids()).not.toContain('reg-a');
    expect(ids()).not.toContain('reg-b');
  });

  it('notifies subscribers on every change and stops after unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCommands(listener);
    const unregister = registerCommand(command('notify'));
    unregister();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    registerCommand(command('quiet'))();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('keeps the newest registration when an id is reused and ignores stale unregister calls', () => {
    const first = command('dup');
    const second = { ...command('dup'), title: 'second' };
    const unregisterFirst = registerCommand(first);
    const unregisterSecond = registerCommand(second);
    expect(getCommands().find((entry) => entry.id === 'dup')?.title).toBe('second');
    unregisterFirst();
    expect(ids()).toContain('dup');
    unregisterSecond();
    expect(ids()).not.toContain('dup');
  });

  it('returns a new array snapshot after each change so React can detect it', () => {
    const before = getCommands();
    const unregister = registerCommand(command('snap'));
    expect(getCommands()).not.toBe(before);
    expect(before.some((entry) => entry.id === 'snap')).toBe(false);
    unregister();
  });
});
