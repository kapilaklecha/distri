import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles } from './lib/files.mjs';

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

export function discoverTests(rootDirectory) {
  return walkFiles(path.join(rootDirectory, 'quality', 'tests'))
    .filter((file) => file.endsWith('.test.mjs'))
    .sort();
}

if (isMain) {
  const files = discoverTests(process.cwd());

  if (files.length === 0) {
    console.error('Test runner failed: no test files discovered');
    process.exit(1);
  }

  const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });

  if (result.error || result.status !== 0) {
    console.error('Test runner failed');
    process.exit(1);
  }

  console.log(`Test runner passed: ${files.length} test file(s) discovered`);
}
