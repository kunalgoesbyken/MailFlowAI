import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import base from '../vitest.config';

const EVAL_TIMEOUT_MS = 15 * 60_000;

export default defineConfig({
  ...base,
  root: fileURLToPath(new URL('..', import.meta.url)),
  test: {
    ...base.test,
    include: ['evals/**/*.eval.ts'],
    testTimeout: EVAL_TIMEOUT_MS,
  },
});
