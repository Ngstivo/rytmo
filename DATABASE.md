# Database lifecycle

Edit packages/database/identity.ts or operations.ts, exported by schema.ts. Run pnpm db:generate. Inspect generated SQL for foreign key ordering and review custom RLS and partial indexes independently. Drizzle metadata does not represent every hand-written policy. Never rewrite an applied migration. Run pnpm db:check and pnpm test. The tests execute every SQL file in journal order against an empty PGlite instance.

Use a separate direct migration connection with MIGRATION_DATABASE_URL. Run pnpm db:migrate twice on an isolated branch. Verify the journal, schema_capabilities foundation row, application role grants and tenant isolation. Exercise mixed-version compatibility and restore a backup before considering a production change.

## Runtime roles

- Probe role has schema usage and SELECT on schema_capabilities.
- Application role must not own tables, bypass RLS or create roles. Grant schema usage, CRUD on auth and invitation/membership tables, SELECT/INSERT/UPDATE on operational and subscription tables, SELECT/INSERT on audit_event, billing_event and operations_brief. Only synthetic development needs INSERT on test_inbox. Do not grant application SELECT there.
- The owner credential stays out of runtime environments. Inject via a controlled migration process. Do not grant the application schema-changing privileges.

Use transaction-local rytmo.org_id after membership validation. RLS without this setting should hide operational data. Test this using the actual non-owner role. The global organization directory and identity lookup require explicit repository authorization. Preserve the previous deployment and forward-fix via additive changes. Never drop customer data to accomplish rollback.
