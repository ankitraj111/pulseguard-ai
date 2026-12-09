export type RiskTier = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
export type DecisionType = "ALLOW" | "MONITOR" | "STEP_UP_MFA" | "FREEZE_AND_ESCALATE";

export interface IncomingEventPayload {
  user_id: string;
  amount: number;
  device_change: number;
  failed_attempts?: number;
  is_failed_attempt?: boolean;
  session_drop: number;
  velocity?: number;
  ip_risk_score: number;
  account_age_days: number;
  geo_distance_km: number;
  scenario_label?: string;
}

export interface TopRiskFactor {
  feature: string;
  label: string;
  value: number;
  shap_value: number;
  impact_score: number;
  direction: "risk_up" | "risk_down";
  description: string;
}

export interface CopilotActionPlan {
  action_type: DecisionType;
  reason_summary: string;
  recommended_step: string;
  customer_message: string;
  policy_citations: string[];
  provider: string;
}

export interface LatencyBreakdown {
  feature_store_ms: number;
  ml_shap_ms: number;
  copilot_ms: number;
  total_ms: number;
}

export interface ScoreResponse {
  event_id: string;
  user_id: string;
  timestamp: string;
  risk_score: number;
  risk_probability: number;
  risk_tier: RiskTier;
  decision: DecisionType;
  copilot_triggered: boolean;
  feature_store_backend: "redis" | "in-memory";
  features_used: Record<string, number>;
  top_risk_factors: TopRiskFactor[];
  action_plan: CopilotActionPlan | null;
  latency_ms: LatencyBreakdown;
  scenario_label?: string | null;
}

export interface TelemetrySummary {
  total_requests: number;
  high_risk_count: number;
  high_risk_catch_rate: number;
  copilot_invocations: number;
  copilot_bypassed: number;
  gatekeeper_savings_pct: number;
  p50_ml_latency_ms: number;
  p95_ml_latency_ms: number;
  p95_total_latency_ms: number;
  avg_risk_score: number;
  feature_store_backend: "redis" | "in-memory";
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  feature_store_backend: string;
  indexed_policy_chunks: number;
  copilot_provider: string;
  gatekeeper_threshold: number;
}

export interface PolicyChunk {
  id: string;
  source: string;
  section: string;
  content: string;
}
