import math
import numpy as np

def validate_temperature_profile(params):
    """Validate the bounded supply-chain profile and interpolation mode."""
    if params.get("TemperatureInterpolation", "linear") not in ("linear", "smooth"):
        raise ValueError("Temperature interpolation must be linear or smooth.")
    profile = params.get("TemperatureProfile")
    points = params.get("TemperaturePointsPerDay", 1)
    if not isinstance(points, (int, float)) or not math.isfinite(points) or int(points) != points or not 1 <= points <= 10:
        raise ValueError("Temperature points per day must be an integer from 1 to 10.")
    if profile is None:
        return None
    duration = float(params["Test_days"])
    if not isinstance(profile, list) or not 2 <= len(profile) <= 151:
        raise ValueError("Temperature profile must contain 2 to 151 points.")
    previous = -1.0
    for point in profile:
        if not isinstance(point, dict):
            raise ValueError("Invalid temperature profile point.")
        day, temperature = point.get("day"), point.get("temperature")
        if not isinstance(day, (int, float)) or not isinstance(temperature, (int, float)) or not math.isfinite(day) or not math.isfinite(temperature) or not previous < day <= duration or not 0 <= temperature <= 30:
            raise ValueError("Profile days must increase within the duration; temperatures must be 0 to 30 °C.")
        previous = day
    if profile[0]["day"] != 0 or abs(profile[-1]["day"] - duration) > 1e-10:
        raise ValueError("Temperature profile must cover day zero through the selected duration.")
    return profile


def temperature_slopes(profile):
    """PCHIP derivatives preserve flat sections, knots and local extrema."""
    days = np.asarray([point["day"] for point in profile], dtype=float)
    values = np.asarray([point["temperature"] for point in profile], dtype=float)
    widths = np.diff(days)
    secants = np.diff(values) / widths
    slopes = np.zeros(len(profile), dtype=float)
    if len(profile) == 2:
        slopes[:] = secants[0]
        return slopes
    for index in range(1, len(profile) - 1):
        before, after = secants[index - 1], secants[index]
        if before == 0 or after == 0 or np.sign(before) != np.sign(after):
            continue
        first = 2 * widths[index] + widths[index - 1]
        second = widths[index] + 2 * widths[index - 1]
        slopes[index] = (first + second) / (first / before + second / after)

    def endpoint(first_width, second_width, first_secant, second_secant):
        slope = ((2 * first_width + second_width) * first_secant - first_width * second_secant) / (first_width + second_width)
        if np.sign(slope) != np.sign(first_secant):
            return 0.0
        if np.sign(first_secant) != np.sign(second_secant) and abs(slope) > 3 * abs(first_secant):
            return 3 * first_secant
        return slope

    slopes[0] = endpoint(widths[0], widths[1], secants[0], secants[1])
    slopes[-1] = endpoint(widths[-1], widths[-2], secants[-1], secants[-2])
    return slopes


def interpolate_temperature(profile, days, mode="linear"):
    """Evaluate bounded interpolation without changing any selected knot value.

    Legacy callers keep linear interpolation. Smooth callers use shape-preserving
    cubic Hermite interpolation; two points remain a straight line.
    """
    if mode not in ("linear", "smooth"):
        raise ValueError("Temperature interpolation must be linear or smooth.")
    knots = np.asarray([point["day"] for point in profile], dtype=float)
    values = np.asarray([point["temperature"] for point in profile], dtype=float)
    days = np.clip(np.asarray(days, dtype=float), knots[0], knots[-1])
    if mode == "linear" or len(profile) == 2:
        return np.interp(days, knots, values)
    slopes = temperature_slopes(profile)
    indices = np.clip(np.searchsorted(knots, days, side="right") - 1, 0, len(profile) - 2)
    widths = knots[indices + 1] - knots[indices]
    fraction = (days - knots[indices]) / widths
    square, cube = fraction * fraction, fraction * fraction * fraction
    start, end = values[indices], values[indices + 1]
    interpolated = ((2 * cube - 3 * square + 1) * start
                    + (cube - 2 * square + fraction) * widths * slopes[indices]
                    + (-2 * cube + 3 * square) * end
                    + (cube - square) * widths * slopes[indices + 1])
    return np.clip(interpolated, np.minimum(start, end), np.maximum(start, end))


