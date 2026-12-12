# Model science, coverage and operating limits

Review date: 12 December 2026. Registry version: `2026-12-12.2`.
`static/commodity-models.json` is the authoritative numerical/capability source;
`static/commodities.json` supplies institutional reference ranges. This document
explains decisions rather than introducing a second coefficient store.

## Coverage matrix

All 28 UI choices are retained. The count includes cultivars and shared groups,
not 28 independently validated species. There is one unchanged legacy package
model, two published MMU kernels, one static pear kernel, ten range models and
fourteen reference-only choices. Twelve new scopes allow exploratory packages;
the static pear does not. No newly fitted models or new biological validation
are claimed. Temperatures below refer to enabled complete-rate coverage; reference
facts may cover additional conditions without enabling a complete rate model.

Legend: **L** original legacy package; **P** published complete rates plus optional
exploratory package; **S** static air rates only; **R** bounded range rates plus
optional exploratory package; **F** reference facts only. RQ for R is assumed 1
by default, positive user-editable; derived O₂ bounds equal CO₂ bounds/RQ.
An untouched RQ control means the 1.0 assumption. Editing the control marks RQ
user-defined even if the entered value is 1.0.

| ID / scope | Model / original source | RQ | Enabled temperature | Capability / restriction |
|---|---|---|---|---|
| avocado / original scope | [Sonawane model](https://doi.org/10.1016/j.postharvbio.2023.112734) | Legacy 0.85 | Existing 0–30 °C UI | L; original equations/controls unchanged |
| banana / Cavendish, almost-ripe stage 5/7 | [MMU Arrhenius, Eq. 3–7, Tables 1–2](https://doi.org/10.1111/ijfs.13037) | Calculated independent gases | 12–25 °C | P; maximum 28.8 h rate-study window |
| feijoa / Quimba, physiological maturity | [MMU/MM, Tables 1–2](https://doi.org/10.1080/10942912.2016.1160921) | Calculated independent gases | 6–24 °C | P; maximum 72 h rate-study window |
| conference-pear / named storage stage | [Static Eq. 8–9, Tables 3–4](https://doi.org/10.1016/j.postharvbio.2026.114675) | Oxidative 1 plus fermentation, calculated total | 0–18 °C; harvest ethylene only 18 °C | S; measured density + stage, nominal air, no package |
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

New package scenarios combine these rates with adopted perforation transport,
not the source studies' complete film/geometry/variable-volume experiments.
Require `EngineeringAcknowledged=true`, measured `FreeHeadspaceL` 0.1–10,000 L,
and zero scavenger; do not infer free gas volume from avocado tissue density.
Mass/duration/perforation and global computation budgets remain bounded.
The shared registry states the exploratory gas-volume convention explicitly:
biological volumetric rates are treated as volumes at the current modeled package
temperature and assumed 101.325 kPa. Source volume-reference states are not
harmonized, so this is not a universal standard-volume conversion or a molar
reconstruction of the source experiments. Users see this caveat before running
and in results/exports; a source with unknown reference conditions remains an
engineering scenario, not a validated package prediction.

Range scenarios are restricted to O₂ 20–21% and CO₂ 0–0.1%. Published MMU
exploratory screening is O₂ 3–21%, CO₂ 0–10%, expressly engineering safeguards,
not independently established calibration endpoints. Actual temperature limits
and banana/feijoa elapsed observation windows still apply, including rate-only
profiles. Endpoints beyond evidence are not silently extrapolated. Invalid rate
samples are null with reasons; package scenarios stop before unsupported next
states and report `stopped_at`. No clamp, artificial tail, invented equilibrium
or continuation into anoxia is allowed.

## Verification versus evidence

Software acceptance requires manually computed anchors, unit conversions,
Python/JS parity, finite JSON, source knots/intermediates, scope isolation,
unchanged legacy fixtures, null handling, forged-input denial and scenario-stop
tests. Browser checks cover controls, mobile layouts, exports and stale work.
Actual command outcomes belong in the release evidence. Passing them verifies
implementation consistency, not biological accuracy in a new cultivar, package,
pressure, stage or variable-temperature experiment. New experiments and source
permissions remain distinct requirements for stronger scientific claims.
