# Phase 0 — local foundation complete

No pre-existing files changed. Created the baseline assessment, operational and product documents at root, pnpm manifests and lockfile, TypeScript and Biome configs, environment example and GitHub Actions workflow. Added apps/web (PL/EN status page), apps/api (Hono Worker, probes and structured logging), packages/contracts (types and Zod), packages/database (Drizzle, Neon and migration metadata), tests/foundation.test.ts and tests/smoke.ts. Git history lists all paths.

## Local verification

Node 22.24.0 and pnpm 9.15.9 on Windows. The first generation attempt preceded installation and failed. After installation, db:generate created 0000_ancient_starhawk.sql. Added foundation marker SQL. db:check passed. All three tests passed including migration execution in PGlite, duplicate key rejection, URL validation, routing, redaction and failure handling. Type checking passed. Formatting discrepancies after Next updated tsconfig and the workflow changed were corrected. Biome passed. Production dependency audit reported no known vulnerabilities.

Worker dry run and Next production build passed. Wrangler used the default development target. Webpack warned about cache dependency detection for @eloqnt/messages. After build, pnpm exec tsx tests/smoke.ts passed both locales against a local Hono server with simulated database unavailability. No browser interaction tested.

## Outstanding

Remote CI and production deployment remain unverified. Keep production credentials and databases separate per ENVIRONMENT-VARIABLES.md. Public probes need rate limits before rollout. No business or employee data is supported. Phase 1 must establish authentication, permissions, tenant isolation and audit logging before adding workforce operations. Production readiness remains blocked.

## Hosted development verification

Neon Free, AWS Frankfurt, project rytmo-development, branch development. The Drizzle migrator ran twice against the direct endpoint. The rytmo_probe login could read the foundation marker and had no insert, update or delete privileges on schema_capabilities. Neon HTTP query passed. The owner connection is not a Worker binding.

Cloudflare Worker rytmo-development uses the encrypted DATABASE_URL binding. Deployment ae40560d-fc71-4864-b246-91bbe046839b was active at 100%. A private remote service binding returned GET /health 200 alive, /ready 200 ready and /ready/storage 503 UNAVAILABLE. Public routes and preview URLs remain disabled. The Next.js server needs an authorized network path before it can call this private Worker.

R2 activation would permit metered overages, so the hosted bucket is intentionally absent. Local emulator round trip passed. Four automated tests, type checking, Biome checks and Worker bundling passed. No production changes.
