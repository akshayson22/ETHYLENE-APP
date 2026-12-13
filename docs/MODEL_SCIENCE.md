# Model science, coverage and operating limits

The collapsed Model & equations panel describes the active solver, not a
transcription of the source article. It distinguishes biological rates,
additional observations, and package engineering. Coefficients and transport
metadata come from the selected registry entry. Reference-only entries have
no gas balance. Temperature interpolation is an application method.

Review date: 13 December 2026. Registry version: `2026-12-13.3`.
`static/commodity-models.json` is the authoritative numerical/capability source;
`static/commodities.json` supplies institutional reference ranges. This document
explains decisions rather than introducing a second coefficient store.

## Coverage matrix

The selector includes four kinetic models (avocado, banana, feijoa and
Conference pear) and ten near-air estimates. For estimates the backend
requires a cited level and temperature response for CO₂ and for ethylene,
with finite ordered bounds spanning the entire model interval for both.
These four of five inputs meet the 80% threshold. Only RQ may be assumed
(default 1). This describes input coverage, not accuracy or a statistical fit.
The comparison selector is retired. For older API clients only,
PackageBasis=shared with ScenarioMode=exploratory uses fixed measured free
headspace, no scavenger, the feijoa_map_12c transport contract (including
0.74 atm) and the selected crop's own rate kernel. HDPE/Other require
FilmArea (m²), ThicknessMM and OxygenP, CarbonP, EthyleneP in cm³ mm/m²/day/atm
at 12 °C. Both film and perforation pathways contribute. Compare only within
overlapping domains. No new parameters were estimated. Require physical models
first, parameter uncertainty, significance and independent-lot checks before
promoting any new fit. All 28 registry records remain available internally. The count includes cultivars and shared groups,
not 28 independently validated species. There is one unchanged legacy package
model, two published MMU kernels, one static pear kernel, ten range models and
fourteen reference-only choices. Thirteen non-avocado scopes allow explicitly
exploratory package balances: the two published MMU models, Conference pear,
and the ten range models. No newly fitted models or new biological validation
are claimed. Temperatures below refer to enabled rate coverage; reference facts
may cover additional conditions without enabling a complete rate model.

Legend: **L** original legacy package; **P** published complete rates plus
exploratory package; **S** static stage-specific rates plus an exploratory
package balance; **R** bounded range rates plus near-air exploratory package;
**F** reference facts only. RQ for R is assumed 1
by default, positive user-editable; derived O₂ bounds equal CO₂ bounds/RQ.
An untouched RQ control means the 1.0 assumption. Editing the control marks RQ
user-defined even if the entered value is 1.0.

