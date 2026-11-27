import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles, rel } from './lib/files.mjs';

const RULES = [
  {
    id: 'domain-no-frameworks',
    from: /(^|\/)packages\/domain\//,
    specifier: /^(?:@nestjs\/|@prisma\/|bullmq$|ffmpeg$|@app\/infrastructure)/,
    message: 'domain code must not import framework or infrastructure packages'
  },
  {
    id: 'domain-no-provider-sdk',
    from: /(^|\/)packages\/domain\//,
    specifier: /(?:youtube|twitch|instagram|kick|googleapis|tiktok)/i,
    message: 'domain code must not import provider SDK modules'
  },
  {
    id: 'application-no-direct-repositories',
    from: /(^|\/)packages\/application\//,
    specifier: /infrastructure\/repositories\//,
    message: 'application code must not import infrastructure repositories directly'
  }
];

const IMPORT_FORMS = [
  /\bfrom\s*['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\bimport\s*['"]([^'"]+)['"]/g,
  /\bexport\s*\{[^}]*\}\s*from\s*['"]([^'"]+)['"]/g
];

function findSpecifiers(text) {
  const stripped = text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const specifiers = [];

  for (const form of IMPORT_FORMS) {
    for (const match of stripped.matchAll(form)) {
      specifiers.push(match[1]);
    }
  }

  return specifiers;
}

export function findArchitectureViolations(files, root) {
  const issues = [];

  for (const file of files) {
    const relative = rel(root, file);

    if (!/\.(ts|tsx)$/.test(relative)) {
      continue;
    }

    const specifiers = findSpecifiers(fs.readFileSync(file, 'utf8'));

    for (const rule of RULES) {
      if (rule.from.test(relative) && specifiers.some((specifier) => rule.specifier.test(specifier))) {
        issues.push(`${relative}: ${rule.id} — ${rule.message}`);
      }
    }
  }

  return issues;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const root = process.cwd();
  const sourceRoots = ['apps', 'workers', 'packages', 'local-agent'];
  const files = sourceRoots
    .flatMap((directory) => walkFiles(path.join(root, directory)))
    .filter((file) => {
      const relative = rel(root, file);
      return /\.(ts|tsx)$/.test(relative) && !relative.includes('__fixtures__');
    });

  if (files.length === 0) {
    console.log('Architecture check SKIP: no TypeScript source files');
    process.exit(2);
  }

  const issues = findArchitectureViolations(files, root);

  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(`FAIL: ${issue}`);
    }
    console.error(`Architecture check failed: ${issues.length} violation(s)`);
    process.exit(1);
  }

  console.log(`Architecture check passed: ${files.length} source file(s) scanned`);
}
