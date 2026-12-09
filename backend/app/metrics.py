"""Prometheus metrics instrumentation for PulseGuard AI."""

from __future__ import annotations

from prometheus_client import Counter, Gauge, Histogram, REGISTRY

REQUESTS_TOTAL = Counter(
    "pulseguard_requests_total",
    "Total risk scoring requests processed",
    ["risk_tier", "decision", "copilot_triggered"],
)

COPILOT_SKIPPED_TOTAL = Counter(
    "pulseguard_copilot_skipped_total",
    "Total events bypassed by the Cost-Aware Gatekeeper (risk_score < 75)",
)

INFERENCE_LATENCY_SECONDS = Histogram(
    "pulseguard_inference_latency_seconds",
    "End-to-end /api/v1/score request latency in seconds",
    buckets=(0.001, 0.002, 0.005, 0.008, 0.012, 0.015, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5),
)

ML_SHAP_LATENCY_SECONDS = Histogram(
    "pulseguard_ml_shap_latency_seconds",
    "LightGBM + SHAP TreeExplainer inference latency in seconds",
    buckets=(0.0005, 0.001, 0.002, 0.004, 0.008, 0.012, 0.015, 0.025, 0.05),
)

FEATURE_STORE_LATENCY_SECONDS = Histogram(
    "pulseguard_feature_store_latency_seconds",
    "Real-time feature store lookup latency in seconds",
    buckets=(0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.025, 0.05),
)

COPILOT_LATENCY_SECONDS = Histogram(
    "pulseguard_copilot_latency_seconds",
    "RAG + LLM Decision Copilot latency in seconds (only when risk_score >= 75)",
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0),
)

LAST_RISK_SCORE = Gauge(
    "pulseguard_last_risk_score",
    "Most recent risk score emitted by the engine",
)


def observe_scoring_metrics(
    risk_score: int,
    risk_tier: str,
    decision: str,
    copilot_triggered: bool,
    feature_store_ms: float,
    ml_shap_ms: float,
    copilot_ms: float,
    total_ms: float,
) -> None:
    """Record per-request latency and outcome metrics in Prometheus."""
    REQUESTS_TOTAL.labels(
        risk_tier=risk_tier,
        decision=decision,
        copilot_triggered=str(copilot_triggered).lower(),
    ).inc()

    if not copilot_triggered:
        COPILOT_SKIPPED_TOTAL.inc()
    else:
        COPILOT_LATENCY_SECONDS.observe(copilot_ms / 1000.0)

    FEATURE_STORE_LATENCY_SECONDS.observe(feature_store_ms / 1000.0)
    ML_SHAP_LATENCY_SECONDS.observe(ml_shap_ms / 1000.0)
    INFERENCE_LATENCY_SECONDS.observe(total_ms / 1000.0)
    LAST_RISK_SCORE.set(risk_score)


__all__ = [
    "REGISTRY",
    "REQUESTS_TOTAL",
    "COPILOT_SKIPPED_TOTAL",
    "INFERENCE_LATENCY_SECONDS",
    "ML_SHAP_LATENCY_SECONDS",
    "FEATURE_STORE_LATENCY_SECONDS",
    "COPILOT_LATENCY_SECONDS",
    "LAST_RISK_SCORE",
    "observe_scoring_metrics",
]
