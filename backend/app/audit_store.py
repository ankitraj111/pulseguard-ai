"""Persistent Audit Log & Live Telemetry Store (SQLite-backed out of the box)."""

from __future__ import annotations

import json
import sqlite3
import threading
from pathlib import Path
from typing import Any

import numpy as np


class AuditStore:
    """Stores scored events, SHAP drivers, and Copilot action plans for audit & telemetry."""

    def __init__(self, db_path: str | Path) -> None:
        candidate = Path(db_path)
        try:
            candidate.parent.mkdir(parents=True, exist_ok=True)
            test_conn = sqlite3.connect(candidate, check_same_thread=False)
            test_conn.close()
            self.db_path = candidate
        except Exception:
            self.db_path = Path("/tmp/pulseguard_audit.db")
        self._lock = threading.Lock()
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS decision_audit (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    event_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    risk_score INTEGER NOT NULL,
                    risk_probability REAL NOT NULL,
                    risk_tier TEXT NOT NULL,
                    decision TEXT NOT NULL,
                    copilot_triggered INTEGER NOT NULL,
                    feature_store_ms REAL NOT NULL,
                    ml_shap_ms REAL NOT NULL,
                    copilot_ms REAL NOT NULL,
                    total_ms REAL NOT NULL,
                    feature_store_backend TEXT NOT NULL,
                    scenario_label TEXT,
                    payload_json TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_audit_ts ON decision_audit(id DESC)"
            )
            conn.commit()

    def record(self, response_dict: dict[str, Any]) -> None:
        """Persist a ScoreResponse record."""
        lat = response_dict["latency_ms"]
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO decision_audit (
                    event_id, user_id, timestamp, risk_score, risk_probability,
                    risk_tier, decision, copilot_triggered,
                    feature_store_ms, ml_shap_ms, copilot_ms, total_ms,
                    feature_store_backend, scenario_label, payload_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    response_dict["event_id"],
                    response_dict["user_id"],
                    response_dict["timestamp"],
                    int(response_dict["risk_score"]),
                    float(response_dict["risk_probability"]),
                    response_dict["risk_tier"],
                    response_dict["decision"],
                    1 if response_dict["copilot_triggered"] else 0,
                    float(lat["feature_store_ms"]),
                    float(lat["ml_shap_ms"]),
                    float(lat["copilot_ms"]),
                    float(lat["total_ms"]),
                    response_dict["feature_store_backend"],
                    response_dict.get("scenario_label"),
                    json.dumps(response_dict),
                ),
            )
            conn.commit()

    def list_recent(self, limit: int = 25) -> list[dict[str, Any]]:
        """Return recent scored event payloads ordered newest first."""
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT payload_json FROM decision_audit ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [json.loads(r["payload_json"]) for r in rows]

    def get_telemetry(self, feature_store_backend: str) -> dict[str, Any]:
        """Compute live system telemetry (p95 latency, catch rate, gatekeeper savings)."""
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                """
                SELECT risk_score, copilot_triggered, ml_shap_ms, total_ms
                FROM decision_audit
                ORDER BY id DESC
                LIMIT 1000
                """
            ).fetchall()
            total_count_row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM decision_audit"
            ).fetchone()

        total_requests = int(total_count_row["cnt"]) if total_count_row else 0
        if not rows:
            return {
                "total_requests": 0,
                "high_risk_count": 0,
                "high_risk_catch_rate": 0.0,
                "copilot_invocations": 0,
                "copilot_bypassed": 0,
                "gatekeeper_savings_pct": 0.0,
                "p50_ml_latency_ms": 0.0,
                "p95_ml_latency_ms": 0.0,
                "p95_total_latency_ms": 0.0,
                "avg_risk_score": 0.0,
                "feature_store_backend": feature_store_backend,
            }

        scores = np.array([r["risk_score"] for r in rows], dtype=np.float64)
        ml_lats = np.array([r["ml_shap_ms"] for r in rows], dtype=np.float64)
        total_lats = np.array([r["total_ms"] for r in rows], dtype=np.float64)
        copilot_inv = int(sum(r["copilot_triggered"] for r in rows))
        sample_n = len(rows)
        high_risk_cnt = int((scores >= 75).sum())
        bypassed = sample_n - copilot_inv

        return {
            "total_requests": total_requests,
            "high_risk_count": high_risk_cnt,
            "high_risk_catch_rate": round((high_risk_cnt / sample_n) * 100.0, 2),
            "copilot_invocations": copilot_inv,
            "copilot_bypassed": bypassed,
            "gatekeeper_savings_pct": round((bypassed / sample_n) * 100.0, 2),
            "p50_ml_latency_ms": round(float(np.percentile(ml_lats, 50)), 3),
            "p95_ml_latency_ms": round(float(np.percentile(ml_lats, 95)), 3),
            "p95_total_latency_ms": round(float(np.percentile(total_lats, 95)), 3),
            "avg_risk_score": round(float(scores.mean()), 2),
            "feature_store_backend": feature_store_backend,
        }
