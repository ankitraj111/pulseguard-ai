"""Real-time Redis feature store with sub-2ms pipelining and graceful in-memory fallback."""

from __future__ import annotations

import asyncio
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Any

import redis.asyncio as aioredis


@dataclass
class RollingFeatures:
    velocity: int
    failed_attempts: int
    ip_risk_score: float
    backend: str
    latency_ms: float


class RealTimeFeatureStore:
    """Tracks rolling 5-minute user velocity, failed attempts, and IP/device reputation."""

    def __init__(
        self,
        redis_url: str = "redis://localhost:6379/0",
        window_seconds: int = 300,
        timeout_ms: int = 200,
    ) -> None:
        self.redis_url = redis_url
        self.window_seconds = window_seconds
        self.timeout_seconds = timeout_ms / 1000.0
        self._redis: aioredis.Redis | None = None
        self._redis_available = False

        # In-memory sliding window fallback
        self._lock = asyncio.Lock()
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._failed: dict[str, deque[float]] = defaultdict(deque)
        self._ip_cache: dict[str, float] = {}

    async def connect(self) -> bool:
        """Attempt non-blocking connection to Redis; silently fall back to memory if unavailable."""
        try:
            client = aioredis.from_url(
                self.redis_url,
                encoding="utf-8",
                decode_responses=True,
                socket_connect_timeout=self.timeout_seconds,
                socket_timeout=self.timeout_seconds,
            )
            await asyncio.wait_for(client.ping(), timeout=self.timeout_seconds)
            self._redis = client
            self._redis_available = True
            return True
        except Exception:
            self._redis = None
            self._redis_available = False
            return False

    async def close(self) -> None:
        if self._redis is not None:
            try:
                await self._redis.aclose()
            except Exception:
                pass
            self._redis = None
            self._redis_available = False

    @property
    def backend_name(self) -> str:
        return "redis" if self._redis_available and self._redis is not None else "in-memory"

    async def record_and_fetch(
        self,
        user_id: str,
        event_id: str,
        is_failed_attempt: bool = False,
        explicit_velocity: int | None = None,
        explicit_failed_attempts: int | None = None,
        ip_risk_score: float = 0.12,
    ) -> RollingFeatures:
        """Record current event in the 5-min sliding window and return rolling features."""
        start = time.perf_counter()
        now = time.time()
        cutoff = now - self.window_seconds

        if self._redis_available and self._redis is not None:
            try:
                vel_key = f"pg:vel:{user_id}"
                fail_key = f"pg:fail:{user_id}"
                rep_key = f"pg:rep:{user_id}"

                async with self._redis.pipeline(transaction=False) as pipe:
                    pipe.zremrangebyscore(vel_key, "-inf", cutoff)
                    pipe.zadd(vel_key, {event_id: now})
                    pipe.zcard(vel_key)
                    pipe.expire(vel_key, self.window_seconds + 30)

                    pipe.zremrangebyscore(fail_key, "-inf", cutoff)
                    if is_failed_attempt:
                        pipe.zadd(fail_key, {event_id: now})
                    pipe.zcard(fail_key)
                    pipe.expire(fail_key, self.window_seconds + 30)

                    pipe.hset(rep_key, mapping={"ip_risk_score": str(ip_risk_score)})
                    pipe.expire(rep_key, 3600)
                    results = await asyncio.wait_for(
                        pipe.execute(), timeout=self.timeout_seconds
                    )

                rolling_vel = int(results[2])
                rolling_fail = int(results[6] if is_failed_attempt else results[5])
                resolved_vel = max(rolling_vel, explicit_velocity or 1)
                resolved_fail = (
                    explicit_failed_attempts
                    if explicit_failed_attempts is not None
                    else rolling_fail
                )
                latency_ms = (time.perf_counter() - start) * 1000.0
                return RollingFeatures(
                    velocity=resolved_vel,
                    failed_attempts=resolved_fail,
                    ip_risk_score=ip_risk_score,
                    backend="redis",
                    latency_ms=round(latency_ms, 3),
                )
            except Exception:
                # Graceful degradation to in-memory sliding window
                self._redis_available = False

        # In-memory fallback
        async with self._lock:
            ev_q = self._events[user_id]
            while ev_q and ev_q[0] < cutoff:
                ev_q.popleft()
            ev_q.append(now)
            rolling_vel = len(ev_q)

            fail_q = self._failed[user_id]
            while fail_q and fail_q[0] < cutoff:
                fail_q.popleft()
            if is_failed_attempt:
                fail_q.append(now)
            rolling_fail = len(fail_q)

            self._ip_cache[user_id] = ip_risk_score

        resolved_vel = max(rolling_vel, explicit_velocity or 1)
        resolved_fail = (
            explicit_failed_attempts if explicit_failed_attempts is not None else rolling_fail
        )
        latency_ms = (time.perf_counter() - start) * 1000.0
        return RollingFeatures(
            velocity=resolved_vel,
            failed_attempts=resolved_fail,
            ip_risk_score=ip_risk_score,
            backend="in-memory",
            latency_ms=round(latency_ms, 3),
        )

    async def reset_user(self, user_id: str) -> dict[str, Any]:
        """Clear sliding-window counters for a user (useful for simulation resets)."""
        if self._redis_available and self._redis is not None:
            try:
                await self._redis.delete(
                    f"pg:vel:{user_id}", f"pg:fail:{user_id}", f"pg:rep:{user_id}"
                )
            except Exception:
                pass
        async with self._lock:
            self._events.pop(user_id, None)
            self._failed.pop(user_id, None)
            self._ip_cache.pop(user_id, None)
        return {"user_id": user_id, "reset": True}
