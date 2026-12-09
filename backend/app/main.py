"""PulseGuard AI — Real-Time Risk Scoring & Autonomous Decision Intelligence API."""

from __future__ import annotations

import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from backend.app.audit_store import AuditStore
from backend.app.config import settings
from backend.app.feature_store import RealTimeFeatureStore
from backend.app.metrics import REGISTRY, observe_scoring_metrics
from backend.app.schemas import (
    DecisionType,
    IncomingEventRequest,
    LatencyBreakdown,
    RiskTier,
    ScoreResponse,
    TelemetrySummary,
    TopRiskFactor,
)
from backend.copilot.agent import DecisionCopilot
from backend.copilot.rag import PolicyKnowledgeBase
from ml_pipeline.explainer import RiskExplainer


def _classify_tier_and_decision(
    risk_score: int,
    gatekeeper_threshold: int,
    copilot_action: DecisionType | None = None,
) -> tuple[RiskTier, DecisionType]:
    if copilot_action is not None:
        tier: RiskTier = "CRITICAL" if risk_score >= 90 else "HIGH"
        return tier, copilot_action
    if risk_score >= 90:
        return "CRITICAL", "FREEZE_AND_ESCALATE"
    if risk_score >= gatekeeper_threshold:
        return "HIGH", "STEP_UP_MFA"
    if risk_score >= 50:
        return "MODERATE", "MONITOR"
    return "LOW", "ALLOW"


async def _ensure_initialized(app: FastAPI) -> None:
    if hasattr(app.state, "explainer"):
        return
    model_path = Path(settings.MODEL_PATH)
    explainer = RiskExplainer(model_path=model_path)

    feature_store = RealTimeFeatureStore(
        redis_url=settings.REDIS_URL,
        window_seconds=settings.VELOCITY_WINDOW_SECONDS,
        timeout_ms=settings.REDIS_TIMEOUT_MS,
    )
    await feature_store.connect()

    kb = PolicyKnowledgeBase(
        policies_dir=settings.POLICIES_DIR,
        persist_dir=settings.CHROMA_PERSIST_DIR,
    )
    copilot = DecisionCopilot(knowledge_base=kb, settings=settings)
    audit_store = AuditStore(db_path=settings.AUDIT_DB_PATH)

    app.state.explainer = explainer
    app.state.feature_store = feature_store
    app.state.kb = kb
    app.state.copilot = copilot
    app.state.audit_store = audit_store


@asynccontextmanager
async def lifespan(app: FastAPI):
    await _ensure_initialized(app)
    yield
    if hasattr(app.state, "feature_store"):
        await app.state.feature_store.close()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Low-latency Real-Time Risk Scoring & Autonomous Decision Intelligence Engine "
        "powered by LightGBM, SHAP, Redis, ChromaDB, and LangChain."
    ),
    lifespan=lifespan,
)

cors_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def ensure_state_middleware(request, call_next):
    await _ensure_initialized(request.app)
    return await call_next(request)


@app.get("/health")
async def health() -> dict[str, Any]:
    feature_store: RealTimeFeatureStore = app.state.feature_store
    kb: PolicyKnowledgeBase = app.state.kb
    copilot: DecisionCopilot = app.state.copilot
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "feature_store_backend": feature_store.backend_name,
        "indexed_policy_chunks": kb.indexed_chunks,
        "copilot_provider": copilot.active_provider_name,
        "gatekeeper_threshold": settings.RISK_GATEKEEPER_THRESHOLD,
    }


