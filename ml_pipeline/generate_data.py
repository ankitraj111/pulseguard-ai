"""Synthetic transaction and user-behavior dataset generator for PulseGuard AI."""

from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from faker import Faker

from ml_pipeline.config import (
    DATA_DIR,
    DATASET_PATH,
    DEFAULT_NUM_ROWS,
    FEATURE_COLUMNS,
    RANDOM_SEED,
    TARGET_COLUMN,
)


def generate_synthetic_events(
    num_rows: int = DEFAULT_NUM_ROWS,
    seed: int = RANDOM_SEED,
    output_path: Path = DATASET_PATH,
) -> pd.DataFrame:
    """Generate a realistic synthetic event dataset with fraud/risk archetypes."""
    rng = np.random.default_rng(seed)
    fake = Faker()
    Faker.seed(seed)

    # Archetype mixture:
    # 0: Normal baseline traffic (~72%)
    # 1: Legitimate high-value / busy users (~10% - tests false positive resistance)
    # 2: Velocity & credential stuffing spike (~9%)
    # 3: Account takeover / device swap + geo jump (~9%)
    archetypes = rng.choice([0, 1, 2, 3], size=num_rows, p=[0.72, 0.10, 0.09, 0.09])

    velocity = np.zeros(num_rows, dtype=np.int32)
    amount = np.zeros(num_rows, dtype=np.float64)
    device_change = np.zeros(num_rows, dtype=np.int32)
    failed_attempts = np.zeros(num_rows, dtype=np.int32)
    session_drop = np.zeros(num_rows, dtype=np.int32)
    ip_risk_score = np.zeros(num_rows, dtype=np.float64)
    account_age_days = np.zeros(num_rows, dtype=np.int32)
    geo_distance_km = np.zeros(num_rows, dtype=np.float64)

    # Normal baseline
    mask0 = archetypes == 0
    n0 = int(mask0.sum())
    velocity[mask0] = rng.poisson(1.4, n0).clip(1, 6)
    amount[mask0] = np.round(rng.lognormal(mean=3.8, sigma=0.75, size=n0), 2).clip(5.0, 900.0)
    device_change[mask0] = rng.binomial(1, 0.05, n0)
    failed_attempts[mask0] = rng.choice([0, 1, 2], size=n0, p=[0.85, 0.12, 0.03])
    session_drop[mask0] = rng.binomial(1, 0.04, n0)
    ip_risk_score[mask0] = np.round(rng.beta(1.5, 8.0, n0), 3)
    account_age_days[mask0] = rng.integers(60, 1800, n0)
    geo_distance_km[mask0] = np.round(rng.exponential(12.0, n0), 1).clip(0.0, 150.0)

    # Legitimate high-value / power users (e.g. corporate buyer or traveler)
    mask1 = archetypes == 1
    n1 = int(mask1.sum())
    velocity[mask1] = rng.poisson(3.2, n1).clip(1, 9)
    amount[mask1] = np.round(rng.lognormal(mean=6.4, sigma=0.55, size=n1), 2).clip(300.0, 4500.0)
    device_change[mask1] = rng.binomial(1, 0.18, n1)
    failed_attempts[mask1] = rng.choice([0, 1], size=n1, p=[0.88, 0.12])
    session_drop[mask1] = rng.binomial(1, 0.06, n1)
    ip_risk_score[mask1] = np.round(rng.beta(2.0, 6.5, n1), 3)
    account_age_days[mask1] = rng.integers(240, 2200, n1)
    geo_distance_km[mask1] = np.round(rng.exponential(95.0, n1), 1).clip(0.0, 1200.0)

    # Velocity & brute-force spike
    mask2 = archetypes == 2
    n2 = int(mask2.sum())
    velocity[mask2] = rng.integers(6, 22, n2)
    amount[mask2] = np.round(rng.lognormal(mean=5.5, sigma=0.95, size=n2), 2).clip(40.0, 8500.0)
    device_change[mask2] = rng.binomial(1, 0.55, n2)
    failed_attempts[mask2] = rng.integers(2, 10, n2)
    session_drop[mask2] = rng.binomial(1, 0.42, n2)
    ip_risk_score[mask2] = np.round(rng.beta(5.0, 2.2, n2), 3)
    account_age_days[mask2] = rng.integers(1, 400, n2)
    geo_distance_km[mask2] = np.round(rng.exponential(350.0, n2), 1).clip(0.0, 6500.0)

    # Account takeover / device swap + high amount + session anomaly
    mask3 = archetypes == 3
    n3 = int(mask3.sum())
    velocity[mask3] = rng.integers(3, 14, n3)
    amount[mask3] = np.round(rng.lognormal(mean=6.9, sigma=0.7, size=n3), 2).clip(250.0, 15000.0)
    device_change[mask3] = rng.binomial(1, 0.88, n3)
    failed_attempts[mask3] = rng.integers(1, 7, n3)
    session_drop[mask3] = rng.binomial(1, 0.58, n3)
    ip_risk_score[mask3] = np.round(rng.beta(6.0, 2.0, n3), 3)
    account_age_days[mask3] = rng.integers(1, 900, n3)
    geo_distance_km[mask3] = np.round(rng.uniform(400.0, 9000.0, n3), 1)

    # Latent log-odds risk model with realistic non-linear interactions + label noise
    logit = (
        -4.4
        + 0.42 * np.maximum(velocity - 3, 0)
        + 0.00055 * np.maximum(amount - 450.0, 0)
        + 1.65 * device_change
        + 0.68 * failed_attempts
        + 1.25 * session_drop
        + 2.4 * ip_risk_score
        - 0.0014 * np.minimum(account_age_days, 1000)
        + 0.00035 * np.minimum(geo_distance_km, 4000.0)
        + 0.95 * (device_change * (failed_attempts >= 2).astype(float))
        + 0.75 * ((velocity >= 6).astype(float) * (amount >= 500.0).astype(float))
        + rng.normal(0.0, 0.55, size=num_rows)
    )
    risk_prob = 1.0 / (1.0 + np.exp(-logit))
    is_high_risk = rng.binomial(1, risk_prob).astype(np.int32)

    base_time = datetime.now(timezone.utc) - timedelta(days=14)
    timestamps = [
        (base_time + timedelta(seconds=int(i * (14 * 86400 / num_rows)))).isoformat()
        for i in range(num_rows)
    ]
    user_pool = [f"usr_{1000 + i}" for i in range(max(500, num_rows // 10))]
    user_ids = rng.choice(user_pool, size=num_rows)
    event_ids = [f"evt_{fake.hexify(text='^^^^^^^^^^')}" for _ in range(num_rows)]

    df = pd.DataFrame(
        {
            "event_id": event_ids,
            "user_id": user_ids,
            "timestamp": timestamps,
            "velocity": velocity,
            "amount": amount,
            "device_change": device_change,
            "failed_attempts": failed_attempts,
            "session_drop": session_drop,
            "ip_risk_score": ip_risk_score,
            "account_age_days": account_age_days,
            "geo_distance_km": geo_distance_km,
            TARGET_COLUMN: is_high_risk,
        }
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)

    pos_rate = df[TARGET_COLUMN].mean()
    print(
        f"Generated {len(df):,} synthetic events -> {output_path} "
        f"(high_risk={pos_rate:.2%}, features={len(FEATURE_COLUMNS)})"
    )
    return df


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate PulseGuard AI synthetic event dataset")
    parser.add_argument("--rows", type=int, default=DEFAULT_NUM_ROWS, help="Number of synthetic rows")
    parser.add_argument("--seed", type=int, default=RANDOM_SEED, help="Random seed")
    parser.add_argument(
        "--output",
        type=Path,
        default=DATASET_PATH,
        help="Destination CSV file path",
    )
    args = parser.parse_args()
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    generate_synthetic_events(num_rows=args.rows, seed=args.seed, output_path=args.output)


if __name__ == "__main__":
    main()
