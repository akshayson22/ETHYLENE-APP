from pathlib import Path
import os
import threading
import time
from collections import OrderedDict, deque

from flask import Flask, jsonify, render_template, request
import io
import base64
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from calculations import run_simulation
from presentation import PARAMETERS, parse_parameters, summarize
from commodity_models import CATALOG, REGISTRY, SELECTABLE

APP_BASE_PATH = os.environ.get("APP_BASE_PATH", "/ethyleneprediction").rstrip("/")
if APP_BASE_PATH not in {"", "/ethyleneprediction", "/researchapplications/ethyleneprediction"}:
    raise ValueError("Unsupported application base path")

app = Flask(
    __name__,
    static_url_path=f"{APP_BASE_PATH}/static"
)
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024
# Release switches: add reviewed IDs here, independently of equation visibility.
app.config.update(EXTRA_PRODUCE=(), SHOW_EQUATIONS=False)


def enabled_produce():
    return SELECTABLE.intersection({"avocado", *app.config["EXTRA_PRODUCE"]})


@app.context_processor
def simulation_controls():
    enabled = enabled_produce()
    catalog = {**CATALOG, "commodities": [c for c in CATALOG["commodities"] if c["id"] in enabled]}
    registry = {**REGISTRY, "models": {key: REGISTRY["models"][key] for key in enabled}}
    if len(enabled) == 1:
        registry["package_transports"] = {}
    return {"parameters": PARAMETERS, "commodity_catalog": catalog, "model_registry": registry,
            "avocado_only": len(enabled) == 1, "asset_version": release_sha()}


def release_sha():
    configured = os.environ.get("APP_RELEASE_SHA", "").strip()
    if configured:
        return configured
    git_dir = Path(__file__).resolve().parent / ".git"
    try:
        head = (git_dir / "HEAD").read_text(encoding="utf-8").strip()
        if not head.startswith("ref: "):
            return head
        reference = head[5:]
        loose = git_dir / reference
        if loose.is_file():
            return loose.read_text(encoding="utf-8").strip()
        for line in (git_dir / "packed-refs").read_text(encoding="utf-8").splitlines():
            if line.endswith(f" {reference}"):
                return line.split(" ", 1)[0]
    except (OSError, ValueError):
        pass
    return "unknown"


class BoundedRateLimiter:
    def __init__(self, max_clients=2048):
        self.max_clients = max_clients
        self._clients = OrderedDict()
        self._lock = threading.Lock()

    def allow(self, key, limit=12, window_seconds=60):
        now = time.monotonic()
        with self._lock:
            events = self._clients.pop(key, deque())
            while events and now - events[0] >= window_seconds:
                events.popleft()
            allowed = len(events) < limit
            if allowed:
                events.append(now)
            self._clients[key] = events
            while len(self._clients) > self.max_clients:
                self._clients.popitem(last=False)
            return allowed


request_limiter = BoundedRateLimiter()


def request_client_key():
    """Return the client address appended by the directly connected proxy."""
    forwarded_for = request.headers.get("X-Forwarded-For", "")
    if forwarded_for:
        return forwarded_for.rsplit(",", 1)[-1].strip() or "unknown"
    return request.remote_addr or "unknown"


@app.before_request
def enforce_rate_limit():
    if request.method != "POST":
        return None
    client = request_client_key()
    if request_limiter.allow(client):
        return None
    response = jsonify(error="Too many requests. Please wait briefly and try again.")
    response.status_code = 429
    response.headers["Retry-After"] = "60"
    return response


@app.after_request
def apply_security_headers(response):
    if request.endpoint != "static":
        response.headers.setdefault("Cache-Control", "no-store")
    elif os.environ.get("APP_RELEASE_SHA") and request.args.get("v") == os.environ["APP_RELEASE_SHA"]:
        response.headers["Cache-Control"] = "public, max-age=604800, immutable"
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    return response

def plot_to_base64(figure):
    buf = io.BytesIO()
    figure.savefig(buf, format="png", dpi=150, bbox_inches="tight")
    plt.close(figure)
    buf.seek(0)
    return base64.b64encode(buf.read()).decode("utf-8")

