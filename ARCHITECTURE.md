# Runtime boundaries

The Next.js server renders the bilingual monitor and serves the interactive workspace. Its /api reverse proxy has a fixed upstream and forwards specific headers, signed cookies and same-origin redirects. PostgreSQL credentials never belong in the Next.js environment.

The Hono Worker uses Better Auth over Drizzle and request-scoped Neon connections. The health probe retains a separate read-only HTTP connection. Authentication, membership resolution, workforce actions, aggregate calculations, optional summaries and billing events have distinct modules under apps/api/src. The identity and business models are in packages/database. Use the same Drizzle exports for schema and operators to avoid duplicate peer-dependency type identities.

An organization UUID selects a candidate scope. The service checks a verified session and current membership inside a transaction, sets a transaction-local PostgreSQL setting and queries tenant rows. Writes acquire an organization row lock, then enforce permissions, conflict checks and plan limits. The business change and audit record commit together. Signed billing events use a separate trust boundary. Invitation acceptance checks the verified address and consumes the invitation atomically.

The current workspace read returns an entire authorized organization snapshot. Replace this with bounded, period-scoped queries before large customer imports. The optional external summary request currently holds the write lock until it returns or times out. Move provider calls into an idempotent outbox before enabling them.
