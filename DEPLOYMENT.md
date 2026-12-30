# Release procedure

CI verifies changes without deploying. Build from the workspace root. Configure Vercel root apps/web with workspace dependencies enabled. Set preview and production API_URL independently. Use separate Neon branches and Worker secrets. From apps/api use pnpm exec wrangler secret put DATABASE_URL for development and append --env production only with approval. Configure a controlled route before publishing since workers.dev is disabled.

Validate migrations first. Test pnpm exec wrangler deploy in development and check /health, /ready and both locales. Production requires approval before publishing the Worker with --env production and promoting the matching Vercel build. Revert to the previous compatible Worker and Vercel versions on regression. Follow DATABASE.md for schema recovery.

The default free deployment omits R2. Only the opt-in --env storage configuration expects a private R2 bucket named rytmo-development-documents. Do not enable public access. Production has no storage binding yet. Run pnpm exec tsx apps/api/tests/local-storage.ts from the root for an ephemeral local round trip. Bucket provisioning and Worker authentication are separate from local emulation.

The private development environment uses APP_ORIGIN=https://localhost:3000 and TEST_INBOX=synthetic-only. Never pass the development variables to production. Provision APP_DATABASE_URL and AUTH_SECRET independently of the probe DATABASE_URL. Set APP_ORIGIN on both the web server and Worker, and verify that the application proxy can reach the private backend. Vercel has not been connected. Supply production mail configuration only after sender verification and explicit authorization.

Before publishing, run the private read-only probes, verify that anonymous workspace requests return 401, then test registration with a controlled inbox. Roll back to a known compatible Worker version using Cloudflare deployment history and verify health, readiness and authentication again. Never restore an old version that would expose private routes or restore test email in production.
