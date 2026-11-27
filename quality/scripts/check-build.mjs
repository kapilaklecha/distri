import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { walkFiles, rel } from './lib/files.mjs';

const root = process.cwd();
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

if (isMain) {
  const manifests = walkFiles(root).filter((file) => (
    path.basename(file) === 'package.json'
    && rel(root, file) !== 'package.json'
    && !rel(root, file).startsWith('node_modules/')
  ));
  const targets = [];

  for (const manifest of manifests) {
    const data = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    if (data.scripts && typeof data.scripts.build === 'string') {
      targets.push(path.dirname(manifest));
    }
  }

  if (targets.length === 0) {
    console.log('Build check SKIP: no application build targets');
    process.exit(2);
  }

  if (!fs.existsSync(path.join(root, 'turbo.json'))) {
    console.error('Build check failed: turbo.json is missing');
    process.exit(1);
  }

  const result = spawnSync(pnpm, ['run', 'build'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  if (result.error || result.status !== 0) {
    console.error('Build check failed: turbo run build reported a problem');
    process.exit(1);
  }

  console.log(`Build check passed: ${targets.length} target(s) through Turborepo`);
}
