"""Pydantic v2 request, response, and strictly validated Copilot schemas."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


RiskTier = Literal["LOW", "MODERATE", "HIGH", "CRITICAL"]
DecisionType = Literal["ALLOW", "MONITOR", "STEP_UP_MFA", "FREEZE_AND_ESCALATE"]


class IncomingEventRequest(BaseModel):
    """Real-time transaction / session event payload for risk scoring."""

    event_id: str | None = Field(default=None, description="Optional caller-assigned event ID")
    user_id: str = Field(..., min_length=1, max_length=128, examples=["usr_4821"])
    amount: float = Field(..., ge=0.0, le=1_000_000.0, examples=[1240.50])
    device_change: int = Field(default=0, ge=0, le=1, description="1 if device fingerprint changed")
    failed_attempts: int | None = Field(
        default=None,
        ge=0,
        le=100,
        description="Optional explicit failed attempt count; increments Redis counter if omitted",
    )
    is_failed_attempt: bool = Field(
        default=False,
        description="Whether this incoming event itself represents a failed auth/payment attempt",
    )
    session_drop: int = Field(default=0, ge=0, le=1, description="1 if abrupt session drop occurred")
    velocity: int | None = Field(
        default=None,
        ge=1,
        le=500,
        description="Optional velocity floor/override for simulation; merged with Redis 5-min count",
    )
    ip_risk_score: float = Field(default=0.12, ge=0.0, le=1.0)
    account_age_days: int = Field(default=365, ge=0, le=10000)
    geo_distance_km: float = Field(default=5.0, ge=0.0, le=20000.0)
    scenario_label: str | None = Field(default=None, max_length=64)


class TopRiskFactor(BaseModel):
    feature: str
    label: str
    value: float
    shap_value: float
    impact_score: float
    direction: Literal["risk_up", "risk_down"]
    description: str


class CopilotActionPlan(BaseModel):
    """Strictly validated JSON action plan produced by the RAG + LLM Copilot."""

    action_type: DecisionType
    reason_summary: str = Field(..., min_length=10, max_length=600)
    recommended_step: str = Field(..., min_length=10, max_length=600)
    customer_message: str = Field(..., min_length=10, max_length=800)
    policy_citations: list[str] = Field(default_factory=list)
    provider: str = Field(default="local-policy-copilot")


class LatencyBreakdown(BaseModel):
    feature_store_ms: float
    ml_shap_ms: float
    copilot_ms: float
    total_ms: float


class ScoreResponse(BaseModel):
    event_id: str
    user_id: str
    timestamp: str
    risk_score: int = Field(..., ge=0, le=100)
    risk_probability: float = Field(..., ge=0.0, le=1.0)
    risk_tier: RiskTier
    decision: DecisionType
    copilot_triggered: bool
    feature_store_backend: Literal["redis", "in-memory"]
    features_used: dict[str, float | int]
    top_risk_factors: list[TopRiskFactor]
    action_plan: CopilotActionPlan | None = None
    latency_ms: LatencyBreakdown
    scenario_label: str | None = None


class TelemetrySummary(BaseModel):
    total_requests: int
    high_risk_count: int
    high_risk_catch_rate: float
    copilot_invocations: int
    copilot_bypassed: int
    gatekeeper_savings_pct: float
    p50_ml_latency_ms: float
    p95_ml_latency_ms: float
    p95_total_latency_ms: float
    avg_risk_score: float
    feature_store_backend: Literal["redis", "in-memory"]
