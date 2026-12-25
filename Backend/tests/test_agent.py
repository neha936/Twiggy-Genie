import httpx
import pytest

from app.agent import GeminiClient, run_agent
from app.agent.gemini import AgentRateLimitError, AgentUnavailableError


def _ok_transport(request: httpx.Request) -> httpx.Response:
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "hello"}]}}]})


def _rate_limit_transport(request: httpx.Request) -> httpx.Response:
    return httpx.Response(429, json={"error": {"message": "quota"}})


def test_gemini_generate_text_success():
    client = GeminiClient(api_key="k", model="m", api_base="http://gemini.test", transport=httpx.MockTransport(_ok_transport))
    assert client.generate_text("hi") == "hello"


def test_gemini_missing_key_raises():
    client = GeminiClient(api_key="", model="m")
    with pytest.raises(AgentUnavailableError):
        client.generate_text("hi")


def test_gemini_rate_limit_raises():
    client = GeminiClient(api_key="k", model="m", api_base="http://gemini.test", transport=httpx.MockTransport(_rate_limit_transport))
    with pytest.raises(AgentRateLimitError):
        client.generate_text("hi")


def test_run_agent_missing_key_fallback():
    result = run_agent("hi", client=GeminiClient(api_key="", model="m"))
    assert result["ok"] is False
    assert result["provider"] == "gemini"
    assert "GEMINI_API_KEY" in result["error"]
    assert "GEMINI_API_KEY" in result["reply"]


def test_run_agent_success():
    client = GeminiClient(api_key="k", model="m", api_base="http://gemini.test", transport=httpx.MockTransport(_ok_transport))
    result = run_agent("hi", client=client)
    assert result["ok"] is True
    assert result["reply"] == "hello"
    assert result["model"] == "m"
