const listeners = new Set<() => void>();

export const onLocalChange = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const notifyLocalChange = (): void => {
  listeners.forEach((listener) => listener());
};
