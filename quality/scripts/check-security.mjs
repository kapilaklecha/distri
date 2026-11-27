import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

if (isMain) {
  const result = spawnSync(pnpm, ['audit', '--audit-level', 'high'], {
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  if (result.error || result.status !== 0) {
    console.error('Security check failed: pnpm audit reported a problem');
    process.exit(1);
  }

  console.log('Security check passed: pnpm audit found no high or critical advisories');
}
