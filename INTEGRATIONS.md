# Integration contracts

- Neon PostgreSQL uses a restricted probe login plus an independent application login. Migrations use a direct owner connection only from a controlled deployment process.
- The private Worker has no public URL. Use pnpm exec tsx apps/api/tests/hosted.ts with Wrangler authorization to run read-only checks. RYTMO_SYNTHETIC_SIGNUP=1 explicitly adds a synthetic registration. Never run this write test against production.
- Development inbox mode accepts only synthetic addresses ending in @example.invalid. No external delivery. An optional HTTPS email adapter expects Bearer authorization and JSON fields to, subject and text. It has not been validated against a live provider.
- The AI adapter is off by default. Group summaries send only four aggregate counts and a language to an approved endpoint if configured. Expected response is a JSON object with a summary string. No model can execute writes. Deterministic task alerts remain available without credentials.
- The billing endpoint consumes a normalized signed event, not a payment processor's native format. No checkout, charges or subscription purchase flow is active.
- R2 storage uses a private opt-in binding. No hosted bucket or public file routes are configured. POS ingestion currently supports normalized CSV only.
