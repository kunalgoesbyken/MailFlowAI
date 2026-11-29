import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ENV_EXAMPLE = '.env.example';
const COMMENT = '#';
const ASSIGN = '=';

export const readEnvTemplate = async (): Promise<string> => {
  const text = await readFile(path.join(process.cwd(), ENV_EXAMPLE), 'utf8');
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith(COMMENT))
    .map((line) => `${line.split(ASSIGN)[0]}${ASSIGN}`)
    .join('\n');
};
