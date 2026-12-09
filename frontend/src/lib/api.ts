import {
  HealthResponse,
  IncomingEventPayload,
  PolicyChunk,
  ScoreResponse,
  TelemetrySummary,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/proxy";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health");
}

export function scoreEvent(payload: IncomingEventPayload): Promise<ScoreResponse> {
  return requestJson<ScoreResponse>("/api/v1/score", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchTelemetry(): Promise<TelemetrySummary> {
  return requestJson<TelemetrySummary>("/api/v1/telemetry");
}

export function fetchRecentDecisions(limit = 15): Promise<ScoreResponse[]> {
  return requestJson<ScoreResponse[]>(`/api/v1/decisions?limit=${limit}`);
}

export function resetSimulatorUser(userId: string): Promise<{ user_id: string; reset: boolean }> {
  return requestJson(`/api/v1/simulator/reset/${encodeURIComponent(userId)}`, {
    method: "POST",
  });
}

export function fetchPolicies(): Promise<PolicyChunk[]> {
  return requestJson<PolicyChunk[]>("/api/v1/policies");
}
