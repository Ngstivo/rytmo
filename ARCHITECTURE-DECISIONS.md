# Decisions

1. Use pnpm workspaces with explicit scripts. Two deployables and two source packages currently need no task cache.
2. Keep the public monitor read-only and server-rendered. Avoid speculative employee models until tenant constraints are designed.
3. Use a migration capability row to distinguish an empty database from a usable schema. Extend required capabilities only after additive migrations reach every environment.
4. Use embedded PostgreSQL for deterministic offline SQL checks. Hosted Neon transport and access policy still require staging verification.

5. Use Better Auth with its default scrypt password handling and PostgreSQL-backed sessions. Keep authentication in Hono. Use a request-scoped Neon Pool for interactive transactions and the HTTP driver for read-only health probes. Benchmark the Worker CPU budget before launch.
6. Use a private synthetic-only development inbox and a separate application login. The Worker can insert test messages but cannot retrieve them. Keep real recipients disabled until explicitly configured.
7. Acquire a per-organization write lock for changes. This trades throughput for serialization of availability checks and plan limits. Measure lock contention before scaling.
8. The draft Starter and Group plan caps are provisional product assumptions. There are no live prices. The optional AI, mail and billing interfaces require approved providers.
