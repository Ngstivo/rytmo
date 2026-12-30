# Calculation reference

All source amounts are integer PLN grosz. The UI accepts decimal PLN values for scenarios and contracts. Sales CSV fields are externalId,at,grossGrosz,currency. Supply an ISO timestamp with an offset and PLN. One receipt per row. Negative amounts reduce gross sales. A repeated location and external ID is skipped. Corrections need a separate identifier. Reconcile imports externally until batch history and correction workflows are implemented.

For approved, closed entries subtract unpaid break minutes from elapsed UTC time. Price each entry using the employee's hourly contract covering the entire local interval in the restaurant timezone. Round to the nearest grosz per entry. Missing or partial contract coverage makes the branch cost unavailable. Wages exclude contributions, premiums, overtime and taxes.

Wage share is estimated wages divided by positive gross sales. The seven-day baseline averages the most recent seven recorded local sales dates, without filling missing dates with zero. It is not a validated demand forecast. Scenarios use manual revenue, paid minutes and rate assumptions. All current branch totals are lifetime figures. Differences in coverage can invalidate comparisons. Do not treat these figures as net profit.
