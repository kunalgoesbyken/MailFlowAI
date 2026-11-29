import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SOURCE_DIRS = ['app', 'src', 'evals'];
const ROOT_FILES = ['next.config.ts'];
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.mjs', '.js']);
const PLATFORM_VARS = new Set(['NODE_ENV', 'VERCEL']);
const ENV_READ = /process\.env\.([A-Z0-9_]+)/g;
const SCAN_TIMEOUT_MS = 30_000;

const sourceFiles = (): string[] => [
  ...ROOT_FILES,
  ...SOURCE_DIRS.flatMap((dir) =>
    readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' })
      .filter((file) => SOURCE_EXTENSIONS.has(path.extname(file)) && !file.includes('.test.'))
      .map((file) => path.join(dir, file))
  ),
];

const envVarsReadByCode = (): Set<string> =>
  new Set(
    sourceFiles().flatMap((file) =>
      Array.from(readFileSync(path.join(ROOT, file), 'utf8').matchAll(ENV_READ), (match) => match[1])
    )
  );

const documentedVars = (): Set<string> =>
  new Set(
    readFileSync(path.join(ROOT, '.env.example'), 'utf8')
      .split('\n')
      .filter((line) => line.includes('='))
      .map((line) => line.replace(/^#\s*/, '').split('=')[0].trim())
  );

describe('.env.example', () => {
  it('lists every environment variable the code reads', () => {
    const documented = documentedVars();
    const missing = [...envVarsReadByCode()].filter((name) => !PLATFORM_VARS.has(name) && !documented.has(name));
    expect(missing).toEqual([]);
  }, SCAN_TIMEOUT_MS);
});
