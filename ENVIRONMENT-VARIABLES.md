# Runtime configuration

Use .env.example as a reference. Never copy all settings into a single runtime.

| Variable                       | Location                | Purpose                                                                                    |
| ------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------ |
| API_URL                        | Next server             | Fixed backend origin. HTTP only on local loopback. Private Workers need a trusted gateway. |
| APP_ORIGIN                     | Next server and Worker  | Exact browser origin with scheme, host and port, without a trailing slash.                 |
| DATABASE_URL                   | Worker secret           | Probe-only Neon connection.                                                                |
| APP_DATABASE_URL               | Worker secret           | Restricted application role with RLS and no ownership.                                     |
| MIGRATION_DATABASE_URL         | Migration shell         | Direct DDL-capable connection for the intended branch only.                                |
| AUTH_SECRET                    | Worker secret           | Generate at least 32 random bytes, encode as hex and store by environment.                 |
| TEST_INBOX                     | Development Worker only | synthetic-only with https://localhost:3000. No production setting.                         |
| EMAIL_ENDPOINT and EMAIL_TOKEN | Worker                  | Verified HTTPS transactional mail gateway and secret. Required outside synthetic mode.     |
| AI_ENDPOINT and AI_TOKEN       | Worker                  | Optional approved aggregate-only provider and secret.                                      |
| BILLING_SECRET                 | Worker secret           | Optional shared high-entropy secret for a trusted event normalizer.                        |

Obtain database credentials from Neon Connect after selecting the environment and role. Configure Cloudflare through Wrangler secrets. Use apps/api/.dev.vars for local Worker secrets. Put API_URL and APP_ORIGIN only in apps/web/.env.local. For local HTTP development override the Worker origin, unset TEST_INBOX and supply a controlled HTTPS mail sink. For tests without providers use pnpm test and tests/smoke.ts instead.

Keep real email and billing disabled until approval. Do not expose server variables with NEXT_PUBLIC prefixes.
