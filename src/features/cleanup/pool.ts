export const runPool = async <T>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<void>,
  signal?: AbortSignal
): Promise<void> => {
  let next = 0;

  const worker = async (): Promise<void> => {
    while (next < items.length && !signal?.aborted) {
      await task(items[next++]);
    }
  };

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
};
