/* Source-scoped evidence estimates; separate from all package and catalog models. */
"use strict";
(function(root) {
  const finite = value => typeof value === "number" && Number.isFinite(value);
  const unavailable = () => ({o2:null, co2:null, ethylene:null});

  function interpolateLogRange(left, right, fraction) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== 2 || right.length !== 2 ||
        [...left, ...right].some(value => !finite(value) || value <= 0)) {
      throw new Error("Invalid positive range anchors in research evidence.");
    }
    return left.map((value, index) => value * Math.exp(fraction * Math.log(right[index] / value)));
  }

  function evaluate(model, temperature) {
    const evidence = model?.research_evidence;
    if (!evidence) return null;
    if (!finite(temperature) || !Array.isArray(evidence.anchors) || evidence.anchors.length < 2) {
      throw new Error("Research evidence or selected temperature is invalid.");
    }
    const [minimum, maximum] = evidence.temperature_c;
    const supported = evidence.kind === "reported_points" ? null :
      finite(minimum) && finite(maximum) && maximum > minimum &&
      temperature >= minimum && temperature <= maximum;
    const result = {
      kind:evidence.kind,
      temperature_c:temperature,
      supported,
      estimates:unavailable()
    };

    if (evidence.kind === "two_point_arrhenius" && supported) {
      const [a, b] = evidence.anchors;
      const gasRate = gas => {
        const first = a[gas], last = b[gas];
        if (![a.temperature_c, b.temperature_c, first, last].every(finite) ||
            a.temperature_c <= 0 || b.temperature_c <= a.temperature_c || first <= 0 || last <= 0) {
          throw new Error("Invalid Arrhenius anchors in research evidence.");
        }
        const gasConstant = 8.314462618;
        const firstKelvin = a.temperature_c + 273.15;
        const lastKelvin = b.temperature_c + 273.15;
        const currentKelvin = temperature + 273.15;
        const activationEnergy = -gasConstant * Math.log(last / first) /
          (1 / lastKelvin - 1 / firstKelvin);
        return first * Math.exp(-activationEnergy / gasConstant *
          (1 / currentKelvin - 1 / firstKelvin));
      };
      result.estimates = {o2:gasRate("o2"), co2:gasRate("co2"), ethylene:null};
    } else if (evidence.kind === "log_linear_ranges" && supported) {
      const [a, b] = evidence.anchors;
      const fraction = (temperature - a.temperature_c) / (b.temperature_c - a.temperature_c);
      result.estimates = {
        o2:interpolateLogRange(a.o2, b.o2, fraction),
        co2:interpolateLogRange(a.co2, b.co2, fraction),
        ethylene:null
      };
    } else if (!(["reported_points", "two_point_arrhenius", "log_linear_ranges"].includes(evidence.kind))) {
      throw new Error("Unknown research evidence method.");
    }
    return result;
  }

  const api = {evaluate};
  if (typeof module !== "undefined") module.exports = api;
  else root.CommodityEvidence = api;
})(globalThis);
