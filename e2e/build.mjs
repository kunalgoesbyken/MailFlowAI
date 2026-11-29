import { spawnSync } from 'node:child_process';
import { loadEnvFile } from 'node:process';

loadEnvFile(new URL('./e2e.env', import.meta.url));

const { status } = spawnSync('npx', ['next', 'build'], { stdio: 'inherit', shell: true });
process.exit(status ?? 1);
