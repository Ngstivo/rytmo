# Security and release boundary

Use synthetic data only. Registration requires verification. Better Auth handles password hashing, signed session cookies, expiry, recovery and session revocation. Password changes may revoke other sessions. Authentication rate limits use the database. Test actual client IP propagation at the deployment edge before release. Missing proxy attribution can collapse users into one rate-limit bucket or leave a request uncounted.

Browser writes require exact Origin and JSON. Keep the Worker private. Configure TLS, secure cookies, a distinct high-entropy secret per environment, and separate probe, application and migration roles. Never log email links, credential fields, Cookie headers, raw URLs with query strings or CSV rows. The synthetic inbox contains active verification links and must be treated as secret. Its application grant is insert-only. No API reads the inbox.

Data-plane RLS covers operational, audit, billing and brief tables. The API resolves membership before setting the organization scope. A custom PostgreSQL setting is defense in depth against missing predicates. It does not protect against a compromised runtime role setting another scope. Authentication and membership lookup tables require application-level checks.

Never grant schema ownership or BYPASSRLS to the application. Review tests/workspace.test.ts for isolation, role checks and session revocation. Remaining security work includes MFA, account lifecycle, explicit access policies for every report, independent review and incident drills. Follow INCIDENT-RESPONSE.md for suspected exposure.
