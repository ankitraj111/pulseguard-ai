"""Hybrid RAG + LLM Decision Copilot with OpenAI/Groq/Ollama support and local fallback."""

from __future__ import annotations

import asyncio
import json
from typing import Any

try:
    from langchain_core.prompts import ChatPromptTemplate
    from langchain_openai import ChatOpenAI

    HAS_LANGCHAIN = True
except ImportError:
    ChatPromptTemplate = None  # type: ignore[assignment]
    ChatOpenAI = None  # type: ignore[assignment]
    HAS_LANGCHAIN = False

from backend.app.config import Settings
from backend.app.schemas import CopilotActionPlan
from backend.copilot.rag import PolicyKnowledgeBase, RetrievedPolicyChunk


SYSTEM_PROMPT = """You are PulseGuard AI's Autonomous Risk & Retention Decision Copilot.
Given an incoming high-risk event (risk_score >= 75), its top 3 SHAP risk drivers, and retrieved company policy excerpts,
produce a strictly structured JSON action plan balancing fraud prevention with customer retention.

Rules:
- Never use accusatory words like "fraudster", "banned", or "terminated" in customer_message.
- Never leak internal model thresholds or raw SHAP numbers to the customer.
- Respect VIP/high-tenure grace rules (account_age_days >= 365) and session-drop recovery rules when applicable.
- Cite the retrieved policy sections in policy_citations.
"""


