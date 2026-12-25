"""Gemini provider with function-calling support."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.agent.exceptions import (
    AgentAuthError,
    AgentEmptyResponseError,
    AgentInvalidArgumentError,
    AgentNetworkError,
    AgentProviderError,
    AgentRateLimitError,
    AgentServerError,
    AgentTruncatedError,
    AgentUnavailableError,
)
from app.core.config import get_settings


@dataclass
class ProviderResponse:
    text: str
    function_calls: list[dict[str, Any]] = field(default_factory=list)
    raw_parts: list[dict[str, Any]] = field(default_factory=list)
    finish_reason: str | None = None
    usage: dict[str, Any] = field(default_factory=dict)


class GeminiProvider:
    """HTTPX REST provider for Gemini generateContent with tools."""

    def __init__(
        self,
        *,
        api_key: str | None = None,
        model: str | None = None,
        api_base: str | None = None,
        timeout: float | None = None,
        retries: int | None = None,
        backoff_seconds: float | None = None,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        settings = get_settings()
        self.api_key = api_key if api_key is not None else settings.gemini_api_key
        self.model = model or settings.gemini_model
        self.api_base = (api_base or settings.gemini_api_base).rstrip("/")
        self.timeout = timeout if timeout is not None else settings.gemini_timeout_seconds
        self.retries = retries if retries is not None else settings.agent_provider_retries
        self.backoff_seconds = backoff_seconds if backoff_seconds is not None else settings.agent_provider_backoff_seconds
        self._transport = transport

    def _headers(self) -> dict[str, str]:
        return {"x-goog-api-key": self.api_key or "", "Content-Type": "application/json"}

    def _map_error(self, status_code: int) -> Exception:
        if status_code in (401, 403):
            return AgentAuthError("Gemini authentication failed")
        if status_code == 400:
            return AgentInvalidArgumentError("Gemini rejected the request")
        if status_code == 404:
            return AgentInvalidArgumentError("Gemini model not found")
        if status_code == 429:
            return AgentRateLimitError("Gemini rate limit exceeded")
        if status_code >= 500:
            return AgentServerError(f"Gemini server error {status_code}")
        return AgentProviderError(f"Gemini request failed with status {status_code}")

    def _post_generate(self, body: dict[str, Any]) -> httpx.Response:
        url = f"{self.api_base}/models/{self.model}:generateContent"
        last_exc: Exception | None = None
        attempts = 1 + max(0, self.retries)
        with httpx.Client(timeout=self.timeout, transport=self._transport) as client:
            for attempt in range(attempts):
                try:
                    response = client.post(url, headers=self._headers(), json=body)
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    last_exc = AgentNetworkError("Gemini network request failed")
                    if attempt + 1 < attempts:
                        time.sleep(self.backoff_seconds * (2**attempt))
                        continue
                    raise last_exc from exc
                if response.status_code in (429, 500, 502, 503, 504) and attempt + 1 < attempts:
                    time.sleep(self.backoff_seconds * (2**attempt))
                    continue
                return response
        if last_exc:
            raise last_exc
        raise AgentNetworkError("Gemini request failed")

    def generate(
        self,
        contents: list[dict[str, Any]],
        *,
        tools: list[dict[str, Any]] | None = None,
        system_instruction: str | None = None,
        generation_config: dict[str, Any] | None = None,
    ) -> ProviderResponse:
        if not self.api_key:
            raise AgentUnavailableError("GEMINI_API_KEY is not configured")
        body: dict[str, Any] = {
            "contents": contents,
            "generationConfig": generation_config or {"temperature": 0.3, "maxOutputTokens": 2048},
        }
        if tools:
            body["tools"] = tools
        if system_instruction:
            body["systemInstruction"] = {"parts": [{"text": system_instruction}]}

        response = self._post_generate(body)
        if response.status_code >= 400:
            raise self._map_error(response.status_code)
        try:
            data = response.json()
            candidate = data["candidates"][0]
            content = candidate.get("content") or {}
            parts = content.get("parts") or []
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise AgentEmptyResponseError("Gemini returned an unexpected response") from exc

        text_parts = [
            part.get("text", "")
            for part in parts
            if isinstance(part, dict) and part.get("text") and not part.get("thought")
        ]
        text = "".join(text_parts).strip()
        function_calls = [
            {"name": part["functionCall"]["name"], "args": part["functionCall"].get("args") or {}, "raw": part}
            for part in parts
            if isinstance(part, dict) and isinstance(part.get("functionCall"), dict)
        ]
        finish_reason = candidate.get("finishReason")
        usage = data.get("usageMetadata") or {}
        if finish_reason == "MAX_TOKENS" and not text and not function_calls:
            raise AgentTruncatedError("Gemini response was truncated before usable output")
        if not text and not function_calls:
            raise AgentEmptyResponseError("Gemini returned an empty response")
        return ProviderResponse(
            text=text,
            function_calls=function_calls,
            raw_parts=parts,
            finish_reason=finish_reason,
            usage=usage,
        )

    def health(self) -> dict[str, Any]:
        """Return provider status without exposing secrets or raw responses."""
        if not self.api_key:
            return {"status": "unavailable", "configured": False, "model": self.model, "detail": "missing_api_key"}
        url = f"{self.api_base}/models/{self.model}"
        try:
            with httpx.Client(timeout=min(self.timeout, 10.0), transport=self._transport) as client:
                response = client.get(url, headers=self._headers())
        except (httpx.TimeoutException, httpx.TransportError):
            return {"status": "unavailable", "configured": True, "model": self.model, "detail": "network_error"}
        if response.status_code == 200:
            return {"status": "ok", "configured": True, "model": self.model, "detail": None}
        if response.status_code in (401, 403):
            return {"status": "unavailable", "configured": True, "model": self.model, "detail": "auth_error"}
        if response.status_code == 404:
            return {"status": "unavailable", "configured": True, "model": self.model, "detail": "model_not_found"}
        if response.status_code == 429:
            return {"status": "degraded", "configured": True, "model": self.model, "detail": "rate_limited"}
        return {"status": "unavailable", "configured": True, "model": self.model, "detail": f"http_{response.status_code}"}


class AgentProviderErrorSafe(RuntimeError):
    """Fallback for unmapped provider statuses."""