| ID / scope | Model / original source | RQ | Enabled temperature | Capability / restriction |
|---|---|---|---|---|
| avocado / original scope | [Sonawane model](https://doi.org/10.1016/j.postharvbio.2023.112734) | Legacy 0.85 | Existing 0–30 °C UI | L; original equations/controls unchanged |
| banana / Cavendish, almost-ripe stage 5/7 | [MMU Arrhenius, Eq. 3–7, Tables 1–2](https://doi.org/10.1111/ijfs.13037) | Calculated independent gases | 12–25 °C | P; rate-only 28.8 h; package case has separate 8-day source horizon and vented or flexible headspace |
| feijoa / Quimba, physiological maturity | [MMU/MM, Tables 1–2](https://doi.org/10.1080/10942912.2016.1160921) | Calculated independent gases | 6–24 °C | P; rate-only 72 h; package case has separate 8-day source horizon and fixed headspace |
| conference-pear / named storage stage | [Static Eq. 8–9, Tables 3–4](https://doi.org/10.1016/j.postharvbio.2026.114675) | Oxidative 1 plus fermentation, calculated total | 0–18 °C; harvest ethylene only 18 °C | S; measured density + stage; near-air exploratory perforation-only package balance, not the paper's full dynamic model |
| apple / Red Delicious | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/apple-red-delicious) | Assumed/user RQ | 0–20 °C | R; cultivar-specific scope |
| apple-golden / Golden Delicious | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/apple-golden-delicious) | Assumed/user RQ | 0–20 °C | R; separate cultivar scope |
| pear / Bartlett | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/pear-bartlett) | Assumed/user RQ | 0–20 °C | R; not Conference kinetics |
| pear-anjou / Anjou, Bosc, Comice | [Shared UC Davis group](https://postharvest.ucdavis.edu/produce-facts-sheets/pear-anjou-bosc-comice) | Assumed/user RQ | 0–20 °C | R; not three independent datasets |
| fig / whole fresh | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/fig) | Assumed/user RQ | 0–20 °C | R; source maturity ranges |
| mango / source cultivar and maturity ranges | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/mango) | Assumed/user RQ | 10–20 °C | R; no cultivar-specific fit |
| papaya / source maturity range | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/papaya) | Assumed/user RQ | 7–15 °C | R; no stage interpolation |
| peach / peach and nectarine shared | [UC Davis shared range](https://postharvest.ucdavis.edu/produce-facts-sheets/peach) | Assumed/user RQ | 5–20 °C | R; censored cold ethylene excluded |
| plum / generic source range | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/plum) | Assumed/user RQ | 5–20 °C | R; not the archive's Norwegian-plum dataset |
| tomato / mature-green respiration | [UC Davis range](https://postharvest.ucdavis.edu/produce-facts-sheets/tomato) | Assumed/user RQ | 10–20 °C | R; source ethylene range, no ripening-time model |
| pineapple | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/pineapple) | Not assigned | No complete joint curve | F; censored ethylene at one temperature |
| kiwifruit / unripe scope | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/kiwifruit) | Not assigned | No complete joint curve | F; one finite ethylene temperature; ripe/unripe not combined |
| strawberry | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/strawberry) | Not assigned | No complete joint curve | F; finite ethylene series not verified |
| orange | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/orange) | Not assigned | No complete joint curve | F; detection bounds are not exact observations |
| mandarin | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/mandarin) | Not assigned | No complete joint curve | F; no numeric ethylene temperature series |
| grape / clusters including stems | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/grape) | Not assigned | No complete joint curve | F; no joint ethylene series; stem contribution matters |
| broccoli / heads | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/broccoli) | Not assigned | No complete joint curve | F; censored ethylene |
| carrot / topped | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/carrot) | Not assigned | No complete joint curve | F; open-bound ethylene at one temperature |
| cucumber | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/cucumber) | Not assigned | No complete joint curve | F; ethylene at 20 °C only |
| bell-pepper | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/bell-pepper) | Not assigned | No complete joint curve | F; one 10–20 °C band is not two measured knots |
| lettuce / romaine heads | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/lettuce-romaine) | Not assigned | No complete joint curve | F; no precise ethylene curve |
| persimmon | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/persimmon) | Not assigned | No complete joint curve | F; censored 0 °C, finite 20 °C only |
| pomegranate | [UC Davis facts](https://postharvest.ucdavis.edu/produce-facts-sheets/pomegranate) | Not assigned | No complete joint curve | F; censored ethylene upper bounds |
| guava / Paluma | [Bron et al. Paluma study](https://www.scielo.br/j/sa/a/RzVXRhmGqgKtrZbPHXCjYGQ/?lang=en) | Not assigned | No matched complete curve | F; report observations only; archive summaries mix measurement ages |

The source links displayed by the application remain owned by the reference
catalog. See [ARCHIVE_SCREENING.md](ARCHIVE_SCREENING.md) for all 44 archive
candidate labels, evidence hashes, excluded alternatives and unresolved units.
In particular, the archive's Hass coefficients never replace the original
avocado model, and the unverified Norwegian-plum ethylene basis never silently
enters the generic UC Davis plum scope.

## Additional research-evidence results

The numerical-results area can show three source-scoped evidence cards. They are
additive literature summaries, not new package capabilities: the existing
avocado solver, generic commodity references, model-family dispatch and package
equations are unchanged. Each card identifies its source, calculation and the
single data gap preventing a complete model.

| Selection | Visible evidence and calculation | Boundary / remaining data |
|---|---|---|
| Mango | Green-mature initial O₂ and CO₂ rates at 5 and 30 °C. A two-point Arrhenius interpolation is evaluated at the input temperature and shown in mL kg⁻¹ h⁻¹. | No extrapolation beyond 5–30 °C. Matched ethylene and independent time-course observations are needed for a complete three-gas model. [Source](https://doi.org/10.1016/j.biosystemseng.2007.10.005) |
| Guava | Paluma CO₂ and ethylene reported summaries at 1, 11 and 21 °C, retained in mmol and µmol kg⁻¹ h⁻¹. No fitted curve or age correction is applied. | Time-matched O₂, CO₂ and ethylene observations are needed for a complete dynamic model. The 21 °C summary is at 156 h; low-temperature ethylene summaries are at 84 h. [Source](https://www.scielo.br/j/sa/a/RzVXRhmGqgKtrZbPHXCjYGQ/?lang=en) |
| Plum | Norwegian-grown pooled O₂ and CO₂ ranges at 2 and 6 °C; each range bound is interpolated log-linearly only within that interval. | Ethylene values remain unused because the indexed unit is unresolved. Cultivar-matched time courses and a confirmed ethylene unit are needed for a complete three-gas model. This does not replace the generic UC Davis Plum model. [Source](https://doi.org/10.1016/j.scienta.2013.02.029) |

These cards are labelled as additional research evidence, separate from package
gas concentrations. Mango estimates exactly reproduce the two source anchors by
construction; the two-point interpolation is not independent validation.

## Published kernels and gas-volume basis

The independent respiratory MMU form is
`r = V(T) × yO2 / (Km(T) + yO2 × (1 + yCO2/Ki(T)))`.
Ethylene follows the corresponding oxygen-dependent MM form without a CO₂
inhibition term. Each Arrhenius parameter is `A × exp(-Ea/(R × TK))`, using
`R = 8.314462618 J mol⁻¹ K⁻¹`, explicit kJ-to-J conversion and Kelvin. Parameters
are read from the registry; no rounded coefficients are copied from this prose.

Banana and feijoa native units are cm³ kg⁻¹ day⁻¹ for all gases. Divide O₂/CO₂
by 24 for mL kg⁻¹ h⁻¹; multiply ethylene by 1000/24 for µL kg⁻¹ h⁻¹. Retain the
native source volume basis rather than claiming universal STP equivalence.
Feijoa source `yO2=0.2` corresponds to 15 kPa at Bogotá, **not** oxygen fraction
0.15. Published rounded observations need not exactly equal fitted predictions;
coefficients are not tuned to force that agreement.

Conference pear solves a monotonic internal-oxygen balance between diffusion
and oxidative uptake, then computes oxidative CO₂ plus fermentation. The supplied
archive incorrectly added ethylene to the O₂/CO₂ balance; the implementation
follows original equations 8–9 instead. Ethylene is a separate output. Native
respiration is µmol m⁻³ tissue s⁻¹; ethylene is nmol m⁻³ tissue s⁻¹. Explicit
measured density converts tissue-volume to per-kg rates. Molar volumes use
`Vm = R × 273.15 / 101325 m³/mol` (0 °C, 101.325 kPa), with appropriate molar
prefix and hour conversions. This basis differs from simply relabelling native
volumes in other papers.

Stages are exactly `harvest`, `DCA4M31`, `DCA8M`, `COBB`; no default stage, implicit
density, stage blending or physiological-time progression is invented. The paper's
−1 °C observations are outside the app's 0–30 °C profile editor. Static evaluation
is not the full dynamic enzyme-state model. The [primary accepted manuscript](https://lirias.kuleuven.be/retrieve/2caeff6b-179e-46a8-a25c-82def5530cc6)
contains the equations and tables used for verification.

## Range calculations and exploratory transport

Lower/upper gas-rate bounds are linearly interpolated separately between finite
source temperatures. The midpoint is only an illustrative scenario value. Source
ranges are not replicates, standard errors or confidence intervals. No fitting,
cross-validation, AICc, artificial observations or physiological aging is claimed.
RQ=1 is the default assumption; an explicitly entered RQ is user-defined even
when its value is 1.0. O₂ bounds
are derived, not independently measured. Batch rates multiply by entered mass.

Range and pear scenarios combine these rates with adopted perforation transport,
not the source studies' complete film/geometry/variable-volume experiments.
Require `EngineeringAcknowledged=true`, measured `FreeHeadspaceL` 0.1–10,000 L,
and zero scavenger; do not infer free gas volume from avocado tissue density.
Mass/duration/perforation and global computation budgets remain bounded.
The shared registry states the exploratory gas-volume convention explicitly:
biological volumetric rates are treated as volumes at the current modeled package
temperature and assumed 101.325 kPa (film cases: 0.74 atm). Source volume-reference states are not
harmonized, so this is not a universal standard-volume conversion or a molar
reconstruction of the source experiments. Users see this caveat before running
and in results/exports; a source with unknown reference conditions remains an
engineering scenario, not a validated package prediction.

Range-model package scenarios are restricted to O₂ 20–21% and CO₂ 0–0.1%,
matching the nominal-air source domain because these sources do not provide a
gas-response equation. The limits are software guardrails, not calibration
endpoints. MMU rate-only screening is O₂ 3–21%, CO₂ 0–10%; package CO₂ ceilings are 11% for banana and 12.5% for feijoa,
also engineering safeguards rather than independently established calibration
endpoints. Conference pear uses its own source-scoped O₂/CO₂ screen. Actual
temperature limits and banana/feijoa rate-study windows apply to rate-only
profiles. Package mode uses its separately declared package horizon and still
stops at physiological or physical guardrails. Endpoints beyond evidence are not
silently extrapolated. Invalid rate
samples are null with reasons; package scenarios stop before unsupported next
states and report `stopped_at`. No clamp, artificial tail, invented equilibrium
or continuation into anoxia is allowed.

## Shared perforation calculation

All package paths use the original avocado implementation based on
[Sonawane et al., Eqs. 5–8](https://d-nb.info/135339462X/34).
For N holes of diameter d (cm), A = πd²/4, v = 7.2 cm/s, temperature T (K)
and thickness L (cm; 0.003 in hole-only mode), in mL/h per fraction difference:

- H(O₂) = 3600 N A × 1.00909e−5 T^1.724 / d
- H(CO₂) = 3 H(O₂), an application assumption
- H(C₂H₄) = 3600 N A [0.04 v + 2.4382e−6 T^1.81 / (v^0.05 L^0.25 d^0.8)]

No open holes means H = 0. Add film conductance once where applicable.
The archived daily diffusivities are not added. The original implementation
retains a slightly different oxygen factor and uses T^1.81 rather than
raising ethylene diffusivity to 1.05. Applying this implementation to other
crops and films is an approximation developed here. Initial quality,
ripeness and storage conditions affect predictions.

## Eight-day film comparisons at 12 °C

Film conductance in mL/h per fraction difference is permeability × area ×
pressure / thickness / 24. Pressure is an engineering assumption (0.74 atm,
about 75 kPa), consistent with the banana paper's reported oxygen film share,
not a barometer reading. The package CO₂ screens accommodate the upper observed
PP mean plus one reported spread. They do not establish an aerobic domain.
The PP/LDPE presets use the registry's source geometry. For banana the default
assumes gas can flow through open perforations to compensate a total volume
deficit (ambient mixture enters) or excess (package mixture leaves). This is
an additional engineering closure, not the paper's variable-volume solution.
Flexible mode and zero open holes omit bulk flow; runs can stop early as the
headspace shrinks. N₂ hole conductance uses O₂ as a proxy; editable N₂ film
ratios are generic, not measured for the test films. Feijoa holds volume fixed.

Each triple is O₂ %, CO₂ %, ethylene ppm. Compare simulated day eight with
reported equilibrium means, not raw time-series observations.

| Study / film | Observed | Paper prediction | App |
|---|---|---|---|
| [Banana Table 5](https://doi.org/10.1111/ijfs.13037) PP | 8.2 / 10.3 / 6.93 | 7.7 / 9.7 / 6.68 | 3.904 / 6.080 / 4.764 |
| Banana LDPE | 8.6 / 4.0 / 4.36 | 8.0 / 3.9 / 4.06 | 5.569 / 3.341 / 3.616 |
| [Feijoa Table 4](https://doi.org/10.1080/10942912.2016.1160921) PP | 8.2 / 11.5 / 61.76 | 6.8 / 12.3 / 56.37 | No day 8: O₂ screen at 20.16 h |
| Feijoa LDPE | 8.3 / 5.1 / 39.71 | 6.4 / 5.0 / 35.05 | 3.615 / 3.572 / 28.404 |

The shared hole calculation changes these endpoints relative to the original
banana and feijoa transfer models. In particular, Feijoa PP reaches the 3% O₂
screen. Do not compare its last sample to an eight-day endpoint or include it
in endpoint errors. These comparisons are not independent validation or
trajectory RMSE. The eight-day parity tests compare every
returned sample between runtimes; redundant plateau extrema within 1e-8 of a
sample are not inserted. Integration and summary extrema retain full precision.

## Verification versus evidence

### Publication cross-check · 13 December 2026

The 25 UC Davis factsheets behind the finite catalog tables were compared
with the reference values (not with the outputs of the kinetic models).
Keep stage, cultivar and qualifier distinctions. In particular, the
[banana factsheet](https://postharvest.ucdavis.edu/produce-facts-sheets/banana)
starts at 13 °C while the kinetic model starts at 12 °C.

- [Banana](https://doi.org/10.1111/ijfs.13037) and
  [feijoa](https://doi.org/10.1080/10942912.2016.1160921): checked MMU respiration
  and MM ethylene parameter pairs, film permeabilities and hole diffusivities
  against available publication tables. Keep the two LDPE thicknesses distinct.
  Nitrogen film ratios are generic assumptions from
  [Siracusa](https://doi.org/10.1155/2012/302029); not fitted banana parameters.
- [Conference pear](https://doi.org/10.1016/j.postharvbio.2026.114675):
  stage maxima and common fermentation, affinity and activation parameters
  match the reported static subset. Do not mix in stage-specific alternative
  fermentation values or present these calculations as dynamic ripening.
- [Hass avocado](https://d-nb.info/135339462X/34): Table 1 reports rounded
  kinetics in mL, hence the factor of 1000 in the µL ethylene prefactor.
  The original application uses more digits for activation energies and
  capacity. RQ 0.85 and threefold CO₂ conductance are application assumptions.
  Printed equations 5–8 imply an oxygen coefficient 1.008197e-5 vs 1.00909e-5
  in the solver, and ethylene diffusivity raised to 1.05 (temperature power
  1.9005 vs 1.81). Both expressions are shown separately. Preserve the legacy
  numerical contract pending confirmation against the original supplementary
  implementation; do not claim exact reproduction of the printed equations.

Run `python tools/check_registry_archive.py PATH_TO_ZIP` for coefficient
and supplementary anchor drift. This does not independently confirm unpublished
precision, assumptions, or the validity of extrapolation to new experiments.

Software acceptance requires manually computed anchors, unit conversions,
Python/JS parity, finite JSON, source knots/intermediates, scope isolation,
unchanged legacy fixtures, null handling, forged-input denial and scenario-stop
tests. Browser checks cover controls, mobile layouts, exports and stale work.
Actual command outcomes belong in the release evidence. Passing them verifies
implementation consistency, not biological accuracy in a new cultivar, package,
pressure, stage or variable-temperature experiment. New experiments and source
permissions remain distinct requirements for stronger scientific claims.
