/* Read-only explanation of the local kernels. Use registry coefficients, not a second dataset. */
'use strict';
window.showCommodityMethods = function(item, model, registry) {
  const panel = document.getElementById('modelMethods');
  const body = document.getElementById('methodBody');
  panel.hidden = false;
  document.getElementById('methodTitle').textContent = item.name + ' · equations and units';

  function build() {
    body.replaceChildren();
    function add(tag, text) {
      const node = document.createElement(tag);
      node.textContent = text;
      body.append(node);
    }
    const heading = text => add('h3', text);
    const note = text => add('p', text);
    const equation = text => add('code', text);
    const legacy = model.family === 'legacy';
    const shared = document.getElementById('packageBasis')?.value === 'shared';
    const film = registry.package_transports?.[shared ? 'feijoa_map_12c' : model.package_transport_key];
    const reference = model.family === 'reference';
    const p = model.params;

    heading('Reading the equations');
    note('θ is temperature in °C. T = θ + 273.15 K. Time on the chart is in days. Rates use one kilogram of fresh produce per hour.');
    note('rO = oxygen consumed and rC = carbon dioxide produced (mL kg⁻¹ h⁻¹). rE = ethylene produced (µL kg⁻¹ h⁻¹).');
    if (!reference) {
      note('x and y are O₂ and CO₂ volume fractions (% divided by 100). RQ = rC / rO, dimensionless when rO > 0. Gas constant R = ' +
        (legacy ? 8.314472 : registry.gas_constant_J_mol_K) + ' J mol⁻¹ K⁻¹.');
      note('Supported temperature: ' + model.temperature.join('–') + ' °C. ' + model.scope);
    }

    if (legacy) {
      heading('Hass avocado · Sonawane et al. and app assumptions');
      equation('rO = 5.96 × 10⁸ exp(−36275 / (RT)) x⁰·⁷⁵\nrC = 0.85 rO\nrE = 1.19 × 10¹² exp(−63836 / (RT)) x⁰·⁹³');
      note('Table 1 reports rounded activation energies; the app retains its existing values in J mol⁻¹. The ethylene prefactor converts from mL to µL (×1000). CO₂ uses an assumed RQ of 0.85, not a separately fitted response. Comparison cards use x = 0.209; the package uses its evolving oxygen fraction.');
    } else if (model.family === 'mmu_arrhenius') {
      heading('Published gas kinetics · Michaelis–Menten and Arrhenius');
      equation('P(T) = A exp(−1000 Eₐ / (RT))\nvO, vC = V x / [Km + x (1 + y / Ki)]\nvE = V x / (Km + x)');
      note('Evaluate each gas separately. V and v are mL kg⁻¹ day⁻¹, Km and Ki are fractions. A has the units of its parameter. Each pair below gives A and Eₐ (kJ mol⁻¹).');
      for (const [gas, params] of Object.entries(p)) {
        const pairs = ['V','Km','Ki'].filter(k => k + '_A' in params)
          .map(k => k + ': ' + params[k + '_A'] + ' / ' + params[k + '_Ea_kJ']);
        equation(gas + ' · ' + pairs.join('  ·  '));
  }
      equation('rO = vO / 24    rC = vC / 24    rE = 1000 vE / 24');
      note('Rate profile: up to ' + model.max_package_hours + ' h. Package: up to ' + model.package_validation_hours + ' h. Gas and temperature limits still apply.');
    } else if (model.family === 'pear_static') {
      heading('Published pear physiology · static stage approximation');
      note('Stage maxima at ' + p.Tref_K + ' K: oxygen in µmol m⁻³ s⁻¹ and ethylene in nmol m⁻³ s⁻¹, per tissue volume. Harvest ethylene is supported only at 18 °C.');
      for (const [stage, pair] of Object.entries(p.stages)) equation(stage + ' · ' + pair.join(' / '));
      equation('Vᵢ = Vᵢ,ref exp[−Eᵢ (1/T − 1/' + p.Tref_K + ') / R]');
      note('Convert O₂ and fermentation maxima by 10⁻⁶ and ethylene by 10⁻⁹ to mol m⁻³ s⁻¹. Fermentation maximum: ' + p.Vferm_umol_m3_s + ' µmol m⁻³ s⁻¹. E for O₂, fermentation and ethylene (J mol⁻¹): ' + [p.Ea_O2_J,p.Ea_ferm_J,p.Ea_Eth_J].join(', ') + '.');
      equation('Cext = 101325 x / (RT)\nP (A/V) (Cext − C) = qO = VO C / (KmO + C)\nqC = ' + p.RQox + ' qO + Vf / (1 + C / Kmf)\nqE = VE C / (KmE + C)');
      note('Solve for internal oxygen C between 0 and Cext by bisection. P = ' + p.P_O2_m_s + ' m s⁻¹; A/V = ' + p.area_volume_m_inv + ' m⁻¹. C, Cext and KmO, Kmf, KmE (' + [p.Km_O2_mol_m3,p.Km_ferm_mol_m3,p.Km_Eth_mol_m3].join(', ') + ') are in mol m⁻³.');
      equation('F = (R × 273.15 / 101325) × 3600 / ρ\nrO = 10⁶ F qO    rC = 10⁶ F qC    rE = 10⁹ F qE');
      note('ρ is measured tissue density (kg m⁻³). Gas volumes use 0 °C and 101325 Pa. This is not a dynamic enzyme-state calculation.');
    } else if (reference || model.family === 'range') {
      heading(reference ? 'Published observations · air only' : 'Published ranges · interpolation used in this app');
      if ([item.respiration,item.ethylene].some(series => series?.length > 1)) {
        equation('u = (θ − θ₁) / (θ₂ − θ₁)\nL = L₁ + u (L₂ − L₁)    H = H₁ + u (H₂ − H₁)');
        note('Interpolate lower L and upper H separately between adjacent temperatures in the linked reference table. Never extend beyond the data.');
      }
      if (item.ethylene_band) {
        const band = item.ethylene_band;
        note('Ethylene: ' + band.low + '–' + band.high + ' µL kg⁻¹ h⁻¹ across ' + band.from + '–' + band.to + ' °C, one reported band.');
      }
      if (reference) {
        note('Use reported points or bands only where available. Multiply a rate by mass (kg) for the batch rate per hour. Missing or censored rates are not zero. No package equation or RQ is applied.');
      } else {
        equation('rC = (LC + HC) / 2    rE = (LE + HE) / 2\nrO = rC / RQ');
        note('Illustrative midpoints, not fitted observations. RQ defaults to 1 unless entered. No response to altered gas concentrations is inferred; simulation stops outside the near-air screen.');
      }
    }

    const study = model.research_evidence;
    if (study) {
      heading('Separate study · not a package input');
      note(study.citation);
      if (study.kind === 'two_point_arrhenius') {
        equation('ln(r/r₁) = ln(r₂/r₁) (1/T − 1/T₁) / (1/T₂ − 1/T₁)');
      } else if (study.kind === 'log_linear_ranges') {
        equation('r = r₁ (r₂/r₁)^u    u = (θ − θ₁)/(θ₂ − θ₁)');
      } else note('Reported observations only; no fitted equation.');
      if (study.unit) note('r is a respiration rate (' + study.unit + '). Subscripts refer to the study temperature anchors shown with the results.');
    }
    if (!reference) {
      heading(shared ? 'Shared fixed-volume package' : 'Original package settings');
      note('W = produce mass (kg), V = ' + (legacy && !shared ? '1000 × package volume (L) − W / 0.001' : '1000 × measured free headspace (L)') +
        ' in mL. Step Δt = 1/3600 h. z is C₂H₄ in ppm. Default initial and ambient O₂ and CO₂ fractions a = 0.209, b = ' +
        (legacy && !shared ? '0' : '0.0004') + '; ambient and initial ethylene = 0. Display x and y as 100x and 100y (%).');
      note('N = hole count, d = diameter (µm) / 10000 in cm, A = πd²/4 in cm². G = gas conductance (mL h⁻¹).');
      const list = values => Object.entries(values).map(([k,v])=>k+' '+v).join(', ');
      heading('Shared perforation model · all produce');
      equation('Hₒ = 3600 N A (1.00909 × 10⁻⁵ T^1.724) / d\nH꜀ = 3 Hₒ\nHₑ = 3600 N A [0.04 v + 2.4382 × 10⁻⁶ T^1.81 / (v^0.05 L^0.25 d^0.8)]');
      note('H in mL h⁻¹. T in K follows the profile; air speed v = 7.2 cm/s. No holes means zero hole transfer. Threefold CO₂ transfer is an app assumption.');
      if (film) {
        equation('Gᵢ = Hᵢ + qᵢ S P / (24 l)    L = l / 10 cm');
        note('Film presets: area S = ' + film.effective_area_m2 + ' m², P = ' + film.pressure_atm + ' atm. Film permeability stays at its ' + film.temperature_anchor_c + ' °C reference. Custom films use your measurements.');
        for (const [name, material] of Object.entries(film.materials)) {
          note(name + ' · thickness l = ' + material.thickness_mm + ' mm; permeability q (cm³ mm m⁻² day⁻¹ atm⁻¹): ' + list(material.permeability_cm3_mm_m2_day_atm));
        }
      } else {
        equation('Gᵢ = Hᵢ    L = 0.003 cm');
      }
      heading('Published transfer equations for comparison · Eqs. 5–8');
      equation('Dₒ = 1.129 × 10⁻⁵ T^1.724    Dₑ = 8.731 × 10⁻⁶ T^1.81\nGₒ = 3600 N A × 0.893 Dₒ / d\nGₑ = 3600 N A [0.04 v + 0.5 Dₑ^1.05 / (v^0.05 L^0.25 d^0.8)]');
          note('D is diffusivity (cm²/s), v air speed (cm/s) and L thickness (cm). The legacy oxygen coefficient differs slightly. The printed ethylene correlation raises the entire diffusivity to 1.05, whereas the app retains the original temperature exponent 1.81.');
      note('Developed here: the avocado package transfer calculation is paired with each crop’s own rates and, where selected, film permeability. This is a package approximation, not a new fit to produce data.');
      if (film?.variable_headspace) {
        note(film.nitrogen_note);
        note('Default N₂/O₂ film ratios: ' + list(film.nitrogen_film_permeability_ratio_of_oxygen));
        equation('f = (x, y, z × 10⁻⁶, 1 − x − y − z × 10⁻⁶)\ns = W (−rO, rC, rE/1000, 0)\nnᵢ = V fᵢ + Δt [sᵢ + Gᵢ (fᵢ,air − fᵢ)]');
        note('In order: O₂, CO₂, C₂H₄ and N₂. s in mL h⁻¹, n in mL. Only for pressure balancing with open holes, add (V − Σnᵢ) times the incoming air fractions for a deficit or internal fractions for a surplus.');
        equation('V′ = Σnᵢ    fᵢ′ = nᵢ / V′    z′ = 10⁶ f′C₂H₄');
      } else {
        equation('x′ = x + Δt [Gₒ (a − x) − W rO] / V\ny′ = y + Δt [G꜀ (b − y) + W rC] / V\nz′ = z + Δt [1000 W rE − Gₑ z] / V');
      }
      if (legacy && !shared) {
        heading('Optional scavenger');
        equation('k = 0.695197 exp[−(22871.97195/R)(1/T − 1/294.81)]\nQ = 2.842475151 (mass in g / 1000) × 10⁶ / (V/1000)\nf′ = (z′ − z + f) exp(−k Δt)    removed = z′ − f′');
        note('k in h⁻¹, capacity Q and filtered concentration f in ppm. Without scavenger use z. If final removal exceeds capacity, use the pre-crossing filtered level plus removal above Q from the first crossing. Display nonnegative concentrations.');
      }
    }
    if ((!legacy || shared) && !reference) {
      if (!film) note(registry.package_balance_basis.notice);
      if (film) note('The film pressure factor above applies only to gas transfer through the film.');
      equation('Area under curve = Σ (gᵢ + gᵢ₊₁) Δt / 2');
      note('g is the gas concentration at each one-second step: O₂ and CO₂ in % (area in %·h), C₂H₄ in ppm (area in ppm·h).');
    }
    if (legacy && !shared) {
      heading('Numerical insights');
      equation('Exposure = Σ (zᵢ + zᵢ₊₁) Δt / 2    Mean = exposure / duration (h)');
      note('Use the displayed ethylene series (ppm) for exposure in ppm·h. The final 10% of the run, capped at 6 h, must cover at least 1 h for a stable tail.');
      equation('Stable if max − min over tail ≤ max(0.01 × |end|, ε)');
      note('ε = 0.02 percentage points for O₂ and CO₂ or 0.005 ppm for ethylene.');
    }
    heading('Temperature between changes');
    equation('u = (t − t₁)/h    h = t₂ − t₁\nθ = (2u³−3u²+1)θ₁ + (u³−2u²+u)h m₁ + (−2u³+3u²)θ₂ + (u³−u²)h m₂');
    note('t in days. Shape-preserving cubic interpolation with slopes m in °C/day, bounded by the adjacent temperatures. This profile is an app input, not a published physiological equation.');
    equation('dᵢ = (θᵢ₊₁ − θᵢ)/hᵢ\nw₁ = 2hᵢ + hᵢ₋₁    w₂ = hᵢ + 2hᵢ₋₁\nmᵢ = (w₁ + w₂)/(w₁/dᵢ₋₁ + w₂/dᵢ)');
    note('Interior slopes are zero at flat segments or changes of direction. Two points use the straight-line slope. At each end, take the nearest two intervals in order from that end:');
    equation('m = [(2h₀ + h₁)d₀ − h₀d₁]/(h₀ + h₁)');
    note('Set m to zero if its sign differs from d₀. If the two interval slopes differ in sign, cap |m| at 3|d₀|.');
  }
  body.replaceChildren();
  panel.ontoggle = () => { if (panel.open && !body.childElementCount) build(); };
  if (panel.open) build();
};
