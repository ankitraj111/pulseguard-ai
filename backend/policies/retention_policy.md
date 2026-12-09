# PulseGuard AI — Customer Retention & Friction-Minimization Policy

## 1. Purpose & Balance
False-positive blocks erode customer trust and cause checkout abandonment. While protecting against fraud is mandatory for `risk_score >= 75`, all customer-facing interventions must minimize friction for potentially legitimate users (such as high-tenure VIP accounts or traveling customers).

## 2. VIP & High-Tenure Account Handling (`account_age_days >= 365`)
- **Rule R-101 (Travel & Device Grace):** If an established account (`account_age_days >= 365`) triggers `risk_score` between `75` and `86` primarily due to `device_change` or `geo_distance_km` without `failed_attempts >= 3`, prefer `STEP_UP_MFA` (one-tap biometric/OTP confirmation) instead of a full account freeze (`FREEZE_AND_ESCALATE`).
- **Rule R-102 (Instant Recovery Path):** Every `STEP_UP_MFA` or `FREEZE_AND_ESCALATE` message must provide a clear, 1-click self-service verification or priority support path so genuine users can unblock their transaction in under 60 seconds.

## 3. Session Drop & Checkout Recovery (`session_drop == 1`)
- **Rule R-201:** When `session_drop == 1` contributes heavily to the risk score alongside moderate velocity, offer a secure "Resume & Verify Checkout" link rather than silently failing the payment, reducing accidental churn from flaky mobile networks.

## 4. Approved Customer Messaging Guidelines
- **Never** use alarming words like "fraudster", "banned", or "terminated" in automated customer messages.
- **Always** reference the general protective reason (e.g., "unusual sign-in location", "rapid consecutive attempts", or "unrecognized device") without leaking exact model thresholds or internal rules.
- **Always** keep `customer_message` concise (2–3 sentences), empathetic, and action-oriented.
