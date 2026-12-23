# Database lifecycle

Edit packages/database/schema.ts. Run pnpm db:generate then review SQL, metadata, lock impact and mixed-version compatibility. The baseline creates schema_capabilities with a unique primary key and installation timestamp and inserts foundation. Preserve that seed in SQL.

Run pnpm db:check and pnpm test. Restore a backup to an isolated branch before production changes. Set MIGRATION_DATABASE_URL for a disposable database, run pnpm db:migrate twice and verify /ready. Repeat on staging. Obtain explicit production approval. Prefer additive changes and roll back app code first. Forward-fix schema errors via new reviewed migrations. Never edit applied SQL or auto-drop data.
