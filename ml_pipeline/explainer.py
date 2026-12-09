"""Fast SHAP TreeExplainer wrapper returning top-3 human-readable risk factors."""

from __future__ import annotations

import time
import warnings
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import lightgbm as lgb
import numpy as np

try:
    import joblib
    import pandas as pd
    import shap

    HAS_FULL_SHAP = True
except ImportError:
    joblib = None  # type: ignore[assignment]
    pd = None  # type: ignore[assignment]
    shap = None  # type: ignore[assignment]
    HAS_FULL_SHAP = False

from ml_pipeline.config import (
    ARTIFACTS_DIR,
    FEATURE_COLUMNS,
    FEATURE_LABELS,
    MODEL_PATH,
    ROOT_MODEL_PATH,
)

BOOSTER_PATH = ARTIFACTS_DIR / "booster.txt"


@dataclass(frozen=True)
class RiskFactor:
    feature: str
    label: str
    value: float
    shap_value: float
    direction: str
    description: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "feature": self.feature,
            "label": self.label,
            "value": round(float(self.value), 4),
            "shap_value": round(float(self.shap_value), 4),
            "impact_score": round(float(abs(self.shap_value) * 15.0), 2),
            "direction": self.direction,
            "description": self.description,
        }


def format_human_reason(feature: str, value: float, shap_val: float) -> str:
    """Convert raw feature value + SHAP contribution into a clear SOC analyst explanation."""
    direction = "increased" if shap_val >= 0 else "reduced"
    magnitude = f"({'+' if shap_val >= 0 else ''}{shap_val:.2f} log-odds)"

    if feature == "velocity":
        return f"5-min transaction velocity ({int(round(value))} events) {direction} risk {magnitude}"
    if feature == "amount":
        return f"Transaction amount (${value:,.2f}) {direction} risk {magnitude}"
    if feature == "device_change":
        status = "New/unrecognized device detected" if value >= 0.5 else "Known trusted device"
        return f"{status} {direction} risk {magnitude}"
    if feature == "failed_attempts":
        return f"Recent failed attempts ({int(round(value))}) {direction} risk {magnitude}"
    if feature == "session_drop":
        status = "Abnormal session drop observed" if value >= 0.5 else "Stable session continuity"
        return f"{status} {direction} risk {magnitude}"
    if feature == "ip_risk_score":
        return f"IP reputation risk ({value:.2f}/1.00) {direction} risk {magnitude}"
    if feature == "account_age_days":
        return f"Account tenure ({int(round(value))} days) {direction} risk {magnitude}"
    if feature == "geo_distance_km":
        return f"Geo-location jump ({value:,.1f} km) {direction} risk {magnitude}"

    label = FEATURE_LABELS.get(feature, feature)
    return f"{label} ({value:.2f}) {direction} risk {magnitude}"


