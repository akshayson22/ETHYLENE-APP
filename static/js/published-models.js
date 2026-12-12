/* Allowlisted published equation kernels. No solver, storage or expression eval. */
"use strict";
(function (root) {
  const GAS_CONSTANT = 8.314462618;
  const REFERENCE_PRESSURE_PA = 101325;
  const REFERENCE_TEMPERATURE_K = 273.15;

  function number(value, name, minimum = null, strict = false) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`${name} must be a finite number.`);
    }
    if (minimum !== null && (strict ? value <= minimum : value < minimum)) {
      throw new Error(`${name} is outside its supported range.`);
    }
    return value;
  }

  function parameter(params, name, positive = true) {
    if (!params || typeof params !== "object" || !(name in params)) {
      throw new Error(`Missing published parameter: ${name}.`);
    }
    return number(params[name], name, 0, positive);
  }

  function arrhenius(params, prefix, kelvin) {
    const amplitude = parameter(params, `${prefix}_A`);
    const energy = parameter(params, `${prefix}_Ea_kJ`, false) * 1000;
    const result = amplitude * Math.exp(-energy / (GAS_CONSTANT * kelvin));
    if (!Number.isFinite(result) || result <= 0) {
      throw new Error("Published kinetic constant is not finite and positive.");
    }
    return result;
  }

  function mmuRates(params, kelvin, oxygen, co2) {
    const rates = {};
    for (const [gas, key] of [["O2", "o2"], ["CO2", "co2"], ["C2H4", "ethylene"]]) {
      const coefficients = params?.[gas];
      const maximum = arrhenius(coefficients, "V", kelvin);
      const michaelis = arrhenius(coefficients, "Km", kelvin);
      const inhibition = gas === "C2H4" ? 1 : 1 + co2 / arrhenius(coefficients, "Ki", kelvin);
      const nativeRate = maximum * oxygen / (michaelis + oxygen * inhibition);
      rates[key] = nativeRate / 24 * (gas === "C2H4" ? 1000 : 1);
    }
    return rates;
  }

  function pearRates(params, kelvin, oxygen, stage, density) {
    density = number(density, "Pear density (kg/m³)", 0, true);
    const stages = params?.stages;
    if (!stages || typeof stage !== "string" || !Object.hasOwn(stages, stage)) {
      throw new Error("Select an explicitly supported pear storage stage.");
    }
    const maxima = stages[stage];
    if (!Array.isArray(maxima) || maxima.length !== 2) throw new Error("Invalid stage-specific pear maxima.");
    const oxygenMaximum = number(maxima[0], "Pear oxygen maximum", 0, true);
    const ethyleneMaximum = number(maxima[1], "Pear ethylene maximum", 0, true);
    const reference = parameter(params, "Tref_K");
    const atTemperature = (value, key) => value * Math.exp(-parameter(params, key, false) / GAS_CONSTANT * (1 / kelvin - 1 / reference));
    const vo = atTemperature(oxygenMaximum * 1e-6, "Ea_O2_J");
    const ve = atTemperature(ethyleneMaximum * 1e-9, "Ea_Eth_J");
    const vf = atTemperature(parameter(params, "Vferm_umol_m3_s", false) * 1e-6, "Ea_ferm_J");
    const kmO = parameter(params, "Km_O2_mol_m3");
    const kmE = parameter(params, "Km_Eth_mol_m3");
    const kmF = parameter(params, "Km_ferm_mol_m3");
    const diffusion = parameter(params, "P_O2_m_s") * parameter(params, "area_volume_m_inv");
    const external = oxygen * REFERENCE_PRESSURE_PA / (GAS_CONSTANT * kelvin);
    let low = 0, high = external;
    // Published Eq. 8: oxidative respiration only, no added ethylene sink.
    for (let iteration = 0; iteration < 90; iteration++) {
      const internal = (low + high) / 2;
      const oxidative = vo * internal / (kmO + internal);
      if (diffusion * (external - internal) > oxidative) low = internal;
      else high = internal;
    }
    const internal = (low + high) / 2;
    const oxidative = vo * internal / (kmO + internal);
    const fermentative = vf / (1 + internal / kmF);
    const carbonDioxide = parameter(params, "RQox") * oxidative + fermentative;
    const ethylene = ve * internal / (kmE + internal);
    const volumePerMole = GAS_CONSTANT * REFERENCE_TEMPERATURE_K / REFERENCE_PRESSURE_PA;
    const conversion = volumePerMole * 3600 / density;
    return { o2: oxidative * conversion * 1e6, co2: carbonDioxide * conversion * 1e6, ethylene: ethylene * conversion * 1e9 };
  }

  function evaluatePublished(model, temperature, oxygen, co2, stage = null, density = null) {
    const kelvin = number(temperature, "Temperature") + 273.15;
    if (kelvin <= 0) throw new Error("Temperature must be above absolute zero.");
    oxygen = number(oxygen, "Oxygen fraction", 0);
    co2 = number(co2, "Carbon dioxide fraction", 0);
    if (oxygen + co2 > 1) throw new Error("Gas fractions must sum to no more than one.");
    if (!model || typeof model !== "object") throw new Error("Invalid published model.");
    let result;
    if (model.family === "mmu_arrhenius") result = mmuRates(model.params, kelvin, oxygen, co2);
    else if (model.family === "pear_static") result = pearRates(model.params, kelvin, oxygen, stage, density);
    else throw new Error("Unsupported published equation family.");
    if (Object.values(result).some(value => !Number.isFinite(value) || value < 0)) {
      throw new Error("Published equations produced a nonphysical rate.");
    }
    return result;
  }

  const api = { evaluatePublished };
  if (typeof module !== "undefined") module.exports = api;
  else root.PublishedModels = api;
})(globalThis);
