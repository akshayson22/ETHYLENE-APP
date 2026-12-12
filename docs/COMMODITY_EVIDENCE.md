# Commodity evidence and model boundaries

Reviewed 12 December 2026. `static/commodities.json` version 2026-12-12.1 is the
single reference catalog, injected into the page once. No external API or image
request is made when selecting a commodity. Icons use local system emoji with a
brief CSS animation, disabled by reduced-motion preference. The header/favicon
remain the static app-owned mark. No visitor or simulation storage is introduced.

## Two explicit capabilities

- **Avocado package model**: existing Sonawane et al. (2024), *Postharvest Biology
  and Technology* 209, 112734, [article](https://doi.org/10.1016/j.postharvbio.2023.112734),
  [published PDF](https://d-nb.info/135339462X/34). Existing oxygen-dependent
  kinetics, RQ 0.85, headspace, transmission and scavenger equations are unchanged.
- **20-commodity reference catalog**: UC Davis institutional Produce Facts, original
  links stored per item. These are physiological **air-rate ranges**, not complete
  package kinetic parameter sets. The additional 19 commodities expose reference
  CO₂/ethylene rates and temperature-journey envelopes, not invented package gas
  concentrations, oxygen uptake, equilibrium or scavenger effects. API/worker
  guards reject non-avocado package calculations. Research to obtain and verify
  full commodity kinetic sets remains necessary before enabling that capability.

Catalog: avocado, Red Delicious apple, Cavendish banana, mango, papaya, pineapple,
unripe kiwifruit, Bartlett pear, peach/nectarine, plum, strawberry, orange,
mandarin, grape clusters, broccoli heads, topped carrot, cucumber, bell pepper,
mature-green tomato and romaine lettuce heads. These cultivar/stage labels matter.

## Derived reference calculations

Units: CO₂ mL kg⁻¹ h⁻¹; C₂H₄ µL kg⁻¹ h⁻¹. Batch rates multiply by entered kg.
Each source row contains temperature, lower and upper range. Intermediate
temperatures interpolate the lower/upper limits separately, linearly. This is a
documented numerical interpolation, not a fitted Arrhenius law or a confidence
interval. Never extrapolate, force monotonicity or use a midpoint as truth.
Temperature itself follows the existing smooth profile. Reference plots cover
the full duration, include every user knot and <=1151 samples. Missing rates or
temperatures outside source coverage are null and appear as real gaps. No total
gas inventory or cumulative amount is claimed from incomplete coverage.

Single-temperature ethylene evidence is available only at that temperature;
pepper's range is explicitly a 10–20 °C band. Censored inequalities (avocado,
pineapple, orange, carrot, broccoli), unavailable strawberry markup and absent
numeric ethylene tables are not converted to zero/exact values. Kiwi ripe and
unripe states are not blended. Peach/plum censored 0 °C ethylene rows are excluded
from finite interpolation. Grape respiration includes stems. Reference details,
units, caveats, original links and review version remain visible below results.

## Sources and reuse

Primary source: [UC Davis Produce Facts](https://postharvest.ucdavis.edu/produce-facts-sheets).
Each item links its exact institutional fact sheet, not a search page. The app
contains selected numeric facts and independently written context, not source
photos, logos, prose or mirrored PDFs. The publisher's pages state restrictions
on commercial reuse and retain their copyrights. Linking or this engineering
review does not establish a commercial republication licence or endorsement;
obtain publisher permission before broader commercial reuse of its material.
Do not automatically download/rehost articles. Use original-source download links.

## Extension and acceptance

Adding a catalog entry cannot enable a package solver: `package_model` is a UI
capability only and both scientific entry points remain avocado-only. A new full
model needs separate reviewed coefficients, cultivar/stage, RQ/oxygen dependence,
headspace and validation ranges, scientific fixtures and Python/worker parity.
Do not weaken the guard to reuse the existing avocado model.

Tests cover all 20 items/source knots, finite/missing values, interpolation bounds,
single-temperature and inequality handling, endpoint coverage, sample budget,
batch-rate scaling, forged non-avocado calls, responsive selection/export and
zero additional simulation POSTs. Default temperature is 5 °C. Temperature-mode
and starter-density controls are removed; Add/Undo/Redo have separate regressions.
