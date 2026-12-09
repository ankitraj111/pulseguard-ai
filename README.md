# PulseGuard AI — Real-Time Risk Scoring & Autonomous Decision Intelligence Engine

**Live SOC Dashboard:** https://pulseguard-ai-seven.vercel.app  
**Live FastAPI Inference Engine:** https://pulseguard-api.vercel.app/docs  

**PulseGuard AI** is a low-latency risk scoring and decision intelligence platform combining real-time feature tracking (**Redis** with graceful in-memory fallback), sub-millisecond classical ML + Explainable AI (**LightGBM + SHAP TreeExplainer**), and a **Cost-Aware Gatekeeper** that routes only high-risk events (`risk_score >= 75`) to a **RAG + LLM Decision Copilot** (**ChromaDB + LangChain**).

---

## System Architecture

```mermaid
flowchart TB
    UI["1. Command Center Dashboard<br/>Next.js 15 App Router · TailwindCSS · Recharts"] -->|POST /api/v1/score| API["2. FastAPI Inference Gateway<br/>Async Python · Pydantic v2 · Prometheus /metrics"]

    API -->|Step A: Rolling 5-min Features| FS["3. Real-Time Feature Store<br/>Redis Pipelined ZSET / In-Memory Fallback"]
    API -->|Step B: Score + Top-3 Drivers| ML["4. ML & XAI Engine<br/>LightGBM + SHAP TreeExplainer (model.joblib)"]

    ML -->|"risk_score < 75 (Fast Path)"| DIRECT["Return ALLOW / MONITOR Directly<br/>0 LLM Tokens · Sub-15ms SLA"]
    ML -->|"risk_score >= 75 (Cost-Aware Gatekeeper)"| COPILOT["5. Hybrid GenAI + RAG Decision Copilot<br/>LangChain (Groq / OpenAI / Ollama / Local Policy Synthesizer)"]

    CHROMA["ChromaDB Vector Store<br/>fraud_policy.md & retention_policy.md"] --> COPILOT
    COPILOT --> AUDIT["6. Persistent Audit Store (SQLite)<br/>Decisions · SHAP Drivers · Action Plans"]
    API --> AUDIT

    API -->|/metrics| PROM["7. Prometheus"]
    PROM --> GRAF["Grafana Live Dashboards"]
```

---

## Repository Structure

```text
.
├── ml_pipeline/
│   ├── config.py              # Feature schema & human-readable labels
│   ├── generate_data.py       # Synthetic 15,000-row transaction & behavior generator
│   ├── train.py               # LightGBM training, evaluation & SHAP latency benchmark
│   ├── explainer.py           # Fast SHAP TreeExplainer returning top-3 risk factors
│   └── artifacts/
│       ├── model.joblib       # Serialized LightGBM bundle
│       └── metrics.json       # ROC-AUC, PR-AUC, F1 & latency benchmark report
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI endpoints (/api/v1/score, /decisions, /telemetry, /metrics)
│   │   ├── config.py          # Pydantic BaseSettings environment configuration
│   │   ├── schemas.py         # Strictly typed request/response & CopilotActionPlan schemas
│   │   ├── feature_store.py   # Async Redis sliding-window store + in-memory fallback
│   │   ├── audit_store.py     # Persistent SQLite audit & live telemetry store
│   │   └── metrics.py         # Prometheus counters, gauges & latency histograms
│   ├── copilot/
│   │   ├── rag.py             # ChromaDB policy chunker & deterministic local embedding index
│   │   └── agent.py           # LangChain structured Copilot (Groq/OpenAI/Ollama + local fallback)
│   ├── policies/
│   │   ├── fraud_policy.md    # Tier 1–4 fraud response rules
│   │   └── retention_policy.md# VIP grace & checkout recovery rules (R-101, R-201)
│   ├── tests/
│   │   └── test_api_and_latency.py
│   └── Dockerfile
├── frontend/                  # Next.js 15 + TailwindCSS + Recharts SOC Dashboard
│   ├── src/app/page.tsx
│   ├── src/components/        # RiskGauge, ShapDriversChart, CopilotActionCard, TelemetryPanel, EventSimulator
│   └── Dockerfile
├── infra/
│   ├── docker-compose.yml     # Orchestrates backend, frontend, redis, prometheus, grafana
│   ├── prometheus/prometheus.yml
│   └── grafana/               # Auto-provisioned Prometheus datasource & PulseGuard dashboard
├── Makefile
└── .env.example
```

---

## Verified ML & Latency Benchmarks

Measured locally after running `python -m ml_pipeline.train` (15,000 synthetic rows, 2,250 stratified test rows) and `pytest`:

| Metric / Benchmark | Measured Result | Target |
|---|---|---|
| **ROC-AUC** | **0.9825** | > 0.90 |
| **PR-AUC** | **0.9683** | — |
| **F1 Score** | **0.9455** (Precision `0.9671`, Recall `0.9249`) | — |
| **ML + SHAP Latency (Train script, n=100)** | **p50 = 0.32 ms \| p95 = 0.83 ms \| p99 = 1.09 ms** | < 15.0 ms |
| **End-to-End API ML+SHAP (Pytest, n=50)** | **p50 = 0.36 ms \| p95 = 0.48 ms** | < 15.0 ms |

---

## Quick Start (Local Development)

### 1. Setup & Train Model
```bash
make setup
make train
```

### 2. Run Pytest Suite & Latency Benchmark
```bash
make test
```

### 3. Start Backend & Frontend
Terminal 1 (FastAPI on `http://localhost:8000`):
```bash
make dev-backend
```
Terminal 2 (Next.js SOC Dashboard on `http://localhost:3000`):
```bash
make dev-frontend
```

> **Out-of-the-Box Local Mode:** If Redis or an external LLM API key (`LLM_API_KEY`) is not running locally, PulseGuard AI automatically uses its in-memory 5-minute sliding-window feature store and Policy-Grounded RAG Synthesizer (backed by ChromaDB) so all workflows work immediately without API keys.

### 4. Configure External LLM (Optional: Groq / OpenAI / Ollama)
Copy `.env.example` to `.env` and set:
```bash
LLM_PROVIDER=groq
LLM_API_KEY=gsk_...
LLM_MODEL=llama-3.3-70b-versatile
```

---

## Full Stack with Docker Compose

```bash
make up
```
Services exposed:
- **SOC Command Center:** `http://localhost:3000`
- **FastAPI Swagger Docs:** `http://localhost:8000/docs`
- **Prometheus Metrics:** `http://localhost:9090` (scraping `backend:8000/metrics`)
- **Grafana Dashboard:** `http://localhost:3001` (`admin` / `pulseguard`)

---

## Key API Endpoints

- `POST /api/v1/score` — Updates rolling 5-min features, scores via LightGBM + SHAP, triggers RAG Copilot if `risk_score >= 75`, and logs Prometheus metrics.
- `GET /api/v1/decisions?limit=25` — Returns recent audited decisions and action plans.
- `GET /api/v1/telemetry` — Returns live p50/p95 latency, high-risk catch rate, and Gatekeeper cost savings.
- `GET /metrics` — Prometheus exposition metrics (`pulseguard_requests_total`, `pulseguard_ml_shap_latency_seconds`, `pulseguard_copilot_skipped_total`).
- `GET /health` — Service health, active feature store backend, and ChromaDB chunk count.
