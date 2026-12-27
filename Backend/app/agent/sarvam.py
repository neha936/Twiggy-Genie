"""Sarvam AI provider — OpenAI-compatible chat completions with tool calling.

Translates the orchestrator's Gemini-style conversation parts and function
declarations into OpenAI chat format, and maps tool calls back into the same
ProviderResponse shape used by GeminiProvider.
"""

from __future__ import annotations

import json
import time
from collections import deque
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
from app.agent.provider import ProviderResponse
from app.core.config import get_settings


def _iter_text(parts: list[dict[str, Any]]) -> str:
    return "".join(
        part.get("text", "")
        for part in parts
        if isinstance(part, dict) and part.get("text")
    ).strip()


def _to_openai_tools(tools: list[dict[str, Any]] | None) -> list[dict[str, Any]] | None:
    """Convert Gemini-style [{"functionDeclarations": [...]}] to OpenAI tools."""
    converted: list[dict[str, Any]] = []
    for group in tools or []:
        for decl in group.get("functionDeclarations") or []:
            converted.append(
                {
                    "type": "function",
                    "function": {
                        "name": decl.get("name", ""),
                        "description": decl.get("description", ""),
                        "parameters": decl.get("parameters") or {"type": "object", "properties": {}},
                    },
                }
            )
    return converted or None


def _to_openai_messages(
    contents: list[dict[str, Any]],
    system_instruction: str | None,
) -> list[dict[str, Any]]:
    """Convert Gemini-style contents into OpenAI chat messages.

    Model parts with functionCall become assistant tool_calls; user parts with
    functionResponse become role=tool messages keyed by deterministic call ids.
    """
    messages: list[dict[str, Any]] = []
    if system_instruction:
        messages.append({"role": "system", "content": system_instruction})

    pending_ids: dict[str, deque[str]] = {}
    seq = 0

    for item in contents:
        role = item.get("role")
        parts = item.get("parts") or []
        if not isinstance(parts, list):
            continue

        if role == "model":
            text = _iter_text(parts)
            calls = [
                part["functionCall"]
                for part in parts
                if isinstance(part, dict) and isinstance(part.get("functionCall"), dict)
            ]
            if not text and not calls:
                continue
            message: dict[str, Any] = {"role": "assistant", "content": text or None}
            if calls:
                tool_calls = []
                for call in calls:
                    call_id = f"call_{seq}"
                    seq += 1
                    name = str(call.get("name") or "")
                    pending_ids.setdefault(name, deque()).append(call_id)
                    tool_calls.append(
                        {
                            "id": call_id,
                            "type": "function",
                            "function": {
                                "name": name,
                                "arguments": json.dumps(call.get("args") or {}, ensure_ascii=False),
                            },
                        }
                    )
                message["tool_calls"] = tool_calls
            messages.append(message)
            continue

        if role == "user":
            text = _iter_text(parts)
            responses = [
                part["functionResponse"]
                for part in parts
                if isinstance(part, dict) and isinstance(part.get("functionResponse"), dict)
            ]
            if text:
                messages.append({"role": "user", "content": text})
            for fr in responses:
                name = str(fr.get("name") or "")
                queue = pending_ids.get(name)
                call_id = queue.popleft() if queue else f"call_{seq}"
                response = fr.get("response") or {}
                payload = response.get("result", response) if isinstance(response, dict) else response
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call_id,
                        "content": json.dumps(payload, ensure_ascii=False, default=str),
                    }
                )
            continue

        text = _iter_text(parts)
        if text:
            messages.append({"role": role if role in {"system", "assistant"} else "user", "content": text})

    return messages


