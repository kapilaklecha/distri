import { validateTrackingLedger } from './lib/tracking-ledger.mjs';

const issues = validateTrackingLedger(process.cwd());

if (issues.length > 0) {
  console.error(`Tracking integrity check failed: ${issues.length} issue(s)`);
  for (const issue of issues) {
    console.error(issue);
  }
  process.exit(1);
}

console.log('Tracking integrity check passed: registry, templates, and ledger match');