def production_rates(temperature, oxygen=0.209):
    """Instantaneous model rates at the specified oxygen fraction, per kg per hour."""
    kelvin = temperature + 273.15
    oxygen_rate = 5.96e8 * math.exp(-36275 / (8.314472 * kelvin)) * oxygen ** 0.75
    return {"temperature_c": temperature, "oxygen_fraction": oxygen,
            "oxygen_consumption_ml_kg_h": oxygen_rate,
            "respiration_co2_ml_kg_h": oxygen_rate * 0.85,
            "ethylene_production_ul_kg_h": 1.19e12 * math.exp(-63836 / (8.314472 * kelvin)) * oxygen ** 0.93}


def temperature_coefficients(temperature, diameter, perforations):
    kelvin = temperature + 273.15
    ko = 5.96e8 * math.exp(-36275 / (8.314472 * kelvin))
    ke = 1.19e12 * math.exp(-63836 / (8.314472 * kelvin))
    decay = math.exp(-0.695197 * math.exp(-(22871.97195 / 8.314472) * (1 / kelvin - 1 / 294.81)) / 3600)
    if diameter <= 0:
        return ko, ke, 0.0, 0.0, 0.0, decay
    te = perforations * ((0.04 * 7.2) + ((2.4382e-6 * kelvin ** 1.81) / (7.2 ** 0.05 * 0.003 ** 0.25 * diameter ** 0.8))) * (0.78539816339 * diameter ** 2) * 3600
    to = perforations * ((kelvin ** 1.724 * 1.00909e-5) / diameter) * (0.78539816339 * diameter ** 2) * 3600
    return ko, ke, to, 3 * to, te, decay

