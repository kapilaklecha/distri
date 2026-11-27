import fs from 'node:fs';
import path from 'node:path';
import { selectNextWork } from './lib/registry.mjs';

const root = process.cwd();
const registryPath = path.join(root, 'project/tracking/feature-registry.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const milestoneById = new Map(registry.milestones.map((milestone) => [milestone.id, milestone]));
const activeSprints = registry.sprints.filter((sprint) => sprint.status === 'ACTIVE');
const ready = selectNextWork(registry);

const lines = [
  '# Agent context',
  '',
  '## Required reading',
  '',
  '1. `AGENTS.md`',
  '2. `.agents/PROCESS.md`',
  '3. `.agents/CODEBASE_MAP.md`',
  '4. `.agents/CONVENTIONS.md`',
  '5. `.agents/HANDOFF.md`',
  '6. `project/tracking/feature-registry.json`',
  '7. `quality/reports/PROGRESS.md`',
  '8. `quality/architecture/RULES.md`',
  '9. `docs/adr/README.md`',
  '10. `quality/POLICY.md`',
  '',
  '## Canonical rules',
  '',
  '- The registry is the only progress source of truth.',
  '- Plan the whole sprint before starting unplanned work.',
  '- Work only on a READY ticket in a workable milestone.',
  '- Keep changes inside the owning bounded context.',
  '- Do not hand-edit tracking records; use the tracking scripts.',
  '- Run `pnpm run check:tracking` after tracking writes.',
  '- Run `pnpm run check:registry` after registry changes.',
  '- Run `pnpm test` and `pnpm run verify` before review.',
  '- Submit protected changes to an independent reviewer.',
  '',
  '## Current sprint',
  ''
];

if (activeSprints.length === 0) {
  lines.push('None.');
} else {
  for (const sprint of activeSprints) {
    lines.push(`- ${sprint.id} — ${sprint.title}`);
    lines.push(`  - Goal: ${sprint.goal}`);
    for (const milestoneId of sprint.milestoneIds) {
      const milestone = milestoneById.get(milestoneId);
      lines.push(`  - ${milestone.id} [${milestone.status}] — ${milestone.title}`);
      lines.push(`    - Goal: ${milestone.goal}`);
    }
  }
}

lines.push('', '## Next work', '');

if (ready.length === 0) {
  lines.push('None.');
} else {
  for (const item of ready) {
    lines.push(`- ${item.id} — ${item.title}`);
    lines.push(`  - Sprint: ${item.sprintId}`);
    lines.push(`  - Milestone: ${item.milestoneId}`);
    lines.push(`  - Dependencies: ${item.dependencies.join(', ') || 'none'}`);
  }
}

lines.push(
  '',
  '## Mandatory commands',
  '',
  '- `pnpm run agent:context` — print this context.',
  '- `pnpm run tracking:create` — create a sprint, milestone, or ticket.',
  '- `pnpm run tracking:transition` — change a record status.',
  '- `pnpm run tracking:update` — apply an allowed evidence patch.',
  '- `pnpm run tracking:recover` — restore the registry from the latest ledger snapshot.',
  '- `pnpm run check:tracking` — verify the append-only ledger.',
  '- `pnpm run check:registry` — validate planning and ticket records.',
  '- `pnpm run progress` — regenerate the progress report.',
  '- `pnpm test` — run the quality test suite.',
  '- `pnpm run verify` — run the mandatory merge gate.',
  '',
  '## Stop conditions',
  '',
  '- A required dependency is not `DONE`.',
  '- The next ticket is outside an open sprint and workable milestone.',
  '- A decision needs provider behavior, rights, pricing, or policy that is not in the registry or an Accepted ADR.',
  '- A check cannot be run truthfully.',
  '- Independent review has unresolved P0 or P1 findings.',
  ''
);

process.stdout.write(lines.join('\n'));
