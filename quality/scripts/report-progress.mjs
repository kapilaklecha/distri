import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validateRegistry, selectNextWork, STATUSES } from './lib/registry.mjs';

const root = process.cwd();
const registryPath = path.join(root, 'project/tracking/feature-registry.json');
const reportPath = path.join(root, 'quality/reports/PROGRESS.md');

const registryText = fs.readFileSync(registryPath, 'utf8');
const data = JSON.parse(registryText);
const registryHash = crypto.createHash('sha256').update(registryText).digest('hex');
const issues = validateRegistry(data, root);

if (issues.length > 0) {
  console.error(`Registry invalid: ${issues.length} issue(s)`);
  process.exit(1);
}

const byId = new Map(data.items.map((item) => [item.id, item]));
const sprintById = new Map(data.sprints.map((sprint) => [sprint.id, sprint]));
const milestoneById = new Map(data.milestones.map((milestone) => [milestone.id, milestone]));
const counts = Object.fromEntries([...STATUSES].map((status) => [status, 0]));

for (const item of data.items) {
  counts[item.status] += 1;
}

const ready = selectNextWork(data);
const activeSprints = data.sprints.filter((sprint) => sprint.status === 'ACTIVE');
const blocked = data.items.filter((item) => item.status === 'BLOCKED');
const activeStatuses = new Set(['IN_PROGRESS', 'IMPLEMENTED', 'VERIFYING', 'REVIEW']);
const stale = data.items.filter((item) => {
  if (!activeStatuses.has(item.status)) {
    return false;
  }
  const updated = Date.parse(item.updatedAt);
  return !Number.isFinite(updated) || Date.now() - updated > 14 * 24 * 60 * 60 * 1000;
});
const missingEvidence = data.items.filter((item) => item.status === 'DONE' && (
  item.verification.commands.length === 0
  || item.verification.evidence.length === 0
  || item.acceptanceCriteria.some((criterion) => criterion.status !== 'verified' || criterion.evidence.length === 0)
));

const lines = [
  '# Progress Report',
  '',
  `Generated from \`project/tracking/feature-registry.json\` at ${new Date().toISOString()}.`,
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
      lines.push(`    - Tickets: ${milestone.ticketIds.join(', ')}`);
    }
  }
}

lines.push(
  '',
  '## Next work',
  ''
);

if (ready.length === 0) {
  lines.push('None.');
} else {
  for (const item of ready) {
    lines.push(`- ${item.id} — ${item.title}`);
    lines.push(`  - Sprint: ${item.sprintId} — ${sprintById.get(item.sprintId)?.goal}`);
    lines.push(`  - Milestone: ${item.milestoneId} — ${milestoneById.get(item.milestoneId)?.goal}`);
  }
}

lines.push(
  '',
  '## Counts by status',
  '',
  '| Status | Count |',
  '|---|---:|'
);

for (const status of STATUSES) {
  lines.push(`| ${status} | ${counts[status]} |`);
}

lines.push('', '## Ready tasks', '');

if (ready.length === 0) {
  lines.push('None.');
} else {
  for (const item of ready) {
    lines.push(`- ${item.id} — ${item.title}`);
  }
}

lines.push('', '## Blocked tasks', '');

if (blocked.length === 0) {
  lines.push('None.');
} else {
  for (const item of blocked) {
    lines.push(`- ${item.id} — ${item.blockedReason}`);
  }
}

lines.push('', '## Stale active tasks', '');

if (stale.length === 0) {
  lines.push('None.');
} else {
  for (const item of stale) {
    lines.push(`- ${item.id} — last update ${item.updatedAt}`);
  }
}

lines.push('', '## DONE items missing evidence', '');

if (missingEvidence.length === 0) {
  lines.push('None.');
} else {
  for (const item of missingEvidence) {
    lines.push(`- ${item.id}`);
  }
}

lines.push(
  '',
  '## Progress calculation',
  '',
  `- Item completion: ${data.items.filter((item) => item.status === 'DONE').length}/${data.items.length}`,
  `- Sprint completion: ${data.sprints.filter((sprint) => sprint.status === 'COMPLETE').length}/${data.sprints.length}`,
  `- Milestone completion: ${data.milestones.filter((milestone) => milestone.status === 'COMPLETE').length}/${data.milestones.length}`,
  '- Last registry update: ' + data.updatedAt,
  `- Registry integrity: ${registryHash}`,
  ''
);

fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');
console.log(`Progress report written: ${path.relative(root, reportPath)}`);
