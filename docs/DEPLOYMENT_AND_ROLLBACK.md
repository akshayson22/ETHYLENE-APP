# Deployment and rollback

`main` is this application's only release branch; GitHub Actions are intentionally
not used. Active URL:
`https://digifruitconsole.com/researchapplications/ethyleneprediction/`.
Only DigiFruit's private VM is in scope. Never restart retired ATB services/routes.
PACK_PAGE `vm/ethylene/README.md` owns routing, containers, ports, timer, deployment
lock, resource limits and rollback commands.

## Required image contents

Explicitly copy `app.py`, `calculations.py`, `presentation.py`,
**`commodity_models.py`, `published_models.py` and `package_balance.py`**, plus
complete `static/` and `templates/` directories. Install the matching PACK
Dockerfile before promoting this SHA. An outdated explicit COPY list may build
but fail runtime imports.

Static assets include both evidence registries, JS scientific counterparts,
worker, parameter JSON, editors and own SVG. Numerical coefficients come from
the shared registry. Never include the source archive, publication PDFs, SQLite
database or private evidence directory. Existing hash-locks remain authoritative.

## Pre-release gates

1. Record worktree state and reviewed application SHA; preserve unrelated edits.
   Review scientific/API/privacy/performance/deployment effects explicitly.
2. Run compilation, Ruff, full pytest branch coverage (existing minimum 77%),
   dependency audit, unchanged original scientific fixtures and route contracts.
   Check new scientific-module coverage separately against its 90% target.
3. Run published/manual anchors, dispatcher tests and Python/JS parity. Test all
   enabled families, RQ, density/stage requirements, nulls, study-time gaps,
   package stopping and forged capabilities. No test establishes biological
   validation, fitted replicates or cross-validation from source ranges.
4. Run `npm run test:editor`, `npm run test:browser`,
   `node tools/test-commodity-rates.cjs`, freeform and commodity browser acceptance
   against the candidate. Verify mobile/tablet, keyboard, reduced motion, sources,
   export units, stale-result cancellation and no clipping.
5. Check default avocado at 5 °C and unchanged legacy requests; verify avocado only, hidden picker and absent equations panel, no package comparison UI, legacy API compatibility and 28 internal
   records and their actual capabilities. New models never inherit avocado
   kinetics/density. Test acknowledgement, unavailable controls and stopping.
6. Confirm no secrets, user inputs, email logs, generated plots or caches are
   tracked; no collection, database writer, analytics, polling or new external
   service was added. Check full-duration runtime and bounded sample budgets.

These are required gates, not a claim that a release passed. Record commands,
results, limitations and the tested SHA in release evidence.

## Controlled deployment

Use the existing PACK ethylene-only deployer/timer/lock, not broad Compose
recreation. Preserve previous image/configuration. Record unrelated service
container IDs/start times and health. Do not prune images, reset history or
restart Console, ingestion, prediction, gateway, fish or other services.

Keep `APP_BASE_PATH=/researchapplications/ethyleneprediction` and
`PRIVACY_STORAGE_MODE=disabled`. No Console/Supabase/Brevo credentials are needed.
The legacy storage flag cannot enable a removed database/email writer. Browser
automatic updates compute locally in a worker; only explicit server fallback
POSTs use bounded Gunicorn workers. Preserve one-second integration, 15-day/
151-point limits and bounded samples. Rate-only paths need not integrate packages.

Compare local Git, remote Git, image/container and public health SHA. Check GET/
base-path routing, versioned static assets, explicit POST fallback, default legacy
output, representative new rates and a short acknowledged scenario, reference-
only refusal, exports and responsive UI. Only matching release-versioned static
assets receive immutable caching; pages/results remain no-store. Recheck
unrelated health/start times. Do not announce success before observing it.

## Rollback

On health, import, scientific-contract or budget failure, restore the recorded
previous ethylene image with the isolated rollback mechanism. Verify public SHA,
routes and unrelated health. Preserve evidence and diagnose before retrying.
Never bypass a failed science/domain guard through extrapolation or weakened
limits. Historical `deploy/atb/` files are references, not deployment instructions.
