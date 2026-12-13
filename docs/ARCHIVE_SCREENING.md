# Supplied gas-model evidence: offline screening audit

Follow-up (13 December 2026): see MODEL_SCIENCE.md for the publication
cross-check. The read-only tools/check_registry_archive.py accepts the ZIP
directly. It compares banana, feijoa and static pear coefficients plus mango,
guava and plum data; it excludes the differently sourced Hass parameter set.

Audit date: 12 December 2026. This document records the supplied archive and
the evidence-screening decisions, not a claim that every candidate is enabled.
The production scientific registry owns final capabilities and model domains.
No raw archive, publication PDF, SQLite database, generated prediction table or
private local path is distributed by the application.

## Available input and reproducibility

Only `Fresh_Produce_Complete_Gas_Database.zip` was supplied and available locally.
The prompt also names `Fresh_Produce_Gas_Model_Collection.zip` and
`Commodity_Gas_Model_Selection_Complete.zip`; neither was available at the named
local location. They were not silently treated as reviewed inputs.

The supplied ZIP was extracted into a separate private development directory
after checking entry paths and bounded sizes. Supplied Python was read as text,
not imported as trusted production code. CSV files were read with the standard
library and explicit numeric conversion. Blank values remain unavailable.

`tools/audit_model_archive.py <extracted-directory> --archive <original-zip>`
repeats the read-only structure, counts, finite-value and interval-order checks.
It prints sanitized JSON, makes no network requests, executes no archived code,
does not fit models and does not write or modify any source file. Its successful
numeric screening is not verification of the original biological observations.

| Input | SHA-256 |
|---|---|
| Original ZIP | `4cc4937dbacadc0bbe10f4f4c5e10cc3d5de6f0a7bb342279a413cba9069b61b` |
| Selected registry CSV | `b8e878e752424c589378abb0982c4eaa50263e6fbcdaf572e77f0adc7aaa06fa` |
| Generated prediction CSV | `dc82d2848d59c408faeb82ade583b1b39d07977c56e3c39bc17ffcdb69e209cc` |
| Long parameter CSV | `3a31b5e0f624f50693ed9d46b9fb8fb34aa6623a87a7672124e2990c5f368528` |
| Anchor-check CSV | `2e0afe4e5bb9315f4e759a300f2dff2ea1567cad9d361e36e3b4ee3b1ef90d82` |
| UC Davis summary CSV | `2679c26a1c087479643bf45efb34a0f2da2b547d53ca4c4ddd7a3af6d5350596` |
| Plum range CSV | `079b0160108ec7c8d874d0a0e937cba53ade163eb38bf84b9f3901be5e3b0a33` |
| Other primary summaries CSV | `9eaa8e9e9885421e9e7745671b4534138335d4871af8346305f8b317c2973673` |
| All-reference CSV | `ee020bb58841464d44c38d39ca8e2edbfd76c10c7f616f534b89216c6aba3dee` |
| Screening audit CSV | `f975803ab70ff95328c46399e2e8f5f0915c95b086a7715ec0f26b0059410156` |

Actual audit results: 12 selected gas-equation rows across four commodity labels;
79 generated joint prediction scenarios; 84 parameter rows; two published-anchor
checks; 187 UC Davis rate summaries across 45 commodity/scope combinations;
two plum range rows; ten other primary-summary rows; 42 linked references;
44 screened commodity labels. Rate-summary units comprise 120 `mL/kg/h` rows
and 67 `uL/kg/h` rows. No non-finite numeric field, negative finite rate or
reversed finite interval was found by this structural audit.

The 79 prediction scenarios are **not experimental observations**. The archive's
implementation PASS labels mean its code ran against its own tests, not that
publication coefficients, biological validity or independent prediction accuracy
were established. The 187 ranges are extension summaries, not paired fruit-lot
replicates. Their endpoints cannot be treated as independent training samples;
midpoints are not measured observations. No new regression, statistical
significance, AICc, cross-validation or independent biological validation is
claimed from those records. In particular, two temperature endpoints cannot
establish independent accuracy of a two-parameter temperature law.

## Critical discrepancies and separation rules

