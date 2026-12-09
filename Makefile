.PHONY: setup train test dev-backend dev-frontend build-frontend bench up down logs

PYTHON ?= .venv/bin/python
PYTEST ?= .venv/bin/pytest
UVICORN ?= .venv/bin/uvicorn

setup:
	uv venv .venv --python 3.12
	uv pip install --python $(PYTHON) -r ml_pipeline/requirements.txt
	uv pip install --python $(PYTHON) -r backend/requirements.txt
	cd frontend && npm install

train:
	$(PYTHON) -m ml_pipeline.generate_data
	$(PYTHON) -m ml_pipeline.train

test:
	$(PYTEST)

bench:
	$(PYTEST) -k test_latency_benchmark_p95_under_15ms

dev-backend:
	$(UVICORN) backend.app.main:app --host 0.0.0.0 --port 8000 --reload

dev-frontend:
	cd frontend && npm run dev

build-frontend:
	cd frontend && npm run build

up:
	docker compose -f infra/docker-compose.yml up --build -d

down:
	docker compose -f infra/docker-compose.yml down

logs:
	docker compose -f infra/docker-compose.yml logs -f
