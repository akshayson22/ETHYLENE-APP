# Commodity evidence and model boundaries

Reviewed 12 December 2026. Preserve 28 commodity/cultivar/stage choices, not 28
independently validated species models. Shared cultivar groups and peach/nectarine
are explicitly shared evidence. Avocado remains the default.

## Evidence contracts and capabilities

`static/commodities.json` contains reference ranges, caveats and original links.
`static/commodity-models.json` is the authoritative coefficient, domain and
capability registry for Python and JS. Selection loads no remote API, article,
image or database. Supplied archives and private evidence paths are not published.
Sources are linked below results; no publication PDF or source photograph is
mirrored. Local illustrations respect reduced-motion preferences.

- Original avocado package model: Sonawane publication, existing RQ=0.85,
  one-second recurrence, headspace, transmission and scavenging unchanged.
- Two published complete-rate kernels: Cavendish banana and Quimba feijoa,
  independently parameterized O₂/CO₂ and ethylene kinetics.
- One corrected static Conference-pear rate model: explicit storage stage and
  measured tissue density, nominal air only; no dynamic aging or package solver.
- Ten selectable near-air estimates (four of five inputs; see MODEL_SCIENCE.md): two apple scopes, two pear scopes, fig, mango,
  papaya, peach/nectarine, plum and tomato. O₂ is derived using an explicitly
  assumed/user-entered RQ, not measured. An untouched RQ control means the 1.0
  assumption; editing it marks the value user-defined even if it remains 1.0.
- Fourteen reference-only choices with insufficient finite joint gas evidence.
  Available source facts remain useful without inventing a complete model.

The [28-row coverage matrix](MODEL_SCIENCE.md) owns scopes, sources and limits.
The [archive audit](ARCHIVE_SCREENING.md) records all 44 screened labels, missing
evidence and transcription issues. Generated predictions are not observations.

## Rates, units and assumptions

Displayed rates use mL O₂/CO₂ kg⁻¹ h⁻¹ and µL C₂H₄ kg⁻¹ h⁻¹. Banana/feijoa
retain the publications' native gas-volume basis, converting cm³/kg/day by
1/24 for respiratory gases and 1000/24 for ethylene. Their mole-fraction inputs
must not be confused with percentage numbers or partial pressures.

Pear starts with tissue-volume molar rates. Measured density converts to per-kg;
ideal-gas volumes are reported at 0 °C and 101.325 kPa. This does not imply all
sources used that same reference pressure/temperature. Pear's published static
O₂/CO₂ balance excludes the archive's extra ethylene sink/source. Harvest ethylene
is supported at 18 °C in air only; other named stages are separate scopes, not
a time series.

Range models interpolate lower and upper source bounds separately and linearly
within joint finite temperature coverage. Their midpoint is an illustrative
scenario value, not a measured best estimate, fit, confidence interval or
replicate. Default RQ=1 is assumed; an explicitly entered RQ is user-defined,
including when the entered number is 1.0. User RQ changes derived oxygen
bounds to CO₂ bounds/RQ. No Arrhenius fitting, synthetic replication,
cross-validation or AICc claim is made from these ranges.

Censored inequalities, single-temperature observations, unavailable ethylene and
out-of-domain samples remain unavailable rather than zero. No extrapolation,
monotonicity enforcement or fabricated equilibrium is permitted. Rate-study
observation windows bound rate-only banana/feijoa profiles (28.8/72 h,
respectively). Their package mode has a separate, source-documented 8-day
scenario horizon; this is a package comparison, not an extension of the rate
measurement window or independent validation of the integrated trajectory.

## Exploratory package scenarios

Thirteen non-avocado scopes permit a separately labelled engineering scenario:
two published MMU kernels, a static Conference-pear physiology model, and ten
bounded range models. Banana and feijoa use registry-owned published PP/LDPE
film data plus the avocado-based hole calculation at profile temperature; banana also
offers pressure-balanced perforations or variable headspace. Its nitrogen film coefficient is an editable
material-specific generic N₂:O₂ permeability-ratio estimate, because the banana
paper does not tabulate that film coefficient. Nitrogen perforation exchange is
calculated using O₂ hole conductance. Conference pear in original mode
and range models use perforation-only transport. These
are still exploratory combinations and do not claim new package validation.
The shared registry discloses its volume convention: rates are treated as
volumes at the current simulated temperature and assumed 101.325 kPa (film cases: 0.74 atm). The source
references are not harmonized to a universal gas-volume state; this is an
exploratory engineering assumption, not a standardized-volume conversion.
Require measured free headspace (0.1–10,000 L), strict acknowledgement and zero
scavenger. Never substitute avocado density, RQ or scavenger coefficients.
Original avocado calculations retain their original path.

Range models stop outside nominal air (O₂ 20–21%, CO₂ 0–0.1%); their sources do
not provide a gas-response equation, so do not hold an air rate constant into a
modified atmosphere. Banana/feijoa exploratory screening is O₂ 3–21%, CO₂
0–10% for rates (package ceilings: banana 11%, feijoa 12.5%): operator safeguards, not independently verified calibration
endpoints. Conference pear uses its own source-scoped near-air gas screen and a
static stage rate; it is not the paper's dynamic enzyme-state model. Temperature
and study-time restrictions still apply. Stop before accepting an unsupported
next state, report why and do not auto-clamp or invent the remainder.

## Reuse and acceptance

Institutional reference source: [UC Davis Produce Facts](https://postharvest.ucdavis.edu/produce-facts-sheets).
Each item links its exact sheet. Selected numeric facts and independently written
context do not grant rights to publisher photos, prose or PDFs. Commercial
republication permission and institutional endorsement are not established by
linking or this review; check source terms first.

New evidence requires a reviewed scope, original source, units, temperature/gas/
time bounds, whitelisted kernel, capability decision and fixtures. Adding a
catalog entry cannot grant a capability or redirect a commodity to avocado.
Required checks include unchanged golden fixtures, manual anchors, Python/JS
parity, all range knots/intermediates, null gaps, density/stage/RQ guards, forged
requests, bounded samples, source-bearing exports and browser acceptance.
Record actual test/deployment outcomes in release evidence, not as biological proof.