1. **Legacy avocado remains separate.** The app's Sonawane et al. (2024)
   [original model](https://doi.org/10.1016/j.postharvbio.2023.112734) and RQ 0.85
   are the software regression baseline. The archive's different Hass
   Michaelis–Menten candidate cannot silently replace it.
2. **Banana equations and units were checked against the original source.**
   The implementation uses the published equations 3–7 and Tables 1–2 from
   [Mendoza et al.](https://doi.org/10.1111/ijfs.13037), with the Cavendish,
   almost-ripe stage 5/7 scope and native cm³ kg⁻¹ day⁻¹ conversions documented
   in `MODEL_SCIENCE.md`. Package gas limits are explicitly engineering
   screening bounds, not published calibration endpoints; the package mode is
   exploratory and does not reproduce the study's original package system.
3. **Feijoa source verification and model-fit comparison are distinct.**
   The Quimba coefficients and units were checked against Tables 1–2 of
   [Castellanos et al.](https://doi.org/10.1080/10942912.2016.1160921).
   The archive's rounded 24 °C summary comparison is not paired held-out
   validation, so coefficients were not adjusted to force agreement. Its
   Hass candidate is not substituted for the app's original avocado model.
4. **Conference pear is not a generic pear.** The archive implements a static,
   stage-specific approximation to the source terms of the
   [Phan et al. physiological model](https://doi.org/10.1016/j.postharvbio.2026.114675),
   not the complete dynamic enzyme/state model. Tissue-volume rates require a
   documented compatible mass conversion, not avocado density. Stage maxima,
   anoxia, tested gas/temperature combinations and storage histories cannot be
   blended into an unrestricted model. No full dynamic model is implied.
5. **Guava ages are mismatched in simplified summaries.** The
   [original Bron et al. paper](https://www.scielo.br/j/sa/a/RzVXRhmGqgKtrZbPHXCjYGQ/?lang=en)
   measured dark-green Paluma at 12, 36, 84 and 156 h. Low-temperature ethylene
   summaries at 1/11 °C refer to 84 h and decrease afterwards; the 21 °C
   endpoint refers to 156 h. Do not fit one temperature curve by pretending
   these are the same age. Native units are mmol CO₂ and µmol C₂H₄ per kg/h;
   conversion to gas volumes requires an explicit common reference state.
   Chilling/heat stress and failure to ripen also invalidate a single monotonic
   Arrhenius law across all treatments. Paluma is not Baruipur guava.
6. **Norwegian plum ethylene unit remains unresolved.** The
   [original publisher abstract](https://doi.org/10.1016/j.scienta.2013.02.029)
   prints mL ethylene/kg/h; some secondary sources report µL. No unit was
   corrected by guessing. O₂/CO₂ pooled ranges at 2/6 °C are not paired
   measurements. Quotients formed from separate extremes are mathematical
   outer bounds, not observed individual RQ. This is separate from UC Davis
   generic plum data and the other study's cultivar-specific RQ.
7. **Scope and censoring are scientific data.** Cantaloupe intact 20 °C
   ethylene and fresh-cut 5 °C ethylene do not form one temperature series.
   Honeydew maturity classes are not temperatures. Feijoa climacteric minimum
   and maximum at 20 °C are stages. Kiwi ripe and unripe rates cannot be joined.
   Source inequalities and missing bounds remain censored/unavailable.

## Source coverage for all 44 archive screening labels

The table below is the archive review, not a count of distinct validated
experiments or production models. “Reference” permits only the supported
source-scoped rates; missing gases are not filled with avocado coefficients.
The owner's revised policy permits explicit assumed RQ for otherwise compatible
multi-temperature respiration/ethylene ranges; that is an assumption, not new
oxygen-response evidence. Static reference interpolation is not physiological
aging, gas inhibition or experimental package validation.

| Archive label | Source/evidence and review disposition |
|---|---|
| Apple | [Golden Delicious](https://postharvest.ucdavis.edu/produce-facts-sheets/apple-golden-delicious) and [Red Delicious](https://postharvest.ucdavis.edu/produce-facts-sheets/apple-red-delicious) kept as separate source scopes; joint temperature ranges. Royal Delicious model is not silently assigned to them. Fuji/Gala/Granny Smith/Honeycrisp rows lack compatible joint temperature coverage here. |
| Apricot | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/apricot): respiration ranges; no compatible multi-temperature ethylene recovered. Reference only. |
| Asparagus | No matched complete-gas dataset in this supplied archive. Do not interpret absence as a physiological zero. |
| Avocado | Existing legacy package model preserved; archive Hass MM candidate remains excluded from the app's avocado baseline. |
| Banana | Published Cavendish MMU candidate is enabled only for almost-ripe stage 5/7 and the documented 12–25 °C range; source equations/units checked. Package mode remains exploratory. |
| Blackberry | [Bushberry factsheet](https://postharvest.ucdavis.edu/produce-facts-sheets/bushberry): respiration ranges; no matching numeric ethylene temperature curve. |
| Blueberry | Same shared bushberry source, separate species scope; no complete numeric ethylene temperature curve. |
| Broccoli | Supplied archive has no matched complete-gas data; existing app reference data are preserved. |
| Bushberries | Shared-group ethylene cannot be silently assigned as species-specific time/temperature kinetics. |
| Cantaloupe | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/cantaloupe): intact/fresh-cut ethylene observations must remain separate; not joint-temperature complete data. |
| Carambola | No matched complete-gas dataset recovered in the supplied archive. |
| Carrot | Archive lacks joint complete-gas data; existing topped-carrot reference is preserved. |
| Cherry | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/cherry): respiration ranges, no matched ethylene temperature series. |
| Cranberry | Shared [bushberry source](https://postharvest.ucdavis.edu/produce-facts-sheets/bushberry); respiration data do not establish complete gas kinetics. |
| Cucumber | Archive lacks joint complete-gas evidence; existing reference includes ethylene at 20 °C only. |
| Eggplant | No matched complete-gas dataset recovered in this archive. |
| Feijoa | Original published MM candidate reviewed separately; UC Davis 20 °C climacteric stages do not supply a temperature curve. |
| Fig | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/fig): compatible multi-temperature air-rate ranges for respiration and ethylene. Bounded interpolation is supported, not new gas-dependent kinetics. |
| Grape | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/grape): cluster respiration includes stems; no complete ethylene curve. |
| Green pepper | No matched complete-gas dataset in this archive; existing bell-pepper band reference remains distinct. |
| Guava | Primary Paluma summaries are shown in the UI as reported native-unit observations; the app does not fit a mixed-age curve or transfer a different-cultivar model. |
| Honeydew | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/honeydew): ethylene differs by maturity class at one temperature; not multiple temperatures. |
| Kale | No matched complete-gas dataset recovered. |
| Kiwifruit | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/kiwifruit): unripe low-temperature bound is censored; ripe and unripe states are not blended. |
| Lettuce | Archive lacks complete-gas data; existing romaine whole-head references are preserved. |
| Litchi | [UC Davis lychee](https://postharvest.ucdavis.edu/produce-facts-sheets/lychee): respiration ranges and single-temperature ethylene do not supply a complete temperature model. |
| Mango | The UI separately shows a two-anchor Arrhenius interpolation of green-mature initial O₂/CO₂ rates at 5/30 °C ([primary study](https://doi.org/10.1016/j.biosystemseng.2007.10.005)). It remains evidence-only; do not merge unrelated maturity/cultivar scopes or imply independent validation. Existing UC Davis ranges are unchanged. |
| Mushroom | No matched complete-gas dataset in the archive. |
| Nectarine | Shared [peach/nectarine source](https://postharvest.ucdavis.edu/produce-facts-sheets/peach), not a new independent dataset. |
| Orange | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/orange): ethylene is a censored bound, not an exact temperature curve. |
| Papaya | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/papaya): compatible joint air-rate ranges; no independent replicate regression or gas-dependent kinetics implied. |
| Passionfruit | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/passion-fruit): no joint multi-temperature gas series in the archive. |
| Peach | Shared peach/nectarine source, with maturity-dependent ranges; retain the shared dataset identity. |
| Peach/Nectarine | Shared finite ranges support bounded overlapping-temperature reference modelling; censored lower limits are not point observations. No independent ETHY-model fit from these summaries. |
| Pear | Bartlett, Anjou/Bosc/Comice extension data and Conference physiological study are separate scopes. Grouped-cultivar ranges are not three independent datasets. |
| Persimmon | [Current source](https://postharvest.ucdavis.edu/produce-facts-sheets/persimmon) prints open ethylene bound at 0 °C and finite range only at 20 °C. Reference only; do not flip the inequality or assume two finite temperatures. |
| Pineapple | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/pineapple): ethylene is below a limit at one temperature. Reference only. |
| Plum | UI separately shows pooled Norwegian O₂/CO₂ ranges with log-linear interpolation only from 2–6 °C. Generic extension reference remains unchanged; unresolved primary ethylene units block its use in a three-gas estimate. |
| Pomegranate | [Whole-fruit source](https://postharvest.ucdavis.edu/produce-facts-sheets/pomegranate), updated November 2026: respiration ranges and censored ethylene; do not substitute a fresh-cut aril model. |
| Raspberry | Shared bushberry extension reference and independent respiration/RQ leads do not supply matched multi-temperature ethylene in this archive. |
| Red currant | No matched complete-gas dataset recovered. |
| Sapota | No matched complete-gas dataset recovered. |
| Strawberry | Existing extension respiration reference preserved; published respiration lead alone does not establish matched complete-gas kinetics. |
| Tomato | [UC Davis](https://postharvest.ucdavis.edu/produce-facts-sheets/tomato): preserve mature-green respiration and documented ethylene temperature ranges; a separate Hill-kinetic candidate with unresolved units is not promoted by default. |

## New source-scoped reference choices

The UI reference catalog adds Golden Delicious, grouped Anjou/Bosc/Comice, fig,
persimmon, whole pomegranate, Paluma guava evidence, feijoa and Conference pear.
Its original 20 commodity choices and numeric values remain unchanged. The new
total of 28 registry records includes cultivar/study scopes, not 28 independent full gas
models. Golden Delicious, grouped pear and fig have finite joint temperature
tables. Persimmon/pomegranate preserve missing or censored ethylene. Guava has
reported observations but no fabricated joint-age curve. Feijoa/Conference
availability is controlled by the separate verified model registry, not by a
UI capability boolean. Source-scoped research cards do not promote new package
models or alter the selected model capability.

Original tables linked above were checked directly for the new extension
reference scopes. UC Davis material retains its publisher's rights and stated
reuse restrictions; the application links originals rather than mirroring
photos or PDFs. Publication verification, software numerical parity and actual
independent biological validation must remain separate in all release reports.
