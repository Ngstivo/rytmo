# RYTMO

The rhythm behind every successful restaurant.

Phase 0 provides a Polish and English service monitor and a Worker API. See ASSESSMENT.md and PHASE-STATUS.md for scope.

Use Node 22 and pnpm 9.15.9. Run `pnpm install --frozen-lockfile --ignore-scripts`. Configure the two apps separately per ENVIRONMENT-VARIABLES.md. Apply the baseline per DATABASE.md. In separate terminals run `pnpm --filter api dev` and `pnpm --filter web dev`. Open http://localhost:3000 and check both languages. Missing database configuration intentionally yields unavailable.

See CONTRIBUTING.md for verification and DEPLOYMENT.md for release gates.
