import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles, rel } from './lib/files.mjs';

const root = process.cwd();
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

export function findLintIssues(rootDirectory) {
  const issues = [];
  const files = walkFiles(rootDirectory).filter((file) => {
    const relative = rel(rootDirectory, file);
    return /\.(mjs|js|cjs|ts|tsx)$/.test(relative)
      && !relative.startsWith('.git/')
      && !relative.startsWith('node_modules/')
      && !relative.includes('/__fixtures__/')
      && !relative.includes('/fixtures/');
  });

  for (const file of files) {
    const relative = rel(rootDirectory, file);
    const text = fs.readFileSync(file, 'utf8');

    if (/^\s*debugger\s*;?\s*$/m.test(text)) {
      issues.push(`${relative}: debugger statement is not allowed`);
    }

    if (/(?:\/\/\s*|\/\*\s*)\s*@ts-(?:ignore|nocheck)/.test(text) && !relative.startsWith('quality/tests/')) {
      issues.push(`${relative}: TypeScript suppression comment is not allowed outside tests`);
    }

    if (/\.(mjs|js|cjs)$/.test(relative)) {
      const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      if (result.status !== 0) {
        issues.push(`${relative}: syntax error — ${result.stderr.trim()}`);
      }
    }
  }

  const hasTypeScript = files.some((file) => /\.(ts|tsx)$/.test(file));
  const hasEslint = fs.existsSync(path.join(rootDirectory, 'node_modules', 'eslint'));

  if (hasTypeScript && !hasEslint) {
    issues.push('TypeScript sources exist but eslint is not installed');
  }

  return { files, issues };
}

if (isMain) {
  const { files, issues } = findLintIssues(root);

  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(`FAIL: ${issue}`);
    }
    console.error(`Lint check failed: ${issueCount(issues)} issue(s)`);
    process.exit(1);
  }

  console.log(`Lint check passed: ${files.length} file(s)`);
}

function issueCount(issues) {
  return issues.length;
}
