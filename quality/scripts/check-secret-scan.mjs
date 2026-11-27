import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles, rel } from './lib/files.mjs';

const root = process.cwd();
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const patterns = [
  ['aws-access-key', /\bAKIA[0-9A-Z]{16}\b/],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{20,}\b/],
  ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/]
];

export function findSecrets(rootDirectory) {
  const issues = [];
  const files = walkFiles(rootDirectory).filter((file) => {
    const relative = rel(rootDirectory, file);
    return /\.(md|json|mjs|js|cjs|ts|tsx|yml|yaml|env|txt)$/.test(relative)
      && !relative.startsWith('.git/')
      && !relative.startsWith('node_modules/')
      && !relative.endsWith('/pnpm-lock.yaml');
  });

  for (const file of files) {
    const relative = rel(rootDirectory, file);
    const text = fs.readFileSync(file, 'utf8');

    for (const [id, pattern] of patterns) {
      if (pattern.test(text)) {
        issues.push(`${relative}: possible ${id}`);
      }
    }
  }

  return { files, issues };
}

if (isMain) {
  const { files, issues } = findSecrets(root);

  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(`FAIL: ${issue}`);
    }
    console.error(`Secret scan failed: ${issues.length} possible secret(s)`);
    process.exit(1);
  }

  console.log(`Secret scan passed: ${files.length} file(s) scanned`);
}