@app.post("/api/v1/score", response_model=ScoreResponse)
async def score_event(payload: IncomingEventRequest) -> ScoreResponse:
    req_start = time.perf_counter()

    feature_store: RealTimeFeatureStore = app.state.feature_store
    explainer: RiskExplainer = app.state.explainer
    copilot: DecisionCopilot = app.state.copilot
    audit_store: AuditStore = app.state.audit_store

    event_id = payload.event_id or f"evt_{uuid.uuid4().hex[:12]}"
    timestamp = datetime.now(timezone.utc).isoformat()

    # Step A: Real-time rolling velocity & failed attempt features (<2ms)
    rolling = await feature_store.record_and_fetch(
        user_id=payload.user_id,
        event_id=event_id,
        is_failed_attempt=payload.is_failed_attempt,
        explicit_velocity=payload.velocity,
        explicit_failed_attempts=payload.failed_attempts,
        ip_risk_score=payload.ip_risk_score,
    )

    resolved_features: dict[str, float | int] = {
        "velocity": rolling.velocity,
        "amount": round(float(payload.amount), 2),
        "device_change": int(payload.device_change),
        "failed_attempts": rolling.failed_attempts,
        "session_drop": int(payload.session_drop),
        "ip_risk_score": round(float(rolling.ip_risk_score), 3),
        "account_age_days": int(payload.account_age_days),
        "geo_distance_km": round(float(payload.geo_distance_km), 1),
    }

    # Step B: LightGBM + SHAP TreeExplainer (<15ms SLA)
    ml_result = explainer.predict_and_explain(resolved_features, top_k=3)
    risk_score = int(ml_result["risk_score"])
    ml_shap_ms = float(ml_result["ml_shap_latency_ms"])

    # Step C: Cost-Aware Gatekeeper (trigger RAG + LLM Copilot ONLY if risk_score >= 75)
    copilot_triggered = risk_score >= settings.RISK_GATEKEEPER_THRESHOLD
    action_plan = None
    copilot_ms = 0.0

    if copilot_triggered:
        c_start = time.perf_counter()
        action_plan = await copilot.generate_action_plan(
            risk_score=risk_score,
            features=resolved_features,
            top_risk_factors=ml_result["top_risk_factors"],
        )
        copilot_ms = round((time.perf_counter() - c_start) * 1000.0, 3)

    risk_tier, decision = _classify_tier_and_decision(
        risk_score=risk_score,
        gatekeeper_threshold=settings.RISK_GATEKEEPER_THRESHOLD,
        copilot_action=action_plan.action_type if action_plan else None,
    )

    total_ms = round((time.perf_counter() - req_start) * 1000.0, 3)

    response = ScoreResponse(
        event_id=event_id,
        user_id=payload.user_id,
        timestamp=timestamp,
        risk_score=risk_score,
        risk_probability=float(ml_result["risk_probability"]),
        risk_tier=risk_tier,
        decision=decision,
        copilot_triggered=copilot_triggered,
        feature_store_backend=rolling.backend,  # type: ignore[arg-type]
        features_used=resolved_features,
        top_risk_factors=[TopRiskFactor(**f) for f in ml_result["top_risk_factors"]],
        action_plan=action_plan,
        latency_ms=LatencyBreakdown(
            feature_store_ms=rolling.latency_ms,
            ml_shap_ms=ml_shap_ms,
            copilot_ms=copilot_ms,
            total_ms=total_ms,
        ),
        scenario_label=payload.scenario_label,
    )

    observe_scoring_metrics(
        risk_score=risk_score,
        risk_tier=risk_tier,
        decision=decision,
        copilot_triggered=copilot_triggered,
        feature_store_ms=rolling.latency_ms,
        ml_shap_ms=ml_shap_ms,
        copilot_ms=copilot_ms,
        total_ms=total_ms,
    )
    audit_store.record(response.model_dump())

    return response


@app.get("/api/v1/decisions", response_model=list[ScoreResponse])
async def list_decisions(limit: int = 25) -> list[ScoreResponse]:
    if limit < 1 or limit > 200:
        raise HTTPException(status_code=400, detail="limit must be between 1 and 200")
    audit_store: AuditStore = app.state.audit_store
    records = audit_store.list_recent(limit=limit)
    return [ScoreResponse(**r) for r in records]


@app.get("/api/v1/telemetry", response_model=TelemetrySummary)
async def get_telemetry() -> TelemetrySummary:
    audit_store: AuditStore = app.state.audit_store
    feature_store: RealTimeFeatureStore = app.state.feature_store
    stats = audit_store.get_telemetry(feature_store_backend=feature_store.backend_name)
    return TelemetrySummary(**stats)


@app.post("/api/v1/simulator/reset/{user_id}")
async def reset_simulator_user(user_id: str) -> dict[str, Any]:
    feature_store: RealTimeFeatureStore = app.state.feature_store
    return await feature_store.reset_user(user_id)


@app.get("/api/v1/policies")
async def list_policies() -> list[dict[str, str]]:
    kb: PolicyKnowledgeBase = app.state.kb
    return kb.list_all_chunks()


@app.get("/metrics")
async def metrics() -> Response:
    return Response(content=generate_latest(REGISTRY), media_type=CONTENT_TYPE_LATEST)
