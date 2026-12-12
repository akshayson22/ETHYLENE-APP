from __future__ import annotations

import math

import pytest

import app as webapp
from calculations import run_simulation


VALID_FORM = {
    "Wp": "1",
    "StorageTemperature": "5",
    "Perforationdiamicron": "100",
    "NumberofPerfo": "2",
    "mryan": "1",
    "Vl": "2",
    "Test_days": "0.001",
}


def test_scientific_regression_contract():
    result = run_simulation({key: float(value) for key, value in VALID_FORM.items()})
    assert result["errors"] == []
    assert len(result["TimesInDays"]) == 87
    assert float(result["Oxy_pct"][-1]) == pytest.approx(20.8322469399)
    assert float(result["CO2_pct"][-1]) == pytest.approx(0.0575773996)
    assert float(result["FinalEthy_ppm"][-1]) == pytest.approx(0.0067764988)
    assert math.isfinite(result["qryanmax_ppm"])


@pytest.mark.parametrize("field,value", [("Vl", 0.5), ("Wp", 7), ("NumberofPerfo", 201), ("Perforationdiamicron", 901), ("StorageTemperature", 31), ("Test_days", 16), ("mryan", 6)])
def test_scientific_limits_remain_enforced(field, value):
    params = {key: float(item) for key, item in VALID_FORM.items()}
    params[field] = value
    result = run_simulation(params)
    assert result["errors"]
    assert "TimesInDays" not in result


def test_health_route_and_security_headers(monkeypatch):
    monkeypatch.setenv("APP_RELEASE_SHA", "ethylene-test-release")
    response = webapp.app.test_client().get("/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok", "release_sha": "ethylene-test-release"}
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert response.headers["Cache-Control"] == "no-store"


def test_private_vm_base_path_in_isolated_process():
    import os
    import subprocess
    import sys
    code = "import app; c=app.app.test_client(); p=c.get('/').data.decode(); assert '/researchapplications/ethyleneprediction/static/css/style.css' in p; assert c.get('/researchapplications/ethyleneprediction/static/css/style.css').status_code==200"
    subprocess.run([sys.executable, "-c", code], env={**os.environ, "APP_BASE_PATH": "/researchapplications/ethyleneprediction", "PRIVACY_STORAGE_MODE": "disabled"}, check=True, timeout=30)


def test_release_assets_are_cached_but_results_are_not(monkeypatch):
    monkeypatch.setenv("APP_RELEASE_SHA", "asset-test-release")
    client = webapp.app.test_client()
    asset = client.get(f"{webapp.APP_BASE_PATH}/static/js/simulation-worker.js?v=asset-test-release")
    assert asset.status_code == 200 and "immutable" in asset.headers["Cache-Control"]
    stale = client.get(f"{webapp.APP_BASE_PATH}/static/js/simulation-worker.js?v=old")
    assert "immutable" not in stale.headers["Cache-Control"]
    page = client.get("/")
    assert page.headers["Cache-Control"] == "no-store"
    assert b"ATB" not in page.data and b"simulator-mark.svg" in page.data
    assert b"toggleLogoMotion" not in page.data and b"brand-animation" not in page.data
    assert b'id="profileMode"' not in page.data and b'id="profileDensity"' not in page.data
    assert b'id="commoditySelect"' in page.data and b'id="commodityConfig"' in page.data


def test_static_mark_is_local_small_and_loadable():
    client = webapp.app.test_client()
    response = client.get(f"{webapp.APP_BASE_PATH}/static/img/simulator-mark.svg")
    assert response.status_code == 200 and response.data.startswith(b"<svg")
    assert len(response.data) < 2_000
    assert b"<animate" not in response.data and b"<image" not in response.data


def test_footer_describes_scenario_exploration():
    page = webapp.app.test_client().get("/").data
    footer = page.split(b'<footer class="site-footer">', 1)[1].split(b"</footer>", 1)[0]
    assert b"Explore packaging scenarios" in footer
    assert b"Compare temperature profiles, package settings and gas changes over time." in footer
    assert b"validated" not in footer and b"food-safety decision" not in footer


def test_direct_simulation_requires_no_email_and_never_opens_database(tmp_path, monkeypatch):
    import sqlite3
    database = tmp_path / "privacy.sqlite3"
    monkeypatch.setenv("PRIVACY_DB_PATH", str(database))
    monkeypatch.setenv("PRIVACY_STORAGE_MODE", "sqlite")
    def forbidden(*args, **kwargs):
        raise AssertionError("Simulation must not open a database")
    monkeypatch.setattr(sqlite3, "connect", forbidden)
    response = webapp.app.test_client().post("/", data=VALID_FORM)
    assert response.status_code == 200
    assert b"data:image/png;base64" in response.data
    assert not database.exists()


def test_email_gate_is_absent_and_legacy_fields_are_ignored():
    client = webapp.app.test_client()
    for data in (None, dict(VALID_FORM, collector_email="unused@example.test", privacy_notice_ack="", privacy_notice_version="old")):
        response = client.get("/") if data is None else client.post("/", data=data)
        page = response.get_data(as_text=True)
        for removed in ("data-email-modal", "collector_email", "privacy_notice_ack", "Enter email address", "unused@example.test"):
            assert removed not in page
        if data:
            assert "data:image/png;base64" in page


def test_reset_and_invalid_scientific_input_work_without_gate():
    client = webapp.app.test_client()
    reset = client.post("/", data={"reset": "1"})
    assert reset.status_code == 200 and b"data:image/png;base64" not in reset.data
    invalid = client.post("/", data=dict(VALID_FORM, Wp="invalid"))
    assert invalid.status_code == 200
    assert b"could not convert string to float" in invalid.data
    assert b"data:image/png;base64" not in invalid.data


def test_body_and_rate_limits(monkeypatch):
    monkeypatch.setattr(webapp, "request_limiter", webapp.BoundedRateLimiter(max_clients=4))
    client = webapp.app.test_client()
    oversized = client.post("/", data=b"x" * (webapp.app.config["MAX_CONTENT_LENGTH"] + 1))
    assert oversized.status_code == 413
    for _ in range(11):
        assert client.post("/", data={"collector_email": "bad"}).status_code == 200
    limited = client.post("/", data={"collector_email": "bad"})
    assert limited.status_code == 429
    assert limited.headers["Retry-After"] == "60"


def test_rate_limit_uses_proxy_appended_client_address(monkeypatch):
    monkeypatch.setattr(webapp, "request_limiter", webapp.BoundedRateLimiter(max_clients=4))
    client = webapp.app.test_client()
    first_client = {"X-Forwarded-For": "spoofed, 198.51.100.10"}
    for _ in range(12):
        assert client.post("/", data={}, headers=first_client).status_code == 200
    assert client.post("/", data={}, headers=first_client).status_code == 429
    assert client.post(
        "/", data={}, headers={"X-Forwarded-For": "spoofed, 198.51.100.11"}
    ).status_code == 200


def test_route_contract():
    routes = sorted(
        (rule.rule, tuple(sorted(rule.methods - {"HEAD", "OPTIONS"})))
        for rule in webapp.app.url_map.iter_rules()
        if rule.endpoint != "static"
    )
    assert routes == [("/", ("GET", "POST")), ("/health", ("GET",))]
