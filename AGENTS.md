# Repository engineering rules

- Keep static/js/model-methods.js synchronized with worker and server equations.
  Bind citations to commodity IDs, not display names. Test restored selections
  and open-panel switches with tools/commodity_acceptance.cjs.

- Preserve the published ethylene, oxygen, carbon-dioxide, perforation, respiration, scavenger, and time-step equations unless explicitly requested.
- Keep one perforation law per runtime across all produce and materials. Test film-only, parallel paths, temperature response and screening stops; distinguish package assumptions from crop fits.
- Variable temperature is an explicitly requested scenario extension: keep Python
  and worker interpolation/coefficient evaluation aligned per second,
  <=151 points, 0–30 °C, arbitrary change times, no persisted inputs. Constant profiles
  must reproduce scalar results. Reference-air rate comparisons must be labelled
  separately from actual simulated package rates. Test pointer and keyboard edits.
- The web UI explicitly requests shape-preserving cubic interpolation (PCHIP).
  Share the same JS helper across editor, worker and CSV; keep Python parity.
  Preserve point values and avoid overshoot. Legacy requests without a mode stay
  linear. Typed point temperatures and sliders must stay synchronized; reject
  invalid drafts without changing the last accepted point. Display cumulative
  decimal hours alongside elapsed day/clock labels.
- Keep request work bounded and avoid external services, polling, or retained simulation data.
- Freeform profiles may place changes at any ordered time, not only starter-grid
  times. Keep endpoint times anchored, support crossing/reordering, add/delete,
  typed elapsed hours, touch cancellation and bounded 30-step undo/redo. Preserve
  accepted changes on duration extension; reject capacity overflow clearly.
  Run `npm run test:editor` and the freeform browser acceptance tool.
- Temperature-point selection is local UI state only: show 1-based point/total,
  day and elapsed days/hh:mm:ss. Previous/Next must respect endpoint bounds,
  preserve readings and cause no recalculation or export invalidation.
- Keep dropdown labels concise (point/total, whole day, clock, cumulative time);
  retain full details in the visible summary, tooltip and accessible description.
- Automatic updates run in `static/js/simulation-worker.js`, not repeated server
  requests. Keep its one-second equations and scavenger branch numerically aligned
  with `calculations.py`; cross-language parity tests are mandatory for changes.
  `static/parameters.json` is the shared control/validation contract. Never loosen
  the 15-day budget or invent equilibrium: label end values separately from the
  documented settled-tail indicator. Keep chart/export samples <=1200, retain
  extrema, cancel stale work, and disable exports for changed inputs.
- Use only the app-owned static blue/green avocado SVG and private presentation. Do not introduce
  institutional names/logos, external trackers/fonts, backend polling or storage.
- One always-freeform profile starts flat at 5 °C; no obsolete temperature-mode or starter-density selector. Preserve
  balanced, spaced controls and optional sliders, normal scrolling under text zoom,
  and the identical non-animated mark in the header and favicon.
- The owner-authorized multi-commodity extension uses two versioned contracts:
  `static/commodities.json` for reference facts and `static/commodity-models.json`
  as the single coefficient/capability source for Python and JS. Preserve all 28
  registry records (apply EXTRA_PRODUCE to SELECTABLE, avocado only by default; keep SHOW_EQUATIONS independent; include near-air ranges with four of five inputs, only RQ assumed; preserve shared film API parity): legacy avocado, two published MMU rate models, one static pear
  model, ten bounded range models and fourteen reference-only choices. Shared
  cultivar groups are not independent biological validations.
- Never transplant avocado kinetics, RQ, density or scavenger coefficients to
  another commodity. Keep its original solver and legacy requests unchanged.
  The 13 non-avocado package scopes are explicitly acknowledged engineering
  scenarios, not transfers of the original package validation. Require measured
  free headspace, reject scavenging, enforce temperature/gas/study-time limits
  and stop without clamping at unsupported states. Range-derived oxygen
  requires an explicit RQ assumption and range-only package runs remain near-air
  because those sources have no gas-response equation. Conference pear requires
  measured tissue density and a named storage stage; its package balance is an
  exploratory perforation-only use of static physiological rates, not the
  paper's dynamic enzyme-state or package-validated model.
- Missing/censored evidence and unsupported conditions stay unavailable, never
  zero or fitted replicates. No archive/PDF mirrors or runtime source requests.
  Keep source units, gas basis and caveats visible; read `docs/MODEL_SCIENCE.md`
  and `docs/ARCHIVE_SCREENING.md`. Run original regressions plus published-kernel,
  dispatcher, JS parity, range and browser acceptance checks. New runtime Python
  modules must be included in PACK's isolated image before deployment.
- Update Plots must run directly: no email prompt, acknowledgement requirement,
  email validation or privacy-database writer. Keep regression tests for direct
  POSTs and absent gate markup. Do not remove scientific validation or rate limits.
- Never commit email logs, credentials, generated plots, or user inputs. Email records are host data and must be minimally handled.
- Keep the responsive single-page form and plot workflow backward compatible.
- Follow `docs/CHANGE_SAFETY_CONTRACT.md` and `docs/DEPLOYMENT_AND_ROLLBACK.md`. `main` is the only release branch and GitHub Actions are intentionally not used.
- The active deployment is now the DigiFruit private VM, with routing/container
  ownership in PACK_PAGE. The ATB deployment remains retired: never restart it.
  Preserve base-path portability and stateless private-VM operation.
