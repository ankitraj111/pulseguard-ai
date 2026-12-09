"""Shared configuration and feature metadata for PulseGuard AI ML pipeline."""

from pathlib import Path

ML_PIPELINE_DIR = Path(__file__).resolve().parent
DATA_DIR = ML_PIPELINE_DIR / "data"
ARTIFACTS_DIR = ML_PIPELINE_DIR / "artifacts"

DATASET_PATH = DATA_DIR / "synthetic_events.csv"
MODEL_PATH = ARTIFACTS_DIR / "model.joblib"
ROOT_MODEL_PATH = ML_PIPELINE_DIR / "model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "metrics.json"
METADATA_PATH = ARTIFACTS_DIR / "feature_metadata.json"

RANDOM_SEED = 42
DEFAULT_NUM_ROWS = 15000

FEATURE_COLUMNS = [
    "velocity",
    "amount",
    "device_change",
    "failed_attempts",
    "session_drop",
    "ip_risk_score",
    "account_age_days",
    "geo_distance_km",
]

TARGET_COLUMN = "is_high_risk"

FEATURE_LABELS = {
    "velocity": "5-min Transaction Velocity",
    "amount": "Transaction Amount (USD)",
    "device_change": "Device Fingerprint Change",
    "failed_attempts": "Recent Failed Attempts",
    "session_drop": "Abnormal Session Drop",
    "ip_risk_score": "IP Reputation Risk",
    "account_age_days": "Account Tenure (Days)",
    "geo_distance_km": "Geo-Location Jump (km)",
}
