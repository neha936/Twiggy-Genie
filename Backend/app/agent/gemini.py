"""Gemini-backed agent client for FoodPilot."""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import get_settings


class AgentError(RuntimeError):
    """Base agent provider error."""


class AgentUnavailableError(AgentError):
    """Raised when the agent provider is not configured."""


class AgentRateLimitError(AgentError):
    """Raised when the provider rate-limits the request."""


class GeminiClient:
    """Minimal Gemini generateContent client using the REST API."""

    def __init__(
        self,
        *,
        api_key: str | None = None,
        model: str | None = None,
        api_base: str | None = None,
        timeout: float | None = None,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        settings = get_settings()
        self.api_key = api_key if api_key is not None else settings.gemini_api_key
        self.model = model or settings.gemini_model
        self.api_base = (api_base or settings.gemini_api_base).rstrip("/")
        self.timeout = timeout if timeout is not None else settings.gemini_timeout_seconds
        self._transport = transport

    def generate_text(
        self,
        prompt: str,
        *,
        system_instruction: str | None = None,
        generation_config: dict[str, Any] | None = None,
    ) -> str:
        if not self.api_key:
            raise AgentUnavailableError("GEMINI_API_KEY is not configured")

        body: dict[str, Any] = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": generation_config or {"temperature": 0.2, "maxOutputTokens": 1024},
        }
        if system_instruction:
            body["systemInstruction"] = {"parts": [{"text": system_instruction}]}

        url = f"{self.api_base}/models/{self.model}:generateContent"
        headers = {"x-goog-api-key": self.api_key, "Content-Type": "application/json"}
        with httpx.Client(timeout=self.timeout, transport=self._transport) as client:
            response = client.post(url, headers=headers, json=body)

        if response.status_code == 429:
            raise AgentRateLimitError("Gemini rate limit exceeded; retry later")
        if response.status_code >= 400:
            raise AgentError(f"Gemini request failed with status {response.status_code}")

        try:
            data = response.json()
            parts = data["candidates"][0]["content"]["parts"]
            text = "".join(part.get("text", "") for part in parts).strip()
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise AgentError("Gemini returned an unexpected response") from exc
        if not text:
            raise AgentError("Gemini returned an empty response")
        return text
