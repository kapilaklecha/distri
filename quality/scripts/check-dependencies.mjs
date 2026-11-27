import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

if (isMain) {
  const lockfile = path.join(process.cwd(), 'pnpm-lock.yaml');

  if (!fs.existsSync(lockfile)) {
    console.error('Dependency check failed: pnpm-lock.yaml is missing');
    process.exit(1);
  }

  const result = spawnSync(pnpm, ['install', '--frozen-lockfile', '--lockfile-only', '--ignore-scripts'], {
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  if (result.error || result.status !== 0) {
    console.error('Dependency check failed: pnpm install --frozen-lockfile reported a problem');
    process.exit(1);
  }

  console.log('Dependency check passed: lockfile is usable with pnpm install --frozen-lockfile');
}
