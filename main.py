"""Root ASGI entrypoint exporting PulseGuard AI FastAPI app."""

from backend.app.main import app

__all__ = ["app"]
