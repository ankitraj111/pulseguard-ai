"""Train LightGBM risk scoring classifier and benchmark SHAP latency."""

from __future__ import annotations

import json
import shutil
import time
from datetime import datetime, timezone

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.metrics import (
    average_precision_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

from ml_pipeline.config import (
    ARTIFACTS_DIR,
    DATASET_PATH,
    FEATURE_COLUMNS,
    METADATA_PATH,
    METRICS_PATH,
    MODEL_PATH,
    RANDOM_SEED,
    ROOT_MODEL_PATH,
    TARGET_COLUMN,
)
from ml_pipeline.explainer import RiskExplainer
from ml_pipeline.generate_data import generate_synthetic_events


def train_and_evaluate() -> dict:
    """Train LightGBM classifier, evaluate metrics, save joblib artifact, and benchmark SHAP."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    if not DATASET_PATH.exists():
        df = generate_synthetic_events()
    else:
        df = pd.read_csv(DATASET_PATH)

    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN]

    X_train, X_temp, y_train, y_temp = train_test_split(
        X, y, test_size=0.30, random_state=RANDOM_SEED, stratify=y
    )
    X_val, X_test, y_val, y_test = train_test_split(
        X_temp, y_temp, test_size=0.50, random_state=RANDOM_SEED, stratify=y_temp
    )

    model = lgb.LGBMClassifier(
        n_estimators=220,
        learning_rate=0.05,
        num_leaves=31,
        max_depth=6,
        min_child_samples=30,
        subsample=0.85,
        colsample_bytree=0.85,
        reg_alpha=0.1,
        reg_lambda=1.0,
        random_state=RANDOM_SEED,
        n_jobs=1,  # Single-thread deterministic inference minimizes per-request overhead
        verbose=-1,
    )

    model.fit(
        X_train,
        y_train,
        eval_set=[(X_val, y_val)],
        callbacks=[lgb.early_stopping(stopping_rounds=25, verbose=False)],
    )

    y_prob = model.predict_proba(X_test)[:, 1]
    y_pred = (y_prob >= 0.5).astype(int)

    roc_auc = float(roc_auc_score(y_test, y_prob))
    pr_auc = float(average_precision_score(y_test, y_prob))
    f1 = float(f1_score(y_test, y_pred))
    precision = float(precision_score(y_test, y_pred))
    recall = float(recall_score(y_test, y_pred))
    cm = confusion_matrix(y_test, y_pred).tolist()

    bundle = {
        "model": model,
        "feature_columns": FEATURE_COLUMNS,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "version": "1.0.0",
    }
    joblib.dump(bundle, MODEL_PATH)
    shutil.copy2(MODEL_PATH, ROOT_MODEL_PATH)

    # Benchmark end-to-end single-event LightGBM + SHAP latency
    explainer = RiskExplainer(MODEL_PATH)
    sample_events = X_test.iloc[:100].to_dict(orient="records")
    # Warmup
    _ = explainer.predict_and_explain(sample_events[0])

    latencies = []
    for row in sample_events:
        t0 = time.perf_counter()
        _ = explainer.predict_and_explain(row)
        latencies.append((time.perf_counter() - t0) * 1000.0)

    p50_ms = float(np.percentile(latencies, 50))
    p95_ms = float(np.percentile(latencies, 95))
    p99_ms = float(np.percentile(latencies, 99))

    importances = {
        feat: int(imp)
        for feat, imp in zip(FEATURE_COLUMNS, model.feature_importances_)
    }

    metrics = {
        "dataset_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "val_rows": int(len(X_val)),
        "test_rows": int(len(X_test)),
        "positive_rate": round(float(y.mean()), 4),
        "roc_auc": round(roc_auc, 4),
        "pr_auc": round(pr_auc, 4),
        "f1_score": round(f1, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "confusion_matrix": cm,
        "best_iteration": int(model.best_iteration_ or model.n_estimators),
        "latency_benchmark_ms": {
            "p50": round(p50_ms, 3),
            "p95": round(p95_ms, 3),
            "p99": round(p99_ms, 3),
        },
        "feature_importances": importances,
    }

    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    METADATA_PATH.write_text(
        json.dumps(
            {
                "feature_columns": FEATURE_COLUMNS,
                "target_column": TARGET_COLUMN,
                "model_path": str(MODEL_PATH),
                "trained_at": bundle["trained_at"],
            },
            indent=2,
        )
    )

    print("\n=== PulseGuard AI — LightGBM Evaluation Report ===")
    print(f"ROC-AUC:   {roc_auc:.4f} (Target > 0.90)")
    print(f"PR-AUC:    {pr_auc:.4f}")
    print(f"F1 Score:  {f1:.4f} | Precision: {precision:.4f} | Recall: {recall:.4f}")
    print(f"SHAP+ML Latency (n=100): p50={p50_ms:.2f}ms | p95={p95_ms:.2f}ms | p99={p99_ms:.2f}ms")
    print(f"Saved model -> {MODEL_PATH} and {ROOT_MODEL_PATH}")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred, digits=4))

    if roc_auc < 0.90:
        raise RuntimeError(f"ROC-AUC {roc_auc:.4f} did not meet >0.90 target")

    return metrics


if __name__ == "__main__":
    train_and_evaluate()
