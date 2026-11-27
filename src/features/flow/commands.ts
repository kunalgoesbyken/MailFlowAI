export type Command = {
  id: string;
  title: string;
  group: string;
  keywords?: string[];
  shortcut?: string;
  isAvailable?: () => boolean;
  run: () => void | Command[] | Promise<void | Command[]>;
};

const registry = new Map<string, Command>();
const listeners = new Set<() => void>();
let snapshot: Command[] = [];

const publish = () => {
  snapshot = [...registry.values()];
  listeners.forEach((listener) => listener());
};

export const registerCommand = (command: Command): (() => void) => {
  registry.set(command.id, command);
  publish();
  return () => {
    if (registry.get(command.id) === command) {
      registry.delete(command.id);
      publish();
    }
  };
};

export const registerCommands = (commands: Command[]): (() => void) => {
  const unregisters = commands.map(registerCommand);
  return () => unregisters.forEach((unregister) => unregister());
};

export const getCommands = (): Command[] => snapshot;

export const subscribeCommands = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
