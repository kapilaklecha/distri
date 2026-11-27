import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validateRegistry } from './lib/registry.mjs';

const root = process.cwd();
const defaultFile = path.join(root, 'project/tracking/feature-registry.json');
const file = process.argv[2] ?? defaultFile;

let registryText;
let data;
try {
  registryText = fs.readFileSync(file, 'utf8');
  data = JSON.parse(registryText);
} catch (error) {
  console.error(`Registry parse failed: ${error.message}`);
  process.exit(1);
}

const issues = validateRegistry(data);

if (issues.length > 0) {
  for (const issue of issues) {
    console.error(`FAIL: ${issue}`);
  }
  console.error(`Registry invalid: ${issues.length} issue(s)`);
  process.exit(1);
}

if (path.resolve(file) === path.resolve(defaultFile)) {
  const reportPath = path.join(root, 'quality/reports/PROGRESS.md');
  const expected = `- Last registry update: ${data.updatedAt}`;
  const expectedHash = `- Registry integrity: ${crypto.createHash('sha256').update(registryText).digest('hex')}`;
  const report = fs.readFileSync(reportPath, 'utf8');
  if (!report.includes(expected) || !report.includes(expectedHash)) {
    console.error(`Progress report is stale: expected ${expected} and ${expectedHash}`);
    process.exit(1);
  }
}

console.log(`Registry valid: ${data.items.length} item(s)`);
