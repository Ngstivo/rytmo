# Decisions

1. Use pnpm workspaces with explicit scripts. Two deployables and two source packages currently need no task cache.
2. Keep the public monitor read-only and server-rendered. Avoid speculative employee models until tenant constraints are designed.
3. Use a migration capability row to distinguish an empty database from a usable schema. Extend required capabilities only after additive migrations reach every environment.
4. Use embedded PostgreSQL for deterministic offline SQL checks. Hosted Neon transport and access policy still require staging verification.
