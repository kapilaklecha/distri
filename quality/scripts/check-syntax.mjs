import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { walkFiles, rel } from './lib/files.mjs';

const root = process.cwd();
const files = walkFiles(path.join(root, 'quality')).filter((file) => file.endsWith('.mjs'));
let failures = 0;

for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (error) {
    console.error(`Syntax error: ${rel(root, file)}`);
    console.error(error.stderr?.toString() ?? error.message);
    failures += 1;
  }
}

if (failures > 0) {
  console.error(`Syntax check failed: ${failures} file(s)`);
  process.exit(1);
}

console.log(`Syntax check passed: ${files.length} file(s)`);
