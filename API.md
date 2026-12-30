# HTTP contract

The Worker exposes GET /health (process), /ready (schema marker) and /ready/storage (private bucket HEAD). Unavailable dependencies return 503. These probes are independent of authentication and cannot establish full application readiness.

The Next.js server proxies /api/auth and /api/v1 to a configured origin. Browser writes require application/json and the exact APP_ORIGIN. Business responses return data or error.code plus requestId. Better Auth endpoints use their own contracts. Handle 400 invalid input, 401 signed out, 403 denied, 404 missing, 409 conflict, 413 oversized and 503 configuration failures.

| Method | Route                                                                | Meaning                                                  |
| ------ | -------------------------------------------------------------------- | -------------------------------------------------------- |
| POST   | /api/auth/sign-up/email, /api/auth/sign-in/email, /api/auth/sign-out | Identity lifecycle                                       |
| POST   | /api/auth/request-password-reset, /api/auth/reset-password           | Email-based recovery                                     |
| GET    | /api/v1/me                                                           | Authenticated user, memberships and pending invitations  |
| POST   | /api/v1/organizations                                                | Create restaurant with owner membership                  |
| POST   | /api/v1/invitations/{id}/accept                                      | Consume matching verified-address invitation             |
| GET    | /api/v1/organizations/{id}/workspace                                 | Role-filtered snapshot                                   |
| POST   | /api/v1/organizations/{id}/workspace                                 | Validated action and payload                             |
| POST   | /api/v1/billing/events                                               | Direct Worker endpoint for an approved signed normalizer |

Workspace actions are invite, revoke, location, employee, contract, unavailable, shift, publish, offer, claim, approveCover, rejectCover, clockIn, clockOut, approve, absence, decideLeave, sales, scenario and brief. Use the payloads in tests/workspace.test.ts as executable examples. Membership is checked on every request.

Billing expects X-Timestamp (epoch seconds), X-Signature (lowercase hex HMAC-SHA256 of timestamp, dot, raw body) and JSON fields id, orgId, revision, plan, status and validUntil. Maximum clock skew is five minutes. Event IDs are unique. Only newer revisions update the organization's effective plan. Never configure a third-party checkout to call this endpoint directly without its reviewed adapter.
