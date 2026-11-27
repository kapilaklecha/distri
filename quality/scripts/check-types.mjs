import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { walkFiles, rel } from './lib/files.mjs';

const root = process.cwd();
const sources = walkFiles(root).filter((file) => {
  const relative = rel(root, file);
  return /\.(ts|tsx)$/.test(relative) && !relative.includes('__fixtures__') && !relative.startsWith('quality/architecture/fixtures/');
});

if (sources.length === 0) {
  console.log('Type check SKIP: no TypeScript source files');
  process.exit(2);
}

const binary = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'tsc.cmd' : 'tsc');

if (!fs.existsSync(binary)) {
  console.error(`Type check FAIL: ${sources.length} TypeScript source file(s) exist but tsc is not installed`);
  process.exit(1);
}

try {
  execFileSync(binary, ['-p', 'tsconfig.base.json'], { cwd: root, stdio: 'inherit' });
  console.log(`Type check passed: ${sources.length} source file(s)`);
} catch {
  console.error('Type check failed');
  process.exit(1);
}