@app.route("/", methods=["GET", "POST"])
def index():
    # Default (empty) inputs
    fields = {
        "Wp": "",  # kg
        "StorageTemperature": "",
        "Perforationdiamicron": "",
        "NumberofPerfo": "",
        "mryan": "",
        "Vl": "",
        "Test_days": ""
    }

    errors = []
    plot1_b64 = None
    plot2_b64 = None
    extra_info = {}
    summary = None
    model_result = None

    if request.method == "POST":
        # Reset action
        if "reset" in request.form:
            return render_template("index.html", fields=fields, errors=[], plot1_b64=None, plot2_b64=None,
                                   extra_info=extra_info)

        # Collect values
        try:
            fields["Wp"] = request.form.get("Wp", "").strip()
            fields["StorageTemperature"] = request.form.get("StorageTemperature", "").strip()
            fields["Perforationdiamicron"] = request.form.get("Perforationdiamicron", "").strip()
            fields["NumberofPerfo"] = request.form.get("NumberofPerfo", "").strip()
            fields["mryan"] = request.form.get("mryan", "").strip()
            fields["Vl"] = request.form.get("Vl", "").strip()
            fields["Test_days"] = request.form.get("Test_days", "").strip()
            fields["TemperatureProfile"] = request.form.get("TemperatureProfile", "").strip()
            fields["TemperatureInterpolation"] = request.form.get("TemperatureInterpolation", "linear").strip()
            commodity = request.form.get("Commodity", "avocado").strip()
            if commodity not in enabled_produce():
                return "This produce is currently unavailable. Please reload the simulator.", 400
            fields["Commodity"] = commodity
            for name in ("ScenarioMode", "OxygenFraction", "CO2Fraction", "RQ", "Stage", "Density", "FreeHeadspaceL", "FilmArea", "ThicknessMM", "OxygenP", "CarbonP", "EthyleneP", "PackageBasis", "HeadspaceMode", "FilmMaterial", "NitrogenFilmPermeabilityRatio", "NitrogenPermeabilityRatio", "EngineeringAcknowledged", "ModelId", "ModelCoefficients", "Registry", "Capability", "package_model"):
                if name in request.form:
                    fields[name] = request.form.get(name, "").strip()

            # Convert to floats (validation will happen in run_simulation too)
            params = parse_parameters(fields)

            result = run_simulation(params)
            errors = result.get("errors", [])

            if not errors:
                model_result = result if result.get("kind") in ("rates", "package") else None
                summary = None if model_result else summarize(result, params)
                plotted = list(zip(*result["rows"])) if model_result else None
                # Plot 1: O2 + CO2
                fig1 = plt.figure(figsize=(6, 4))
                ax1 = fig1.add_subplot(111)
                ax1.plot(plotted[0] if model_result else result["TimesInDays"], plotted[1] if model_result else result["Oxy_pct"], label="Predicted O₂")
                ax1.plot(plotted[0] if model_result else result["TimesInDays"], plotted[2] if model_result else result["CO2_pct"], label="Predicted CO₂")
                if not model_result: ax1.set_ylim(0, 24)
                ax1.set_xlim(0, params["Test_days"])
                ax1.set_xlabel("Time, days")
                ax1.set_ylabel("O₂ / CO₂, mL/kg/h" if model_result and result["kind"] == "rates" else "O₂ and CO₂, %")
                ax1.legend(loc="upper right")
                ax1.set_facecolor("#DFF6FF")
                fig1.tight_layout()
                plot1_b64 = plot_to_base64(fig1)

                # Plot 2: Ethylene
                fig2 = plt.figure(figsize=(6, 4))
                ax3 = fig2.add_subplot(111)
                ax3.plot(plotted[0] if model_result else result["TimesInDays"], plotted[3] if model_result else result["FinalEthy_ppm"], label="Predicted C₂H₄")
                if not model_result: ax3.set_ylim(0, 5)
                ax3.set_xlim(0, params["Test_days"])
                ax3.set_xlabel("Time, days")
                ax3.set_ylabel("C₂H₄, µL/kg/h" if model_result and result["kind"] == "rates" else "C₂H₄, ppm")
                ax3.legend(loc="upper right")
                ax3.set_facecolor("#DFF6FF")
                fig2.tight_layout()
                plot2_b64 = plot_to_base64(fig2)                

        except ValueError as ve:
            errors = [str(ve)]
        except Exception:
            app.logger.exception("Unexpected simulation request failure")
            errors = ["Unexpected server error while running the simulation."]

    return render_template(
        "index.html",
        fields=fields,
        errors=errors,
        plot1_b64=plot1_b64,
        plot2_b64=plot2_b64,
        extra_info=extra_info,
        summary=summary,
        model_result=model_result,
    )


@app.get("/health")
def health():
    return jsonify(status="ok", release_sha=release_sha())

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host='0.0.0.0', port=port, debug=False)

