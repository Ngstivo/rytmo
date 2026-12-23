# Configuration

- API_URL belongs in apps/web/.env.local or Vercel server variables. Use http://localhost:8787 locally and HTTPS elsewhere. Missing or invalid values show unavailable.
- DATABASE_URL belongs in apps/api/.dev.vars locally and Wrangler secrets remotely. Copy a restricted connection URL from Neon Connect for the appropriate branch. Require sslmode=require or verify-full remotely. Grant only schema usage and SELECT on schema_capabilities for Phase 0.
- MIGRATION_DATABASE_URL is a separate direct connection from Neon Connect with DDL permissions. Inject only into the migration shell. Never supply it to either app.

Use .env.example as a reference. Keep values separate by environment. No NEXT_PUBLIC secrets.
