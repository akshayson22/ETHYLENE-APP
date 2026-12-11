# Deployment and rollback

`main` is the only release branch. GitHub Actions are intentionally not used.
The active deployment is on DigiFruit's private VM at
`https://digifruitconsole.com/researchapplications/ethyleneprediction/`.
PACK_PAGE `vm/ethylene/README.md` owns its paths, port, resource limits, deployment
timer, Nginx configuration and rollback. Do not copy any Console/Supabase/Brevo
credentials into this app. No database or email storage is enabled there.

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
