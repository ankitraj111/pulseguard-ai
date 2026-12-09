"""Pytest unit tests, RAG/Copilot verification, and <15ms latency benchmarks."""

from __future__ import annotations

import os
import statistics
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.config import settings
from backend.app.main import app


@pytest.fixture(scope="module")
def client():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        orig_audit = settings.AUDIT_DB_PATH
        orig_chroma = settings.CHROMA_PERSIST_DIR
        orig_provider = settings.LLM_PROVIDER

        settings.AUDIT_DB_PATH = str(tmp_path / "test_audit.db")
        settings.CHROMA_PERSIST_DIR = str(tmp_path / "test_chroma")
        settings.LLM_PROVIDER = "local"

        with TestClient(app) as test_client:
            yield test_client

        settings.AUDIT_DB_PATH = orig_audit
        settings.CHROMA_PERSIST_DIR = orig_chroma
        settings.LLM_PROVIDER = orig_provider


def test_health_and_policy_indexing(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["indexed_policy_chunks"] >= 4
    assert body["gatekeeper_threshold"] == 75
    assert body["feature_store_backend"] in {"redis", "in-memory"}


def test_normal_event_bypasses_copilot_and_stays_under_15ms(client: TestClient):
    payload = {
        "user_id": "usr_test_normal_01",
        "amount": 42.50,
        "device_change": 0,
        "failed_attempts": 0,
        "session_drop": 0,
        "velocity": 1,
        "ip_risk_score": 0.08,
        "account_age_days": 820,
        "geo_distance_km": 4.2,
        "scenario_label": "Normal Event",
    }
    res = client.post("/api/v1/score", json=payload)
    assert res.status_code == 200
    data = res.json()

    assert data["risk_score"] < 75
    assert data["copilot_triggered"] is False
    assert data["action_plan"] is None
    assert data["decision"] in {"ALLOW", "MONITOR"}
    assert len(data["top_risk_factors"]) == 3
    assert data["latency_ms"]["ml_shap_ms"] < 15.0


def test_high_risk_event_triggers_rag_copilot_and_validates_schema(client: TestClient):
    payload = {
        "user_id": "usr_test_high_risk_99",
        "amount": 3450.00,
        "device_change": 1,
        "failed_attempts": 5,
        "session_drop": 1,
        "velocity": 11,
        "ip_risk_score": 0.89,
        "account_age_days": 45,
        "geo_distance_km": 3200.0,
        "scenario_label": "High-Risk Anomaly",
    }
    res = client.post("/api/v1/score", json=payload)
    assert res.status_code == 200
    data = res.json()

    assert data["risk_score"] >= 75
    assert data["copilot_triggered"] is True
    assert data["risk_tier"] in {"HIGH", "CRITICAL"}
    assert len(data["top_risk_factors"]) == 3
    assert data["latency_ms"]["ml_shap_ms"] < 15.0

    plan = data["action_plan"]
    assert plan is not None
    assert plan["action_type"] in {"STEP_UP_MFA", "FREEZE_AND_ESCALATE"}
    assert len(plan["reason_summary"]) >= 10
    assert len(plan["recommended_step"]) >= 10
    assert len(plan["customer_message"]) >= 10
    assert len(plan["policy_citations"]) >= 1


def test_rolling_velocity_accumulates_in_feature_store(client: TestClient):
    user_id = "usr_velocity_stream_42"
    client.post(f"/api/v1/simulator/reset/{user_id}")

    velocities = []
    for i in range(4):
        res = client.post(
            "/api/v1/score",
            json={
                "user_id": user_id,
                "amount": 110.0,
                "device_change": 0,
                "is_failed_attempt": i >= 2,
                "session_drop": 0,
            },
        )
        assert res.status_code == 200
        velocities.append(res.json()["features_used"]["velocity"])

    assert velocities == [1, 2, 3, 4]


def test_prometheus_metrics_and_telemetry_endpoints(client: TestClient):
    metrics_res = client.get("/metrics")
    assert metrics_res.status_code == 200
    text = metrics_res.text
    assert "pulseguard_requests_total" in text
    assert "pulseguard_ml_shap_latency_seconds" in text
    assert "pulseguard_copilot_skipped_total" in text

    tel_res = client.get("/api/v1/telemetry")
    assert tel_res.status_code == 200
    tel = tel_res.json()
    assert tel["total_requests"] >= 6
    assert tel["copilot_invocations"] >= 1
    assert tel["copilot_bypassed"] >= 1

    dec_res = client.get("/api/v1/decisions?limit=5")
    assert dec_res.status_code == 200
    assert len(dec_res.json()) == 5


def test_latency_benchmark_p95_under_15ms(client: TestClient):
    ml_latencies = []
    for i in range(50):
        res = client.post(
            "/api/v1/score",
            json={
                "user_id": f"usr_bench_{i % 10}",
                "amount": 75.0 + i,
                "device_change": 0,
                "failed_attempts": 0,
                "session_drop": 0,
                "velocity": 2,
            },
        )
        assert res.status_code == 200
        ml_latencies.append(res.json()["latency_ms"]["ml_shap_ms"])

    ml_latencies.sort()
    p95 = ml_latencies[int(0.95 * len(ml_latencies)) - 1]
    p50 = statistics.median(ml_latencies)
    print(f"\n[Benchmark n=50] ML+SHAP p50={p50:.2f}ms, p95={p95:.2f}ms")
    assert p95 < 15.0