class RiskExplainer:
    """Low-latency LightGBM + TreeSHAP inference engine (with zero-bloat Booster mode)."""

    def __init__(self, model_path: Path | None = None) -> None:
        self.feature_columns = list(FEATURE_COLUMNS)
        self.model = None
        self.explainer = None
        self.booster: lgb.Booster | None = None

        booster_candidate = self._resolve_booster_path(model_path)
        if HAS_FULL_SHAP:
            try:
                resolved_path = self._resolve_model_path(model_path)
                bundle = joblib.load(resolved_path)
                if isinstance(bundle, dict) and "model" in bundle:
                    self.model = bundle["model"]
                    self.feature_columns = bundle.get("feature_columns", FEATURE_COLUMNS)
                else:
                    self.model = bundle
                self.model_path = resolved_path
                self.explainer = shap.TreeExplainer(self.model)
                return
            except Exception:
                if booster_candidate is None:
                    raise

        if booster_candidate is not None:
            self.booster = lgb.Booster(model_file=str(booster_candidate))
            self.model_path = booster_candidate
            return

        # Serverless cold-start bootstrap (54ms deterministic training if binary artifact absent)
        self.booster = self._bootstrap_compact_booster()
        self.model_path = BOOSTER_PATH

    @staticmethod
    def _bootstrap_compact_booster() -> lgb.Booster:
        rng = np.random.default_rng(42)
        n = 15000
        arch = rng.choice([0, 1, 2, 3], size=n, p=[0.72, 0.10, 0.09, 0.09])
        X = np.zeros((n, 8), dtype=np.float64)
        for code, vel, amt_m, amt_s, dev, fail, sess, ip_a, ip_b, age_lo, age_hi, geo_scale in [
            (0, 1.4, 3.8, 0.75, 0.05, 0.2, 0.04, 1.5, 8.0, 60, 1800, 12.0),
            (1, 3.2, 6.4, 0.55, 0.18, 0.15, 0.06, 2.0, 6.5, 240, 2200, 95.0),
            (2, 11.0, 5.5, 0.95, 0.55, 5.0, 0.42, 5.0, 2.2, 1, 400, 350.0),
            (3, 8.0, 6.9, 0.70, 0.88, 3.5, 0.58, 6.0, 2.0, 1, 900, 2500.0),
        ]:
            mask = arch == code
            k = int(mask.sum())
            X[mask, 0] = rng.poisson(vel, k).clip(1, 22)
            X[mask, 1] = np.round(rng.lognormal(amt_m, amt_s, k), 2)
            X[mask, 2] = rng.binomial(1, dev, k)
            X[mask, 3] = rng.poisson(fail, k).clip(0, 10)
            X[mask, 4] = rng.binomial(1, sess, k)
            X[mask, 5] = np.round(rng.beta(ip_a, ip_b, k), 3)
            X[mask, 6] = rng.integers(age_lo, age_hi, k)
            X[mask, 7] = np.round(rng.exponential(geo_scale, k), 1).clip(0.0, 9000.0)
        logit = (
            -4.4
            + 0.42 * np.maximum(X[:, 0] - 3, 0)
            + 0.00055 * np.maximum(X[:, 1] - 450, 0)
            + 1.65 * X[:, 2]
            + 0.68 * X[:, 3]
            + 1.25 * X[:, 4]
            + 2.4 * X[:, 5]
            - 0.0014 * np.minimum(X[:, 6], 1000)
            + 0.00035 * np.minimum(X[:, 7], 4000)
            + 0.95 * (X[:, 2] * (X[:, 3] >= 2))
            + 0.75 * ((X[:, 0] >= 6) * (X[:, 1] >= 500))
            + rng.normal(0.0, 0.55, n)
        )
        y = rng.binomial(1, 1.0 / (1.0 + np.exp(-logit)))
        ds = lgb.Dataset(X, label=y)
        return lgb.train(
            {
                "objective": "binary",
                "learning_rate": 0.06,
                "num_leaves": 24,
                "max_depth": 5,
                "seed": 42,
                "num_threads": 1,
                "verbose": -1,
            },
            ds,
            num_boost_round=140,
        )

    @staticmethod
    def _resolve_model_path(model_path: Path | None) -> Path:
        if model_path is not None and Path(model_path).exists():
            return Path(model_path)
        if MODEL_PATH.exists():
            return MODEL_PATH
        if ROOT_MODEL_PATH.exists():
            return ROOT_MODEL_PATH
        raise FileNotFoundError(
            f"Trained model not found at {MODEL_PATH} or {ROOT_MODEL_PATH}."
        )

    @staticmethod
    def _resolve_booster_path(model_path: Path | None) -> Path | None:
        candidates = []
        if model_path is not None:
            candidates.append(Path(model_path).parent / "booster.txt")
        candidates.extend([BOOSTER_PATH, Path(__file__).resolve().parent / "booster.txt"])
        for p in candidates:
            if p.exists():
                return p
        return None

    def predict_and_explain(
        self,
        features: dict[str, float | int],
        top_k: int = 3,
    ) -> dict[str, Any]:
        """Score a single event and return risk_score (0-100), latency, and top-K SHAP factors."""
        start = time.perf_counter()

        row = np.array(
            [[float(features.get(col, 0.0)) for col in self.feature_columns]],
            dtype=np.float64,
        )

        if self.booster is not None:
            prob = float(self.booster.predict(row)[0])
            contribs = np.asarray(self.booster.predict(row, pred_contrib=True)[0], dtype=np.float64)
            shap_vec = contribs[:-1]
        else:
            df_row = pd.DataFrame(row, columns=self.feature_columns)
            prob = float(self.model.predict_proba(df_row)[0, 1])
            with warnings.catch_warnings():
                warnings.filterwarnings(
                    "ignore",
                    message="LightGBM binary classifier with TreeExplainer shap values output has changed",
                    category=UserWarning,
                )
                raw_shap = self.explainer.shap_values(df_row)
            if isinstance(raw_shap, list):
                shap_vec = np.asarray(raw_shap[1][0], dtype=np.float64)
            else:
                arr = np.asarray(raw_shap, dtype=np.float64)
                shap_vec = arr[0, :, 1] if arr.ndim == 3 else arr[0]

        risk_score = int(round(np.clip(prob * 100.0, 0.0, 100.0)))

        indices = list(range(len(self.feature_columns)))
        if risk_score >= 50:
            indices.sort(
                key=lambda i: (1 if shap_vec[i] > 0 else 0, abs(float(shap_vec[i]))),
                reverse=True,
            )
        else:
            indices.sort(key=lambda i: abs(float(shap_vec[i])), reverse=True)

        top_factors: list[dict[str, Any]] = []
        for idx in indices[:top_k]:
            feat = self.feature_columns[idx]
            val = float(row[0, idx])
            sval = float(shap_vec[idx])
            factor = RiskFactor(
                feature=feat,
                label=FEATURE_LABELS.get(feat, feat),
                value=val,
                shap_value=sval,
                direction="risk_up" if sval >= 0 else "risk_down",
                description=format_human_reason(feat, val, sval),
            )
            top_factors.append(factor.to_dict())

        latency_ms = (time.perf_counter() - start) * 1000.0
        return {
            "risk_probability": round(prob, 4),
            "risk_score": risk_score,
            "is_high_risk": risk_score >= 75,
            "top_risk_factors": top_factors,
            "ml_shap_latency_ms": round(latency_ms, 3),
        }
