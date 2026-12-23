# Baseline and implementation plan

The supplied directory had zero entries including hidden files. Git found no repository. The specified GitHub remote advertised no refs. No framework, package metadata, routes, components, business rules, integrations, database schema, migrations, identity system, access controls, environment files, tests, CI or deployment assets were present. There is no duplication or legacy debt to remediate here. Deployment readiness is zero.

Start with separate web and Worker builds, typed contracts, validated configuration, safe diagnostics, repeatable database changes and CI. Keep data access backend-only. Block customer data until sessions, tenant isolation, permissions and auditing pass adversarial tests.

Then deliver employees and contracts, scheduling, attendance, leave and reviewed compliance rules, POS ingestion and profit metrics, forecasts, optional AI, accounting and branch analysis, billing and finally production verification. Gate each step on persisted integration tests and update PHASE-STATUS.md. Risks include cross-tenant access, credential leakage, unsafe migration rollout and misleading estimates.
