# Release decision — hold

The private development Worker and database accept synthetic test registrations. The web application builds and passes loopback HTTP smoke tests. There is no customer-facing deployment. Keep real employee information, payments and external email disabled.

## Required before real users

1. **Identity and infrastructure.** Configure a verified sender, HTTPS gateway, public web origin and independent production credentials. Test account verification, recovery, rate limiting, logout and rotation through the final proxy. Review MFA, deactivation, enrollment and invitation lifecycle. Verify Worker CPU and memory headroom under concurrent sign-ins.
2. **Access.** Review account and branch permissions and data minimization with each job function. Add branch-scoped grants and security tests for every endpoint, role and document. Check audit completeness. Protect service access, enforce edge limits and review logs for secrets.
3. **Storage and personal data.** Approve any metered storage separately. Complete file validation, scanning, authenticated upload and download, retention, erasure, access and export workflows. Complete GDPR-RODO-CHECKLIST.md and review agreements.
4. **Operations and finance.** Finish schedule revisions, corrections, break records, period reconciliation, batch history and export auditing. Backtest forecasts and validate figures against accountant-reviewed fixtures. Require source-backed legal review before enabling statutory alerts. Complete the delivery matrix in PHASE-STATUS.md.
5. **Reliability.** Paginate workspace queries, benchmark realistic multi-branch history and avoid holding database locks over external calls. Add durable notifications, retries, job monitoring, alert routing, load and accessibility tests, browser journeys, dependency review and a documented backup restore. Exercise production rollback in an isolated environment.
6. **Commercial release.** Validate the payment gateway in sandbox mode, agree prices and limits, and obtain explicit live payment approval. Confirm the deployable artifact, database change list and user approval before production.

## Verification scope

Local tests use disposable PostgreSQL and a captured email adapter. The hosted check verifies the service binding, anonymous denial and a synthetic registration. It does not retrieve the hosted verification message. No production recovery exercise, external penetration review, statutory sign-off, delivery test or live payment has occurred. A passing build cannot close those gates.
