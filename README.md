# Ethylene Simulation — fresh-produce scenario lab

Select Fresh commodity to switch results and references together. Below the numbers,
Sources & calculation basis links the selected evidence. Expand Model & equations
before the Quick guide for formulas, units and assumptions. Banana uses the
Cavendish study at 12–25 °C; set the whole profile in range before running it.

Explore temperature journeys, published gas-production rates and bounded package
scenarios. Avocado remains the default and retains the original published
one-second solver. New commodities use their own reviewed evidence; selecting a
different fruit never relabels avocado coefficients.

Live application:
<https://digifruitconsole.com/researchapplications/ethyleneprediction/>.
This is an isolated, stateless private-VM application, not DigiFruit Console's
ingestion or prediction service. No account, email gate, visitor analytics,
database or retained simulation inputs/results are required.

## Scientific capabilities

The current release is avocado only. In app.py add reviewed IDs to
`EXTRA_PRODUCE` (e.g. `("banana",)`) to restore the picker one crop at a time.
`SHOW_EQUATIONS` independently controls the methods panel. Both default off.
The internal catalog supports 14 eligible produce profiles: four kinetic models and ten near-air
estimates. Choose by produce and cultivar. Model details and assumptions
are in the equations panel. Each profile uses its own package defaults;
the previous shared-film comparison remains API-only for compatibility.
Film permeability adds a separate pathway; crop-specific kinetics set production
and uptake. Initial quality and storage conditions can change these estimates.
The registry retains 28 scopes for compatibility:
The registry retains 28 scopes for compatibility:

- Original avocado package model: [Sonawane et al.](https://doi.org/10.1016/j.postharvbio.2023.112734),
  original kinetics, RQ=0.85, transport, scavenger and recurrence unchanged.
- Published Cavendish-banana and Quimba-feijoa complete gas-rate models.
- Corrected static Conference-pear model, requiring named storage stage and
  measured tissue density; its package balance is exploratory and does not use
  the paper's full dynamic enzyme-state model.
- Ten bounded institutional range models, with explicit assumed/user-defined RQ
  for derived oxygen uptake and illustrative midpoint scenarios.
- Fourteen reference-only choices; incomplete/censored evidence is not fabricated.

In the underlying API, thirteen non-avocado scopes also permit an explicitly acknowledged exploratory
package scenario with measured free headspace and no scavenger. These are
banana, feijoa, Conference pear, Red/Golden Delicious apples, Bartlett and
Anjou/Bosc/Comice pears, fig, mango, papaya, peach/nectarine, plum and tomato.
Range-only models stop at near-air conditions because their source data do not
provide gas-response equations. Adopted package engineering does not inherit
the original avocado model's validation. Domains and study-time bounds are
enforced; invalid samples are gaps, not zeros, and package integration stops
before unsupported conditions without auto-clamping.

For banana or feijoa choose **Calculation → Exploratory package concentrations**,
select PP or LDPE and click **Load package case**. This explicitly replaces
the temperature profile with eight days at 12 °C. Review the headspace,
acknowledge assumptions and update plots. Banana defaults to pressure-balanced
perforations; the flexible alternative can terminate early.

Read [model science and all 28 scopes](docs/MODEL_SCIENCE.md),
[evidence and units](docs/COMMODITY_EVIDENCE.md), and the
[44-label archive screening audit](docs/ARCHIVE_SCREENING.md). Source numerical
ranges are not replicates; no new statistical fitting/CV/AICc claim is made.

## Interaction and performance

The always-freeform temperature profile starts flat at 5 °C. Add a change anywhere,
drag in time/temperature, type exact elapsed hours/temperature, or use keyboard
and slider controls. End times stay anchored. Up to 151 changes and 15 days are
supported, with bounded in-memory undo/redo; duration edits preserve compatible
points. Shape-preserving cubic interpolation avoids overshoot. Legacy requests
without an interpolation mode remain linear.

Automatic updates use a local Web Worker with stale-work cancellation, bounded
chart samples and export invalidation after edits. Explicit server fallback stays
available; changing controls does not create backend polling. Rate-only evaluation
does not unnecessarily integrate every package second. Source links, scope,
units, RQ assumptions, unsupported conditions and stopping reasons accompany
results. The app-owned static blue/green logo is shared by header and favicon.

## Development

Use Python 3.11+ and Node 22+. Install the reviewed hash-locked dependencies;
do not copy stale version lists from documentation into the environment.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --require-hashes -r requirements-dev.lock
npm ci
python app.py
```

Before a release, run compilation, Ruff, full pytest/coverage, dependency audit
and the browser/scientific gates in [deployment](docs/DEPLOYMENT_AND_ROLLBACK.md).
Useful focused checks:

```powershell
python -m pytest test_published_models.py test_commodity_models.py
npm run test:editor
npm run test:browser
node tools/test-commodity-rates.cjs
```

Passing code/fixture tests is not independent experimental validation. Preserve
original scientific fixtures; do not lower existing coverage gates to mask new
untested code. Record observed commands/results and limitations per release.

## Architecture and maintenance

| Path | Responsibility |
|---|---|
| `calculations.py` | Original avocado scientific contract |
| `presentation.py` | Bounded original output/summary presentation |
| `commodity_models.py` | Whitelisted new rates and scenario dispatch |
| `published_models.py` | Pure published MMU and corrected static-pear kernels |
| `package_balance.py` | Separate exploratory package balance |
| `static/commodity-models.json` | Shared numerical coefficients, domains, capabilities |
| `static/commodities.json` | Reference ranges, scopes and source links |
| `static/js/` | Worker, matching kernels, evidence UI and profile editor |
| `templates/` | Responsive, accessible application presentation |
| `tools/`, `test_*.py` | Scientific, browser, evidence and contract checks |

Never execute supplied archive expressions or publish private archive contents.
New evidence needs original-source verification, units/domain review, capability
decision, manual anchors and Python/JS parity before activation. Keep user-facing
guidance, registries, tests and docs synchronized. Source rights and commercial
reuse permission remain separate from numerical verification.

Follow [AGENTS.md](AGENTS.md) and the [change-safety contract](docs/CHANGE_SAFETY_CONTRACT.md).
`main` is the only release branch. PACK_PAGE owns isolated container deployment
and rollback; new Python modules must be copied into that image. No other app,
gateway, source dataset or service should be modified or restarted for a release.
Retired ATB hosting must remain retired. See [deployment and rollback](docs/DEPLOYMENT_AND_ROLLBACK.md).