class SarvamProvider:
    """Sarvam chat-completions provider with OpenAI-style tool calling."""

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
        self.api_key = api_key if api_key is not None else settings.sarvam_api_key
        self.model = model or settings.sarvam_model
        self.api_base = (api_base or settings.sarvam_api_base).rstrip("/")
        self.timeout = timeout if timeout is not None else settings.sarvam_timeout_seconds
        self.retries = retries if retries is not None else settings.agent_provider_retries
        self.backoff_seconds = backoff_seconds if backoff_seconds is not None else settings.agent_provider_backoff_seconds
        self._transport = transport

    def _headers(self) -> dict[str, str]:
        return {
            "api-subscription-key": self.api_key or "",
            "Authorization": f"Bearer {self.api_key or ''}",
            "Content-Type": "application/json",
        }

    def _map_error(self, status_code: int) -> Exception:
        if status_code in (401, 403):
            return AgentAuthError("Sarvam authentication failed")
        if status_code == 400:
            return AgentInvalidArgumentError("Sarvam rejected the request")
        if status_code == 404:
            return AgentInvalidArgumentError("Sarvam model not found")
        if status_code == 429:
            return AgentRateLimitError("Sarvam rate limit exceeded")
        if status_code >= 500:
            return AgentServerError(f"Sarvam server error {status_code}")
        return AgentProviderError(f"Sarvam request failed with status {status_code}")

    def _post(self, body: dict[str, Any]) -> httpx.Response:
        url = f"{self.api_base}/chat/completions"
        last_exc: Exception | None = None
        attempts = 1 + max(0, self.retries)
        with httpx.Client(timeout=self.timeout, transport=self._transport) as client:
            for attempt in range(attempts):
                try:
                    response = client.post(url, headers=self._headers(), json=body)
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    last_exc = AgentNetworkError("Sarvam network request failed")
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
        raise AgentNetworkError("Sarvam request failed")

    def generate(
        self,
        contents: list[dict[str, Any]],
        *,
        tools: list[dict[str, Any]] | None = None,
        system_instruction: str | None = None,
        generation_config: dict[str, Any] | None = None,
    ) -> ProviderResponse:
        if not self.api_key:
            raise AgentUnavailableError("SARVAM_API_KEY is not configured")

        body: dict[str, Any] = {
            "model": self.model,
            "messages": _to_openai_messages(contents, system_instruction),
            "temperature": (generation_config or {}).get("temperature", 0.3),
            "max_tokens": (generation_config or {}).get("maxOutputTokens", 2048),
        }
        openai_tools = _to_openai_tools(tools)
        if openai_tools:
            body["tools"] = openai_tools
            body["tool_choice"] = "auto"

        response = self._post(body)
        if response.status_code >= 400:
            raise self._map_error(response.status_code)
        try:
            data = response.json()
            choice = data["choices"][0]
            message = choice.get("message") or {}
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise AgentEmptyResponseError("Sarvam returned an unexpected response") from exc

        text = (message.get("content") or "").strip()
        function_calls: list[dict[str, Any]] = []
        raw_parts: list[dict[str, Any]] = []
        if text:
            raw_parts.append({"text": text})
        for tc in message.get("tool_calls") or []:
            fn = tc.get("function") or {}
            name = str(fn.get("name") or "")
            try:
                args = json.loads(fn.get("arguments") or "{}")
            except (TypeError, ValueError):
                args = {}
            if not isinstance(args, dict):
                args = {}
            function_calls.append({"name": name, "args": args, "raw": {"functionCall": {"name": name, "args": args}}})
            raw_parts.append({"functionCall": {"name": name, "args": args}})

        finish_reason = choice.get("finish_reason")
        if finish_reason == "length" and not text and not function_calls:
            raise AgentTruncatedError("Sarvam response was truncated before usable output")
        if not text and not function_calls:
            raise AgentEmptyResponseError("Sarvam returned an empty response")
        return ProviderResponse(
            text=text,
            function_calls=function_calls,
            raw_parts=raw_parts,
            finish_reason=finish_reason,
            usage=data.get("usage") or {},
        )

    def health(self) -> dict[str, Any]:
        """Return provider status without exposing secrets."""
        if not self.api_key:
            return {"status": "unavailable", "configured": False, "model": self.model, "detail": "missing_api_key"}
        url = f"{self.api_base}/models"
        try:
            with httpx.Client(timeout=min(self.timeout, 10.0), transport=self._transport) as client:
                response = client.get(url, headers=self._headers())
        except (httpx.TimeoutException, httpx.TransportError):
            return {"status": "unavailable", "configured": True, "model": self.model, "detail": "network_error"}
        if response.status_code == 200:
            return {"status": "ok", "configured": True, "model": self.model, "detail": None}
        if response.status_code in (401, 403):
            return {"status": "unavailable", "configured": True, "model": self.model, "detail": "auth_error"}
        return {"status": "unavailable", "configured": True, "model": self.model, "detail": f"http_{response.status_code}"}
