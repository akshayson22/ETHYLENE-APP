# 🌐 Ethylene Simulation Inside Avocado Package - Web Application 🚀

**Live App:** [DigiFruit Ethylene Prediction](https://digifruitconsole.com/researchapplications/ethyleneprediction/)

## Interactive scenario lab

Type values, use the +/− steppers or drag sliders. Auto update waits 350 ms after
editing, then runs the full one-second model in a background browser worker.
Superseded work is cancelled; changed-input results are visibly marked and cannot
be exported. No automatic simulation POSTs, accounts, email or saved history.

Below the curves: end-of-window O₂, CO₂ and C₂H₄; settled-tail estimates where
supported; minima/maxima, headspace, integrated ethylene concentration (ppm·h),
peak time and modelled scavenger capacity/exhaustion. A stable tail is not proof
of thermodynamic equilibrium or food safety. The in-app guide explains units,
thresholds and interpretation. CSV contains <=1200 displayed samples, including
key extrema, not every one-second state. Summary copying includes scenario inputs.

The reference Python calculation remains the scientific contract and no-worker
server fallback. Browser parity tests cover sealed, scavenged, exhausted and
five-day cases. `static/parameters.json` supplies shared controls/validation.

Development checks: use Python 3.11+ with the hash-locked development dependencies,
Node 22+, `python -m pytest --cov`, Ruff and pip-audit. For browser tests, run
`npm ci`, `npx playwright install chromium`, start a local Flask server on 18732,
then `npm run test:browser`. Set `BROWSER_CHANNEL=msedge` to use installed Edge.
Node/Playwright are development-only and are not installed in the runtime image.

The active private-VM deployment is isolated and stateless. Update Plots runs
directly without an email prompt or acknowledgement gate. No email collection,
database or simulation archive exists. ATB hosting remains retired. See `docs/DEPLOYMENT_AND_ROLLBACK.md` and
PACK_PAGE `vm/ethylene/README.md` for deployment and rollback.

This project is a web-based scientific model for simulating gas concentrations in modified-atmosphere packaging (MAP) for avocados. It converts the validated desktop calculation workflow into a user-friendly web interface suitable for local use or container deployment.

The application predicts the concentration of **ethylene (C₂H₄)**, **oxygen (O₂)**, and **carbon dioxide (CO₂)** inside an avocado package over a defined storage period, considering parameters such as fruit mass, temperature, package perforations, and the presence of an ethylene scavenger.

This work is based on the model published in *Postharvest Biology and Technology*:

> “A model integrating fruit physiology, perforation, and scavenger for prediction of ethylene accumulation in fruit packages.” *Postharvest Biology and Technology, 209* (2024), 112734.
> [https://doi.org/10.1016/j.postharvbio.2023.112734](https://doi.org/10.1016/j.postharvbio.2023.112734)

---

## ⚙️ Project History

Originally developed in **Matlab**, then converted to **Python** with a GUI, and finally adapted as a **web application** for easier use and visualization.

**Screenshot:**

![Main interface of the web application](static/img/avocado.svg)

---

## 🌐 Prerequisites

* Python 3.7 or newer
* A modern web browser (Chrome, Firefox, Edge, etc.)

---

## 📂 File Structure

```
ethylene-avocado-webapp/
├── app.py
├── calculations.py
├── requirements.txt
├── Procfile
├── templates/
│   ├── base.html
│   └── index.html
└── static/
    ├── css/
    │   └── style.css
    ├── js/
    │   └── script.js
    └── img/
        ├── logo.svg
        └── avocado.svg
```

---

## ⚙️ Installation

1. **Navigate to the project directory:**

```sh
cd C:\path\to\ethylene-avocado-webapp
```

2. **Create and activate a Python virtual environment (recommended):**

```sh
# Windows
python -m venv venv
venv\Scripts\activate

# macOS/Linux
python3 -m venv venv
source venv/bin/activate
```

3. **Install the required packages:**

```sh
pip install -r requirements.txt
```

**`requirements.txt` content:**

```
Flask==3.0.3
numpy==1.26.4
matplotlib==3.8.4
Pillow==10.3.0
```

---

## 🚀 Running the Application

1. Ensure you are in the project directory and your virtual environment is activated.
2. Run the Flask application:

```sh
python app.py
```

3. The terminal will indicate that the server is running, typically on `http://127.0.0.1:5000`.
4. Open your browser and navigate to:

[http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## ⚙️ Using the Web Application

1. The page loads with default values in the **Input Parameters** form.
2. Adjust the input parameters (e.g., fruit mass, temperature, storage time) according to your simulation needs.
3. Click the **"Update Plots"** button to run the simulation.
4. The graphs display the predicted gas concentrations over the selected storage period.
5. If an input is outside the model’s valid range, a warning message will appear below the form.
6. Click **"Reset"** to clear all inputs and reset the plots.

---

## 📄 License

This project is intended for educational and research purposes. Please cite the original publication if you use the model in your work.
# Supply-chain scenarios

The footer introduces scenario exploration: “Explore packaging scenarios” and
“Compare temperature profiles, package settings and gas changes over time.”

Point navigation displays a 1-based point number/total, decimal day and elapsed
`days hh:mm:ss` and cumulative decimal hours from zero. Previous/Next stop at the ends. Selecting a point
never edits the profile, invalidates exports or sends a worker/server request.
Times are rounded to the nearest second for display only, including fractional
final days. Selection is clamped after duration/density changes. The guide and
accessible point labels use the same information as the visible summary.
The dropdown uses concise labels such as `3/6 · D2 00:00 · 48h`: point/total,
elapsed whole day, time within that day, and cumulative time. Seconds appear
when nonzero; cumulative units are hours, or minutes/seconds for short periods.
The full decimal-day/clock/hour information remains in the summary, tooltip
and accessible description. Short labels must fit at the supported mobile widths.

The always-freeform profile starts flat at 5 °C. The balanced input
panel uses a two-column grid with spaced labels, 44 px controls, short selectors
and optional Show sliders. Narrow screens use readable rows and normal page
scrolling; no options are clipped or trapped in an internal scroll area.
The header and favicon share one small static blue/green avocado SVG. The former
animated package, pause control and generated PNG derivatives have been retired;
the original supplied PowerPoint remains untouched. No new runtime dependency.

Defaults: avocado, fruit mass 0.5 kg, temperature 5 °C, perforation diameter 100 µm,
20 perforations, scavenger 0 g, package volume 1 L, duration 5 days; auto update on.
Leave the profile flat for constant storage or edit the supply chain. Click anywhere in
the plot to add a change, or use Add change. Drag any handle in both directions;
changes may cross neighbours and are kept in chronological order. Type exact
elapsed hours and temperature, or use the slider/keyboard. Left/Right moves one
minute (Shift: one hour), Up/Down edits temperature; Delete removes an interior
change. End times remain at zero and the selected duration; endpoint temperatures
are editable. Duplicate times cannot represent two temperatures: select the
existing change or choose another time. Maximum 151 changes over 15 days.

There are no mode/density selectors. Flattening can be undone. Undo/redo stores at most 30 profile
edits in memory; a complete drag is one edit and cancelled touch gestures revert.
Duration changes preserve interior times, sample a new endpoint when shortened,
and hold the final temperature on extension. Extension at capacity is rejected
without losing changes. Duration/input resets clear incompatible undo history.
Reloading/resetting clears profile history. No storage, network or new polling is used.

The editor also retains a selected-point slider and a typed
temperature field (0–30 °C, decimal values supported). Invalid/empty drafts are
not applied; the last accepted point is retained. The slider and typed field
stay synchronized, including resampled fractional temperatures. Temperature
uses shape-preserving cubic Hermite interpolation (PCHIP) at each one-second
model step, without moving selected points or overshooting adjacent values. The
editor curve, worker and CSV use one shared JS helper; Python fallback matches.
Legacy callers without `TemperatureInterpolation` keep linear interpolation;
the UI explicitly sends `smooth`. No gas equations or time steps change. Changing
duration preserves change times where possible; extension holds its last value.
Flatten restores the scalar temperature. Nothing is retained.

Rate dropdowns compare fruit CO₂ respiration and ethylene production at 20.9%
reference oxygen, independently of the scenario; actual end-of-package rates use
the simulated oxygen and final temperature. CO₂ rate uses RQ=0.85. Units are mL
CO₂ kg⁻¹ h⁻¹ and µL C₂H₄ kg⁻¹ h⁻¹, not package concentration. Variable-temperature
use extends the constant-condition model and requires experimental validation.
CSV includes the same interpolated temperature alongside the bounded gas samples.

Freeform checks: `npm run test:editor` (19 pure state contracts) and
`node tools/freeform_acceptance.cjs [url]` (browser gestures and recovery).

## Fresh commodity reference explorer

The selector contains 20 important commodities, with avocado selected initially.
Avocado retains its original full package solver. The other 19 show published
air-rate ranges (CO₂ and ethylene where finite data exist), batch rates, full-time
temperature-journey envelopes and linked sources. They do **not** run avocado
kinetics under a different fruit name. Source coverage, cultivar/stage and missing
or censored rates are explicit. Unsupported temperatures create gaps, not zeros.
Avocado's own UC Davis comparison data and original package-model paper are linked
below the numerical results, including the original published PDF link.

`static/commodities.json` is the versioned evidence catalog. No source images,
article copies, tracking or remote API requests are loaded. Each commodity has a
brief animated local illustration with reduced-motion support. Read
`docs/COMMODITY_EVIDENCE.md` for interpolation, units, evidence limitations and
publisher reuse restrictions. No full non-avocado package model is claimed.

Run `node tools/test-commodity-rates.cjs` and
`node tools/commodity_acceptance.cjs [url]` alongside all original regressions.
CSV/copy exports distinguish reference air rates from package concentrations and
include source links. Calculation remains local, bounded and stateless. The UI
uses 0–30 °C freeform temperatures; legacy scalar API limits remain unchanged.
