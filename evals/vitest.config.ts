import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const EVAL_TIMEOUT_MS = 15 * 60_000;

export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  resolve: {
    alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['evals/**/*.eval.ts'],
    testTimeout: EVAL_TIMEOUT_MS,
  },
});
