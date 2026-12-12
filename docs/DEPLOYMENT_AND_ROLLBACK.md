# Deployment and rollback

The 20-commodity reference explorer adds two JS assets and `static/commodities.json`;
existing static COPY covers them. The default is avocado at 5 °C. Mode/density
selectors are removed; flat/freeform profiles share the same editor. Run existing
browser tests, freeform acceptance, `node tools/test-commodity-rates.cjs`, and
`node tools/commodity_acceptance.cjs <url>`. Other commodities must never run the
avocado solver, even through server fallback or a forged worker request. Verify
source links, range units, unsupported-temperature gaps, safe exports and reduced
motion. See `docs/COMMODITY_EVIDENCE.md`; no database/dependency/service changes.

Freeform editing adds `static/js/profile-editing.js` (pure state edits, no runtime
dependency). Existing static COPY covers it. Verify arbitrary-time insertion,
XY dragging/crossing, exact hours, endpoint protection, undo/redo, capacity,
duration recovery, touch cancellation and original browser regressions. All
model/ingestion/API contracts and one-second equations remain unchanged.

Smooth profiles add `static/js/temperature-interpolation.js`, shared by editor,
worker (release-versioned importScripts) and CSV. Existing static COPY covers it;
no new runtime dependency/module COPY is required. Verify helper loading, cubic
plot path, typed/slider synchronization, cumulative hours, invalid drafts,
fractional-duration resampling, no-overshoot and Python/browser parity. Legacy
requests without the optional interpolation mode remain linear.

Point-navigation acceptance covers numbering, elapsed time, fractional final
days, endpoint disabling, selection clamping and zero worker requests on purely
selecting a point. Numbering remains independent of interpolation. No scientific
gas equations, schema, runtime dependencies or shared services are changed.

The static-brand/balanced-input release uses `static/img/simulator-mark.svg` for
both header and favicon. Animated template, pause UI, generated PNG derivatives
and animation CSS are removed. Verify mark loading, optional sliders, 44 px
controls, normal page scrolling and responsive panel layout. No scientific
recurrence or dependency changes; existing static/template COPY is sufficient.

Temperature profiles require `static/js/temperature-profile.js` alongside the
worker and script; all static files are already copied by the isolated image.
Validate scalar/variable parity, 151-point bounds, pointer/keyboard/touch editor,
independent rate selectors, duration resampling and fallback profile validation.

`main` is the only release branch. GitHub Actions are intentionally not used.
The active deployment is on DigiFruit's private VM at
`https://digifruitconsole.com/researchapplications/ethyleneprediction/`.
PACK_PAGE `vm/ethylene/README.md` owns its paths, port, resource limits, deployment
timer, Nginx configuration and rollback. Do not copy any Console/Supabase/Brevo
credentials into this app. No database or email storage is enabled there.

The runtime image must copy `presentation.py` alongside `app.py`/`calculations.py`
and the complete static directory (worker, shared parameter JSON and own SVG).
Install the updated PACK Dockerfile before promoting this application revision.
Automatic browser updates compute locally; only explicit server fallback POSTs
use the bounded Gunicorn worker. Static URLs carry the release SHA; only matching
release-versioned assets receive immutable caching. Pages/results remain no-store.

Before release, run compilation, Ruff, all tests and coverage, dependency audit, and desktop/mobile smoke checks. Confirm no email log, credential, generated plot, or cache is tracked. Record the current VM SHA.

The private deployment uses `APP_BASE_PATH=/researchapplications/ethyleneprediction`,
`PRIVACY_STORAGE_MODE=disabled`, hash-locked dependencies and a release-SHA image.
Only the ethylene container is replaced. Verify GET, static assets, POST simulation,
reset, desktop/mobile layout and matching local/public health SHA. Simulations run
directly without email or acknowledgement. The legacy storage environment flag
is harmless compatibility configuration; the application contains no database
writer or email-collection path, even if an old environment enables that flag.

On failure, the PACK deployer restores the previous container image, without
resetting source history or restarting unrelated workloads. Record the previous
image before promotion. The ATB service and routes are retired; legacy files under
`deploy/atb/` are historical references, not instructions to re-enable ATB hosting.
