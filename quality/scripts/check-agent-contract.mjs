import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AGENT_CONTRACT_FILES = [
  'AGENTS.md',
  '.agents/PROCESS.md',
  '.agents/CODEBASE_MAP.md',
  '.agents/CONVENTIONS.md',
  '.agents/HANDOFF.md',
  '.agents/README.md',
  'CLAUDE.md',
  '.github/copilot-instructions.md',
  '.cursor/rules/agent.mdc',
  'project/tracking/feature-registry.json',
  'project/tracking/ledger.json',
  'project/tracking/README.md',
  'quality/reports/PROGRESS.md',
  'quality/scripts/agent-context.mjs',
  'quality/scripts/check-agent-contract.mjs',
  'quality/scripts/lib/tracking-ledger.mjs',
  'quality/scripts/check-tracking-integrity.mjs',
  'quality/scripts/tracking-init.mjs',
  'quality/scripts/tracking-create.mjs',
  'quality/scripts/tracking-transition.mjs',
  'quality/scripts/tracking-update.mjs',
  'quality/scripts/tracking-recover.mjs',
  'quality/tests/agent-contract.test.mjs',
  'quality/tests/tracking-ledger.test.mjs',
  'package.json'
];

const REQUIRED_PHRASES = {
  'AGENTS.md': [
    '.agents/PROCESS.md',
    '.agents/CODEBASE_MAP.md',
    '.agents/HANDOFF.md',
    'pnpm run agent:context',
    'pnpm run check:tracking',
    'pnpm run verify',
    'pnpm run progress',
    'feature-registry.json',
    'READY'
  ],
  '.agents/PROCESS.md': [
    'pnpm run agent:context',
    'pnpm run check:tracking',
    'pnpm run check:registry',
    'pnpm run tracking:create',
    'pnpm run tracking:transition',
    'pnpm run tracking:update',
    'pnpm run progress',
    'pnpm run verify',
    'sprint',
    'milestone',
    'IN_PROGRESS',
    'REVIEW'
  ],
  '.agents/CODEBASE_MAP.md': [
    'apps/web/',
    'apps/api/',
    'workers/media/',
    'workers/publishing/',
    'workers/reconciliation/',
    'workers/source-analysis/',
    'packages/domain/',
    'packages/application/',
    'packages/infrastructure/',
    'packages/contracts/',
    'local-agent/',
    'quality/',
    'project/tracking/'
  ],
  '.agents/CONVENTIONS.md': [
    'pnpm',
    '@ts-ignore',
    'Do not add a new dependency',
    'registry',
    'ledger.json',
    'pnpm run tracking:create',
    'pnpm run tracking:transition',
    'pnpm run tracking:update',
    'pnpm run tracking:recover',
    'generated files'
  ],
  '.agents/HANDOFF.md': [
    'pnpm run agent:context',
    'pnpm run tracking:create',
    'pnpm run tracking:transition',
    'pnpm run tracking:update',
    'pnpm run check:tracking',
    'pnpm run check:registry',
    'pnpm run verify',
    'pnpm run progress'
  ],
  'project/tracking/README.md': [
    'Do not hand-edit',
    'pnpm run tracking:create',
    'pnpm run tracking:transition',
    'pnpm run tracking:update',
    'pnpm run tracking:recover',
    'pnpm run check:tracking'
  ],
  'CLAUDE.md': ['AGENTS.md', '.agents/PROCESS.md', 'pnpm run agent:context'],
  '.github/copilot-instructions.md': ['AGENTS.md', '.agents/PROCESS.md', 'pnpm run agent:context'],
  '.cursor/rules/agent.mdc': ['AGENTS.md', '.agents/PROCESS.md', 'pnpm run agent:context']
};

export const AGENT_CONTRACT_SCRIPT_TARGETS = {
  verify: 'node quality/scripts/verify.mjs',
  'check:registry': 'node quality/scripts/check-registry.mjs',
  progress: 'node quality/scripts/report-progress.mjs',
  test: 'node quality/scripts/run-tests.mjs',
  'agent:context': 'node quality/scripts/agent-context.mjs',
  'check:agent-contract': 'node quality/scripts/check-agent-contract.mjs',
  'check:tracking': 'node quality/scripts/check-tracking-integrity.mjs',
  'tracking:init': 'node quality/scripts/tracking-init.mjs',
  'tracking:create': 'node quality/scripts/tracking-create.mjs',
  'tracking:transition': 'node quality/scripts/tracking-transition.mjs',
  'tracking:update': 'node quality/scripts/tracking-update.mjs',
  'tracking:recover': 'node quality/scripts/tracking-recover.mjs'
};

const STALE_FILES = [
  'project/tracking/feature-registry.yaml',
  'project/tracking/feature-registry.yml',
  'project/tracking/templates/feature.yaml'
];

export function validateAgentContract(root = process.cwd()) {
  const issues = [];

  for (const file of AGENT_CONTRACT_FILES) {
    if (!fs.existsSync(path.join(root, file))) {
      issues.push(`missing agent contract file: ${file}`);
    }
  }

  for (const [file, phrases] of Object.entries(REQUIRED_PHRASES)) {
    const fullPath = path.join(root, file);
    if (!fs.existsSync(fullPath)) {
      issues.push(`${file} is missing required phrase target`);
      continue;
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    for (const phrase of phrases) {
      if (!content.includes(phrase)) {
        issues.push(`${file} is missing required phrase: ${phrase}`);
      }
    }
  }

  const packagePath = path.join(root, 'package.json');
  if (!fs.existsSync(packagePath)) {
    issues.push('missing agent contract file: package.json');
  } else {
    const packageData = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const scripts = packageData.scripts && typeof packageData.scripts === 'object' ? packageData.scripts : {};
    for (const [script, target] of Object.entries(AGENT_CONTRACT_SCRIPT_TARGETS)) {
      if (!scripts[script]) {
        issues.push(`package.json is missing required script: ${script}`);
      } else if (scripts[script] !== target) {
        issues.push(`package.json script ${script} must target ${target}`);
      }
    }
  }

  for (const file of STALE_FILES) {
    if (fs.existsSync(path.join(root, file))) {
      issues.push(`stale agent contract file exists: ${file}`);
    }
  }

  return issues;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const issues = validateAgentContract();
  if (issues.length > 0) {
    console.error(`Agent contract check failed: ${issues.length} issue(s)`);
    for (const issue of issues) {
      console.error(issue);
    }
    process.exit(1);
  }

  console.log(`Agent contract check passed: ${AGENT_CONTRACT_FILES.length} file(s), ${Object.keys(AGENT_CONTRACT_SCRIPT_TARGETS).length} script(s)`);
}
