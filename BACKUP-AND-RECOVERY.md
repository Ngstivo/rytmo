# Recovery drill

Before writes, agree recovery objectives and confirm provider retention. Create an encrypted backup and restore to a separate database. Verify migration history, constraints, counts, tenant isolation and application probes. Record elapsed time and data gap. Require approval before switching connections. Preserve the previous database for investigation. No drill completed.

## Disposable restore verification

Run pnpm exec tsx --test tests/recovery.test.ts. This creates a fresh database, applies all SQL, writes a synthetic location and reader role, checkpoints the data directory, changes the live copy and restores into a second instance. Verify the earlier value, unique constraint, restricted reader and transaction-local scope. The automated test passed locally. It does not measure Neon recovery time or confirm provider retention. A separate hosted drill is outstanding.
