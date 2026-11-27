import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const protectedPaths = [
  '.github/',
  '.cursor/',
  '.agents/',
  'CLAUDE.md',
  'quality/',
  'AGENTS.md',
  'project/tracking/',
  'tsconfig.base.json',
  'package.json',
  'pnpm-lock.yaml'
];

if (!fs.existsSync(path.join(root, '.git'))) {
  console.log('Policy change check SKIP: no Git repository');
  process.exit(0);
}

const base = process.env.GITHUB_BASE_REF;
const args = base ? ['diff', '--name-only', `origin/${base}...HEAD`] : ['diff', '--name-only', 'HEAD'];

let output;
try {
  output = execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
} catch {
  console.log('Policy change check SKIP: no comparable Git history');
  process.exit(0);
}

const changed = output.split('\n').map((line) => line.trim()).filter(Boolean);
const protectedChanges = changed.filter((file) => protectedPaths.some((prefix) => file === prefix.replace(/\/$/, '') || file.startsWith(prefix)));

if (protectedChanges.length > 0) {
  console.log('Policy change check: independent review required');
  for (const file of protectedChanges) {
    console.log(`Protected file changed: ${file}`);
  }
} else {
  console.log('Policy change check passed: no protected files changed');
}
