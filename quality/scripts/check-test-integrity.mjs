import fs from 'node:fs';
import path from 'node:path';
import { walkFiles, rel } from './lib/files.mjs';

const root = process.cwd();
const patterns = [
  /\.(skip|only)\s*\(/,
  /\b(xit|xdescribe|fit|fdescribe)\s*\(/,
  /@ts-ignore/,
  /@ts-nocheck/
];

const files = walkFiles(root).filter((file) => {
  const relative = rel(root, file);
  return /\.test\.[cm]?[jt]s$/.test(relative) || /(^|\/)tests\//.test(relative);
}).filter((file) => /\.(mjs|js|ts|tsx)$/.test(file));

let failures = 0;

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');

  for (const pattern of patterns) {
    if (pattern.test(text)) {
      console.error(`Test integrity violation: ${rel(root, file)} matches ${pattern}`);
      failures += 1;
    }
  }
}

if (failures > 0) {
  console.error(`Test integrity check failed: ${failures} issue(s)`);
  process.exit(1);
}

console.log(`Test integrity check passed: ${files.length} file(s)`);
