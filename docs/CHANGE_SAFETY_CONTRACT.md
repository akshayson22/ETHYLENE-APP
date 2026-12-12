# Change-safety contract

December 2026 temperature-profile extension is owner-authorized: evaluate the
same temperature-dependent coefficients each second using bounded profile
interpolation, including scavenger decay. The owner-requested smooth UI uses
shape-preserving cubic Hermite interpolation through the existing points, not
averaging. Editor, worker, Python fallback and CSV must use the same curve.
Legacy requests default to linear when the optional mode is absent. Preserve scalar-profile equivalence
and cross-language parity. This extension is not independent model validation.
CO₂ respiration uses the existing RQ=0.85; comparison temperatures use stated air
oxygen while actual end rates use the simulated oxygen. No ingestion, database,
email, shared service, or personal-information collection is introduced.

Protected behavior includes every published scientific equation and bound, the
one-second simulation time step, scientific form fields, plot meaning, public
routes and responsive layout. The owner explicitly requested complete removal
of the email/acknowledgement gate on 11 December 2026. Preserve direct simulation
access and do not reintroduce email collection or storage.

Every change must identify scientific, API, privacy, performance, and deployment impact. Run compilation, Ruff, all tests with branch coverage at or above 77%, deterministic scientific and route contracts, dependency audit, and desktop/mobile smoke checks. Do not add external services, polling, or persistent simulation results.

Automatic local computation is an exact recurrence port, not a larger/adaptive
time step. `test_presentation.py` compares sampled values, extrema, integrals,
scavenger exhaustion and settled-tail classification against Python. Run the
browser acceptance suite for debounce, stale-result/export protection, sliders,
steppers, reset, no automatic POSTs and worker-unavailable server fallback.
Input safety rejects non-finite quantities, physically invalid negative mass/
perforation/scavenger values, fractional perforation counts and insufficient
headspace before calculation. Published model coefficients/recurrences remain
unchanged. Numeric settling heuristics are presentation metadata, not calibration.

Release one reviewed `main` SHA using PACK's isolated ethylene deployment; record
the previous container image and verify local/public health report the exact SHA.
On failure, restore that image. Keep `PRIVACY_STORAGE_MODE=disabled`: no email
database or persistent analysis store. ATB hosting remains retired. Shared private
VM routing, timers, resource budgets and rollback are owned by PACK_PAGE.

Exceptions require explicit owner approval, a reason, an expiry, and follow-up. They cannot bypass secret, privacy, or scientific-contract safeguards.
