# RYTMO

Restaurant workforce management and cost analysis for Polish and English users. This is a private development build. See [phase evidence](PHASE-STATUS.md) and [release blockers](PRODUCTION-READINESS.md) before considering customer use.

## Run checks without cloud access

Use Node 22 and pnpm 9.15.9. Run these from the root.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm typecheck
pnpm db:check
pnpm test
pnpm build
pnpm exec tsx tests/smoke.ts
pnpm audit --prod
```

The smoke test starts Next.js on loopback port 34107 and a Hono server on an ephemeral port. It creates a disposable PostgreSQL instance and captures all email in memory. It never uses the hosted database.

## Run the workspace

Use [environment settings](ENVIRONMENT-VARIABLES.md) and [database setup](DATABASE.md). Start `pnpm --filter api dev` and `pnpm --filter web dev` in separate terminals. Open /workspace for accounts, teams, schedules, attendance, time off, POS imports, cost scenarios and access administration. The root route reports API liveness and schema readiness.

Register, follow the verification link in the configured test inbox, sign in, create a restaurant, add a location under Overview, then add people and contracts in Team. Invite by verified address under Access. The recipient accepts from their workspace. Check [API.md](API.md) for action names.

The deployed development Worker is private. No public app URL is configured. Real payroll decisions and employee records are out of scope for this build.
