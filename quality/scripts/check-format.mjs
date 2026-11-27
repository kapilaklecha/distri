import fs from 'node:fs';
import path from 'node:path';
import { walkFiles, rel } from './lib/files.mjs';

const root = process.cwd();
const extensions = new Set(['.md', '.json', '.mjs', '.js', '.ts', '.tsx', '.yml', '.yaml', '.txt']);
const basenames = new Set(['.gitignore', '.env.example']);
const baselineExclusions = new Set([
  'ClipForge_Code_Quality_System_Bootstrap (1).md',
  'ClipForge_Factory_AI_Agent_Backlog.md',
  'ClipForge_Factory_Implementation_Spec_Architecture_Review.md',
  'ClipForge_Factory_LLD_v2.md',
  'ClipForge_Factory_LLD_v3_AI_Agent_Ready.md'
]);

const files = walkFiles(root).filter((file) => {
  if (baselineExclusions.has(path.basename(file))) {
    return false;
  }
  const relative = rel(root, file);
  if (relative.startsWith('.git/')) {
    return false;
  }
  if (path.basename(file) === '.gitkeep') {
    return false;
  }
  return extensions.has(path.extname(file)) || basenames.has(path.basename(file));
});

let failures = 0;

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n');

  lines.forEach((line, index) => {
    if (/[ \t]+$/.test(line)) {
      console.error(`Trailing whitespace: ${rel(root, file)}:${index + 1}`);
      failures += 1;
    }
  });

  if (text.includes('\r\n')) {
    console.error(`CRLF line ending: ${rel(root, file)}`);
    failures += 1;
  }

  if (text.length > 0 && !text.endsWith('\n')) {
    console.error(`Missing final newline: ${rel(root, file)}`);
    failures += 1;
  }
}

if (failures > 0) {
  console.error(`Format check failed: ${failures} issue(s)`);
  process.exit(1);
}

console.log(`Format check passed: ${files.length} file(s)`);