class DecisionCopilot:
    """Generates strictly validated JSON action plans grounded in ChromaDB company policies."""

    def __init__(self, knowledge_base: PolicyKnowledgeBase, settings: Settings) -> None:
        self.kb = knowledge_base
        self.settings = settings
        self._llm = self._build_llm_client()

    def _build_llm_client(self) -> Any | None:
        if not HAS_LANGCHAIN:
            return None
        provider = self.settings.LLM_PROVIDER.lower().strip()
        if provider == "local":
            return None

        api_key = self.settings.LLM_API_KEY.strip()
        base_url = self.settings.LLM_BASE_URL.strip()

        if provider == "groq" or (provider == "auto" and api_key.startswith("gsk_")):
            if not api_key:
                return None
            return ChatOpenAI(
                model=self.settings.LLM_MODEL or "llama-3.3-70b-versatile",
                api_key=api_key,
                base_url=base_url or "https://api.groq.com/openai/v1",
                temperature=0.1,
                timeout=self.settings.LLM_TIMEOUT_SECONDS,
            )

        if provider == "ollama":
            return ChatOpenAI(
                model=self.settings.LLM_MODEL or "llama3.2",
                api_key=api_key or "ollama",
                base_url=base_url or "http://localhost:11434/v1",
                temperature=0.1,
                timeout=self.settings.LLM_TIMEOUT_SECONDS,
            )

        if provider in {"openai", "auto"} and api_key:
            kwargs: dict[str, Any] = {
                "model": self.settings.LLM_MODEL or "gpt-4o-mini",
                "api_key": api_key,
                "temperature": 0.1,
                "timeout": self.settings.LLM_TIMEOUT_SECONDS,
            }
            if base_url:
                kwargs["base_url"] = base_url
            return ChatOpenAI(**kwargs)

        return None

    @property
    def active_provider_name(self) -> str:
        if self._llm is None:
            return "local-policy-copilot"
        return self.settings.LLM_PROVIDER if self.settings.LLM_PROVIDER != "auto" else "llm-api"

    async def generate_action_plan(
        self,
        risk_score: int,
        features: dict[str, float | int],
        top_risk_factors: list[dict[str, Any]],
    ) -> CopilotActionPlan:
        """Retrieve relevant policy rules from ChromaDB and synthesize a validated action plan."""
        driver_names = ", ".join(f["feature"] for f in top_risk_factors)
        tier_hint = "Tier 4 Critical freeze" if risk_score >= 90 else "Tier 3 High step-up MFA"
        vip_hint = "VIP retention grace" if int(features.get("account_age_days", 0)) >= 365 else ""
        session_hint = "session drop checkout recovery" if int(features.get("session_drop", 0)) == 1 else ""

        query = f"{tier_hint} {driver_names} {vip_hint} {session_hint}".strip()
        chunks = self.kb.retrieve(query=query, top_k=3)

        if self._llm is not None:
            try:
                return await self._invoke_langchain_llm(
                    risk_score=risk_score,
                    features=features,
                    top_risk_factors=top_risk_factors,
                    chunks=chunks,
                )
            except Exception:
                # Graceful fallback to deterministic policy-grounded synthesizer
                pass

        return self._synthesize_local_plan(
            risk_score=risk_score,
            features=features,
            top_risk_factors=top_risk_factors,
            chunks=chunks,
        )

    async def _invoke_langchain_llm(
        self,
        risk_score: int,
        features: dict[str, float | int],
        top_risk_factors: list[dict[str, Any]],
        chunks: list[RetrievedPolicyChunk],
    ) -> CopilotActionPlan:
        assert self._llm is not None
        policy_context = "\n\n".join(
            f"[{c.source} :: {c.section}]\n{c.content}" for c in chunks
        )
        prompt = ChatPromptTemplate.from_messages(
            [
                ("system", SYSTEM_PROMPT),
                (
                    "human",
                    "Risk Score: {risk_score}/100\n"
                    "Event Features: {features_json}\n"
                    "Top 3 SHAP Drivers: {drivers_json}\n\n"
                    "Retrieved Company Policies:\n{policy_context}\n\n"
                    "Return the structured CopilotActionPlan.",
                ),
            ]
        )
        structured_llm = self._llm.with_structured_output(CopilotActionPlan)
        chain = prompt | structured_llm

        result: CopilotActionPlan = await asyncio.wait_for(
            chain.ainvoke(
                {
                    "risk_score": risk_score,
                    "features_json": json.dumps(features),
                    "drivers_json": json.dumps(top_risk_factors),
                    "policy_context": policy_context,
                }
            ),
            timeout=self.settings.LLM_TIMEOUT_SECONDS,
        )
        citations = [f"{c.source} ({c.section})" for c in chunks]
        return CopilotActionPlan(
            action_type=result.action_type,
            reason_summary=result.reason_summary,
            recommended_step=result.recommended_step,
            customer_message=result.customer_message,
            policy_citations=result.policy_citations or citations,
            provider=self.active_provider_name,
        )

    @staticmethod
    def _synthesize_local_plan(
        risk_score: int,
        features: dict[str, float | int],
        top_risk_factors: list[dict[str, Any]],
        chunks: list[RetrievedPolicyChunk],
    ) -> CopilotActionPlan:
        """Deterministic RAG-grounded synthesizer that enforces Fraud & Retention policies."""
        account_age = int(features.get("account_age_days", 0))
        failed_attempts = int(features.get("failed_attempts", 0))
        device_change = int(features.get("device_change", 0))
        session_drop = int(features.get("session_drop", 0))
        velocity = int(features.get("velocity", 1))
        amount = float(features.get("amount", 0.0))

        is_vip_grace = (
            account_age >= 365
            and 75 <= risk_score <= 86
            and failed_attempts < 3
        )

        if risk_score >= 90 and not is_vip_grace:
            action_type = "FREEZE_AND_ESCALATE"
            recommended_step = (
                "Immediately place a protective hold on the $"
                f"{amount:,.2f} transaction, revoke active refresh tokens, "
                "and escalate the SHAP attribution bundle to Tier-2 SOC Fraud Ops."
            )
            customer_message = (
                "We paused a recent high-value request on your account after noticing "
                "unusual activity from an unfamiliar session. For your protection, please "
                "complete a quick identity verification via the security link sent to your "
                "primary email to restore full access."
            )
        else:
            action_type = "STEP_UP_MFA"
            if session_drop == 1 and velocity >= 4:
                recommended_step = (
                    "Hold settlement temporarily and issue a one-tap Passkey / OTP "
                    "Step-Up MFA with a 'Resume & Verify Checkout' recovery link (Rule R-201)."
                )
                customer_message = (
                    "It looks like your checkout session was interrupted during rapid activity. "
                    "Please complete a quick one-tap verification to confirm it is you and "
                    "resume your order safely."
                )
            elif is_vip_grace:
                recommended_step = (
                    "Apply Retention Rule R-101 (VIP/High-Tenure Grace): avoid full account freeze "
                    "and request lightweight biometric or OTP Step-Up MFA."
                )
                customer_message = (
                    "We noticed a sign-in or payment from a new device or location. "
                    "As a quick safeguard, please confirm this request with a one-tap "
                    "verification code so you can continue in under a minute."
                )
            else:
                recommended_step = (
                    "Pause outbound settlement and trigger mandatory WebAuthn or Authenticator "
                    "Step-Up MFA verification before releasing the transaction (Tier 3)."
                )
                customer_message = (
                    "For your security, we need a quick additional verification step before "
                    "completing this transaction due to unusual account activity. Please confirm "
                    "with your authenticator or one-time passcode."
                )

        driver_summary = "; ".join(
            f"{d['label']} ({d['value']})" for d in top_risk_factors[:3]
        )
        reason_summary = (
            f"Risk score {risk_score}/100 triggered autonomous policy review. "
            f"Primary SHAP drivers: {driver_summary}."
        )
        if device_change == 1 and failed_attempts >= 2:
            reason_summary += " Concurrent device change and failed attempts indicate elevated takeover risk."

        citations = [f"{c.source} :: {c.section}" for c in chunks] or [
            "fraud_policy.md :: Tier 3 & Tier 4",
            "retention_policy.md :: Rule R-101",
        ]

        return CopilotActionPlan(
            action_type=action_type,
            reason_summary=reason_summary,
            recommended_step=recommended_step,
            customer_message=customer_message,
            policy_citations=citations,
            provider="local-policy-copilot",
        )
