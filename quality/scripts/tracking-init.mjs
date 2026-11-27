import fs from 'node:fs';
import path from 'node:path';
import { validateRegistry } from './lib/registry.mjs';
import {
  GENESIS_HASH,
  LEDGER_PATH,
  TRACKED_FILES,
  acquireTrackingLock,
  readTrackedFiles,
  releaseTrackingLock,
  sha256,
  writeJsonAtomic
} from './lib/tracking-ledger.mjs';

const root = process.cwd();
const ledgerPath = path.join(root, LEDGER_PATH);
let token;

try {
  token = acquireTrackingLock(root);

  if (fs.existsSync(ledgerPath)) {
    throw new Error('Tracking ledger already exists. Init cannot replace history.');
  }

  const registry = JSON.parse(fs.readFileSync(path.join(root, TRACKED_FILES[0]), 'utf8'));
  const issues = validateRegistry(registry, root);

  if (issues.length > 0) {
    throw new Error(`Registry invalid: ${issues.length} issue(s): ${issues.join('; ')}`);
  }

  const entry = {
    seq: 1,
    previousHash: GENESIS_HASH,
    action: 'BASELINE',
    kind: 'baseline',
    entityId: null,
    actor: process.env.TRACKING_ACTOR ?? 'agent',
    timestamp: new Date().toISOString(),
    details: { reason: 'Initial append-only tracking baseline' },
    files: readTrackedFiles(root)
  };

  entry.hash = sha256(entry);

  writeJsonAtomic(ledgerPath, {
    schemaVersion: 1,
    createdAt: entry.timestamp,
    entries: [entry]
  });

  console.log('Tracking ledger initialized: 1 baseline entry');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (token) {
    releaseTrackingLock(root, token);
  }
}
