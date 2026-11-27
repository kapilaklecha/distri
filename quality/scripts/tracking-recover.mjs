import { acquireTrackingLock, recoverTrackingFromLedger, releaseTrackingLock } from './lib/tracking-ledger.mjs';

const root = process.cwd();
let token;

try {
  token = acquireTrackingLock(root);
  const seq = recoverTrackingFromLedger(root);
  if (seq === null) {
    console.log('Tracking registry already matches the latest ledger entry');
  } else {
    console.log(`Tracking registry restored from ledger entry ${seq}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (token) {
    releaseTrackingLock(root, token);
  }
}