def run_simulation(params):
    """
    Runs the exact same model logic as your Tkinter version.
    Returns a dict with arrays for plotting and any extra info.
    """
    if params.get("Commodity", "avocado") != "avocado" or params.get("PackageBasis", "study") != "study":
        from commodity_models import simulate_case
        return simulate_case(params)
    # Unpack params
    Wp = float(params["Wp"])  # kg
    StorageTemperature = float(params["StorageTemperature"])  # °C
    Perforationdiamicron = float(params["Perforationdiamicron"])  # µm
    NumberofPerfo = float(params["NumberofPerfo"])
    mryan = float(params["mryan"])  # g
    Vl = float(params["Vl"])  # L
    Test_days = float(params["Test_days"])  # days
    profile = validate_temperature_profile(params)
    temperatures = None
    if profile is not None:
        # The reference time grid starts one second after zero. Coefficients for
        # each integration step use its start time, starting at day zero.
        temperatures = interpolate_temperature(profile, np.arange(int((Test_days * 24) / (1 / 3600))) / 86400,
                                               params.get("TemperatureInterpolation", "linear"))

    # Error checks (identical to original)
    V_headspace_check = Vl * 1000 - (Wp / 0.001)  # mL
    errors = []
    if V_headspace_check < 100:
        errors.append("⚠︎ Headspace volume (V) must be at least 100 mL.")
    if NumberofPerfo > 200:
        errors.append("⚠︎ Number of perforations must be ≤ 200.")
    if Perforationdiamicron > 900:
        errors.append("⚠︎ Perforation diameter must be ≤ 900 microns.")
    if Wp > 6:
        errors.append("⚠︎ Weight of avocados must be ≤ 6 kg.")
    if StorageTemperature > 30:
        errors.append("⚠︎ Storage temperature must be ≤ 30°C.")
    if Test_days > 15:
        errors.append("⚠︎ Time must be ≤ 15 days.")
    if mryan > 5:
        errors.append("⚠︎ Scavenger mass must be ≤ 5 g.")

    if errors:
        return {"errors": errors}

    # Proceed with identical calculations
    Perfodiameter = Perforationdiamicron / 10000.0  # convert µm→cm? (your original divides by 10000)
    Vp = Vl * 1000.0  # mL

    density = 0.001  # kg/mL
    Vf = Wp / density  # mL
    V = Vp - Vf  # Headspace volume, mL

    # Storage parameters
    AirVelocity = 7.2  # cm s^-1
    L = 0.003  # cm

    T = StorageTemperature + 273.15  # K
    R = 8.314472  # J mol^-1 K^-1

    # O2 consumption
    ko2ref = 5.96e8
    ao2 = 0.75
    Eao2 = 36275
    ko2 = ko2ref * math.exp(-(Eao2 / (R * T)))  # mL kg^-1 h^-1

    # C2H4 production
    kc2h4ref = 1.19e12
    ac2h4 = 0.93
    Eac2h4 = 63836
    kc2h4 = kc2h4ref * math.exp(-(Eac2h4 / (R * T)))  # µL kg^-1 h^-1

    # Scavenger parameters
    Earyan = 22871.97195
    Kryanref = 0.695197
    Kryan = Kryanref * math.exp(-(Earyan / R) * ((1.0 / T) - (1.0 / 294.81)))
    qryanmax0 = 2.842475151  # L kg^-1 of scavenger
    qryanmax = qryanmax0 * (mryan / 1000.0) * (10**6) / (V / 1000.0)  # ppm

    if Perfodiameter <= 0:
        TotalTransethy = 0.0
        TotalTransoxy = 0.0
        TotalTransco2 = 0.0
    else:
        # Transmission via perforations
        Transethy = ((0.04 * AirVelocity) + (((2.4382e-6) * (T**1.81)) /
                        ((AirVelocity**0.05) * (L**0.25) * (Perfodiameter**0.8)))) * \
            (0.78539816339 * (Perfodiameter**2)) * 3600.0

        Transoxy = (((T**1.724) * 1.00909e-5) /
                    (Perfodiameter)) * (0.78539816339 * (Perfodiameter**2)) * 3600.0

        TotalTransethy = NumberofPerfo * Transethy
        TotalTransoxy = NumberofPerfo * Transoxy
        TotalTransco2 = 3.0 * TotalTransoxy  # CO2 transmission = 3×O2

    # Time grid
    dur = Test_days * 24.0  # h
    t = 1.0 / 3600.0  # h
    NS = int(dur / t)

    # Preallocate (NumPy for memory locality)
    yo2 = np.zeros(NS + 1, dtype=float)
    yc2h4 = np.zeros(NS + 1, dtype=float)
    yco2 = np.zeros(NS + 1, dtype=float)

    Ro2 = np.zeros(NS + 1, dtype=float)
    Rc2h4 = np.zeros(NS + 1, dtype=float)

    TransmissionRateOxy = np.zeros(NS + 1, dtype=float)
    TransmissionRateEthy = np.zeros(NS + 1, dtype=float)
    TransmissionRateCO2 = np.zeros(NS + 1, dtype=float)

    ChangeInOxy = np.zeros(NS + 1, dtype=float)
    ChangeInEthy = np.zeros(NS + 1, dtype=float)
    ChangeInCO2 = np.zeros(NS + 1, dtype=float)

    rro2 = np.zeros(NS + 1, dtype=float)
    epr = np.zeros(NS + 1, dtype=float)

    times = t + np.zeros(NS + 1, dtype=float)
    timesinhr = np.cumsum(times)

    # Initial conditions (moved outside the loop to speed up; logic unchanged)
    yo2[0] = 0.209  # 20.9%
    yc2h4[0] = 0.0  # 0 ppm
    yco2[0] = 0.0   # 0%

    RQ = 0.85  # same assumption

    # Local vars for speed
    V_local = V
    t_local = t
    TEO = TotalTransoxy
    TEC = TotalTransco2
    TEE = TotalTransethy
    ao2_local = ao2
    ac2h4_local = ac2h4
    ko2_local = ko2
    kc2h4_local = kc2h4
    previous_temperature = StorageTemperature
    if profile is not None:
        previous_temperature = None
    scavenger_decay = None if temperatures is None else np.empty(NS)

    # Core loop (same recurrence relations)
    for i in range(NS):
        if temperatures is not None:
            temperature = float(temperatures[i])
            if temperature != previous_temperature:
                ko2_local, kc2h4_local, TEO, TEC, TEE, decay = temperature_coefficients(temperature, Perfodiameter, NumberofPerfo)
                previous_temperature = temperature
            scavenger_decay[i] = decay
        # O2
        Ro2[i] = -(ko2_local * (yo2[i] ** ao2_local) * Wp * t_local / V_local)
        if Perfodiameter <= 0:
            TransmissionRateOxy[i] = 0.0
            TransmissionRateCO2[i] = 0.0
        else:
            TransmissionRateOxy[i] = (TEO * t_local * (yo2[0] - yo2[i])) / V_local
            TransmissionRateCO2[i] = (TEC * t_local * (0.0 - yco2[i])) / V_local

        ChangeInOxy[i] = Ro2[i] + TransmissionRateOxy[i]
        yo2[i + 1] = yo2[i] + ChangeInOxy[i]
        if yo2[i + 1] < 0.0:
            yo2[i + 1] = 0.0

        # CO2 (from RQ and transmission)
        ChangeInCO2[i] = (-Ro2[i] * RQ) + TransmissionRateCO2[i]
        yco2[i + 1] = yco2[i] + ChangeInCO2[i]
        if yco2[i + 1] < 0.0:
            yco2[i + 1] = 0.0

        # Ethylene
        Rc2h4[i] = (kc2h4_local * (yo2[i] ** ac2h4_local) * Wp * t_local) / (V_local / 1000.0)
        if Perfodiameter <= 0:
            TransmissionRateEthy[i] = 0.0
        else:
            TransmissionRateEthy[i] = -(TEE * t_local * (yc2h4[i] - yc2h4[0])) / V_local

        ChangeInEthy[i] = Rc2h4[i] + TransmissionRateEthy[i]
        yc2h4[i + 1] = yc2h4[i] + ChangeInEthy[i]
        if yc2h4[i + 1] < 0.0:
            yc2h4[i + 1] = 0.0

        # Rates
        rro2[i] = ko2_local * (yo2[i] ** ao2_local)
        epr[i] = kc2h4_local * (yo2[i] ** ac2h4_local)

    # Outputs
    Oxy = yo2
    Ethy = yc2h4
    CO2 = yco2
    TimeInHours = timesinhr
    TimesInDays = TimeInHours / 24.0

    # Ethylene removal with scavenger (same recursion)
    resultethy = np.zeros(len(Ethy), dtype=float)
    for i in range(1, len(Ethy)):
        decay = math.exp(-Kryan * t_local) if scavenger_decay is None else scavenger_decay[i - 1]
        resultethy[i] = (Ethy[i] - (Ethy[i - 1] - resultethy[i - 1])) * decay

    ethyleneremovedwithtime = Ethy - resultethy

    if mryan <= 0:
        FinalEthy = Ethy.copy()
        RemainedScavengerCapacity = qryanmax  # not used but kept
        TimeAtWhichScavengerFinishedItsCapacity = None
    else:
        if ethyleneremovedwithtime[-1] <= qryanmax:
            FinalEthy = resultethy
            RemainedScavengerCapacity = qryanmax - ethyleneremovedwithtime[-1]
            TimeAtWhichScavengerFinishedItsCapacity = None
        else:
            idx = int(np.argmax(ethyleneremovedwithtime > qryanmax))
            firstpart1 = ethyleneremovedwithtime[:idx]
            secondpart1 = ethyleneremovedwithtime[idx:]
            secondpart2 = secondpart1 - qryanmax

            firstpart = resultethy[:len(firstpart1)]
            secondpart = firstpart[-1] + secondpart2
            FinalEthy = np.concatenate((firstpart, secondpart))
            RemainedScavengerCapacity = 0.0
            TimeAtWhichScavengerFinishedItsCapacity = (TimesInDays[len(firstpart1)]
                                                       if len(TimesInDays) > len(firstpart1)
                                                       else None)

    FinalEthy[FinalEthy < 0.0] = 0.0

    # axis limits as per your plotting
    xlim_days = Test_days

    return {
        "errors": [],
        "TimesInDays": TimesInDays,
        "Oxy_pct": Oxy * 100.0,
        "CO2_pct": CO2 * 100.0,
        "FinalEthy_ppm": FinalEthy,
        "xlim_days": xlim_days,
        "scavenger_done_day": TimeAtWhichScavengerFinishedItsCapacity,
        "rem_scavenger_capacity_ppm": RemainedScavengerCapacity,
        "qryanmax_ppm": qryanmax,
        "end_rates": production_rates(profile[-1]["temperature"] if profile else StorageTemperature, float(Oxy[-1])),
    }
