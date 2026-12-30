# Changes

Run pnpm format, pnpm check, pnpm typecheck, pnpm db:check, pnpm test, pnpm build and pnpm audit --prod --audit-level high. Include SQL and snapshots together. Review generated SQL manually. Document decisions, limitations and phase evidence. Add negative access tests before exposing any new business route.

After building, run pnpm exec tsx tests/smoke.ts. Ensure port 34107 is available. The read-only hosted script requires the authorized development account and is intentionally excluded from pull request CI.
