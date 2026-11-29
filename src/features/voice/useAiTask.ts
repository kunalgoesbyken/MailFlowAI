import { useCallback, useEffect, useRef, useState } from 'react';
import { describeAiError } from '@/lib/ai-error-message';

type TaskState = { isLoading: boolean; error: string | null };

const IDLE: TaskState = { isLoading: false, error: null };

export const useAiTask = <Args extends unknown[], Result>(
  task: (signal: AbortSignal, ...args: Args) => Promise<Result>
) => {
  const [state, setState] = useState<TaskState>(IDLE);
  const controllerRef = useRef<AbortController | null>(null);
  const taskRef = useRef(task);
  taskRef.current = task;

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState(IDLE);
  }, []);

  const run = useCallback(async (...args: Args): Promise<Result | undefined> => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ isLoading: true, error: null });

    try {
      const result = await taskRef.current(controller.signal, ...args);
      if (controller.signal.aborted) return undefined;
      setState(IDLE);
      return result;
    } catch (error) {
      if (controller.signal.aborted) return undefined;
      setState({ isLoading: false, error: describeAiError(error) });
      return undefined;
    }
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { run, cancel, ...state };
};
