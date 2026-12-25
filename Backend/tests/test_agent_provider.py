import httpx
import pytest

from app.agent.provider import GeminiProvider
from app.agent.exceptions import (
    AgentAuthError,
    AgentEmptyResponseError,
    AgentInvalidArgumentError,
    AgentNetworkError,
    AgentRateLimitError,
    AgentServerError,
    AgentTruncatedError,
)


def _response(payload):
    return httpx.Response(200, json=payload)


def _client(handler, **kwargs):
    return GeminiProvider(api_key="k", model="m", api_base="http://gemini.test", retries=0, transport=httpx.MockTransport(handler), **kwargs)


def test_provider_function_call_response():
    def handler(request):
        return _response({"candidates": [{"finishReason": "STOP", "content": {"parts": [{"functionCall": {"name": "view_cart", "args": {}}}]}}], "usageMetadata": {"totalTokenCount": 3}})
    resp = _client(handler).generate([{"role": "user", "parts": [{"text": "cart?"}]}], tools=[{"functionDeclarations": []}])
    assert resp.function_calls[0]["name"] == "view_cart"
    assert resp.usage["totalTokenCount"] == 3


def test_provider_text_response():
    def handler(request):
        return _response({"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": "hello"}]}}]})
    assert _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}]).text == "hello"


def test_provider_invalid_key():
    def handler(request):
        return httpx.Response(403, json={"error": {"message": "bad key"}})
    with pytest.raises(AgentAuthError):
        _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}])


def test_provider_invalid_argument():
    def handler(request):
        return httpx.Response(400, json={"error": {"message": "bad request"}})
    with pytest.raises(AgentInvalidArgumentError):
        _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}])


def test_provider_rate_limit():
    def handler(request):
        return httpx.Response(429, json={"error": {"message": "quota"}})
    with pytest.raises(AgentRateLimitError):
        _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}])


def test_provider_server_error():
    def handler(request):
        return httpx.Response(503, json={"error": {"message": "down"}})
    with pytest.raises(AgentServerError):
        _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}])


def test_provider_network_error():
    def handler(request):
        raise httpx.ConnectError("boom")
    with pytest.raises(AgentNetworkError):
        _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}])


def test_provider_empty_response():
    def handler(request):
        return _response({"candidates": [{"finishReason": "STOP", "content": {"parts": []}}]})
    with pytest.raises(AgentEmptyResponseError):
        _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}])


def test_provider_max_tokens():
    def handler(request):
        return _response({"candidates": [{"finishReason": "MAX_TOKENS", "content": {"parts": []}}]})
    with pytest.raises(AgentTruncatedError):
        _client(handler).generate([{"role": "user", "parts": [{"text": "hi"}]}])


def test_provider_health_ok():
    def handler(request):
        return httpx.Response(200, json={"name": "models/m"})
    health = _client(handler).health()
    assert health["status"] == "ok"
    assert health["configured"] is True
