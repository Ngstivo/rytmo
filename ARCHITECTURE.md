# Runtime boundaries

The Next.js App Router server renders localized probe results using next-intl. Only the server reads API_URL. Browser requests cannot select the backend. The Hono Worker serves process and schema checks. Only the Worker calls Neon via Drizzle HTTP. packages/contracts owns shared Zod schemas and inferred types. packages/database owns SQL, schema and the bounded probe.

Add future /api/v1 modules behind authentication and membership checks. Resolve tenant context on the server and require it in repository signatures. Keep business calculations pure. Reserve provider-specific APIs for adapters. No business endpoints exist yet.
