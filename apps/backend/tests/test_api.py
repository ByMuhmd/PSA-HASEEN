from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from apps.backend.app.main import app  # noqa: E402

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True


def test_predict_weak_leaked_password():
    resp = client.post("/api/v1/predict", json={"password": "123456"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["strength_label"] in {"very_weak", "weak"}
    assert data["is_leaked"] is True
    assert 0.0 <= data["strength_score"] <= 100.0
    assert set(data["class_probabilities"].keys()) == {
        "very_weak",
        "weak",
        "medium",
        "strong",
    }


def test_predict_strong_passphrase():
    resp = client.post(
        "/api/v1/predict",
        json={"password": "Zephyr-Oak-74!Quartz"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["strength_label"] == "strong"
    assert data["is_leaked"] is False
    assert data["strength_score"] > 80.0
