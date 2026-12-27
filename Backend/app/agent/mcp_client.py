"""Minimal Streamable-HTTP client for the remote FoodPilot MCP server.

The MCP server runs with ``stateless_http=True`` + ``json_response=True``,
so each ``tools/call`` is a single POST — no session or initialize handshake
required. Responses may arrive as ``application/json`` or ``text/event-stream``;
both are handled here.
"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx

logger = logging.getLogger(__name__)

_TIMEOUT = 30.0
_PROTOCOL_VERSION = "2025-06-18"


class McpError(Exception):
    """Transport/protocol failure talking to the remote MCP server."""


def _headers(authorization: str) -> dict[str, str]:
    return {
        "Accept": "application/json, text/event-stream",
        "Content-Type": "application/json",
        "Authorization": authorization,
        "MCP-Protocol-Version": _PROTOCOL_VERSION,
    }


def _parse_body(resp: httpx.Response) -> dict[str, Any]:
    content_type = resp.headers.get("content-type", "")
    if "text/event-stream" in content_type:
        for line in resp.text.splitlines():
            line = line.strip()
            if line.startswith("data:"):
                return json.loads(line[5:].strip())
        raise McpError("MCP server returned an empty event stream")
    try:
        return resp.json()
    except ValueError as exc:
        raise McpError("MCP server returned a non-JSON response") from exc


def call_tool(name: str, arguments: dict[str, Any], *, authorization: str, endpoint: str) -> dict[str, Any]:
    """Invoke ``name`` on the remote MCP server, forwarding the caller's Bearer token."""
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {"name": name, "arguments": arguments},
    }
    try:
        with httpx.Client(timeout=_TIMEOUT) as client:
            resp = client.post(endpoint, json=payload, headers=_headers(authorization))
    except httpx.HTTPError as exc:
        raise McpError(f"MCP request failed: {exc.__class__.__name__}") from exc

    if resp.status_code >= 400:
        raise McpError(f"MCP server returned HTTP {resp.status_code}")

    message = _parse_body(resp)
    if message.get("error"):
        raise McpError(str(message["error"].get("message") or "MCP JSON-RPC error"))

    result = message.get("result") or {}
    if result.get("isError"):
        text = ""
        for block in result.get("content") or []:
            if isinstance(block, dict) and block.get("type") == "text":
                text = str(block.get("text") or "")
                break
        return {"success": False, "error": text[:300] or "MCP tool error"}

    structured = result.get("structuredContent")
    if isinstance(structured, dict):
        return structured

    for block in result.get("content") or []:
        if isinstance(block, dict) and block.get("type") == "text":
            try:
                parsed = json.loads(str(block.get("text") or ""))
            except ValueError:
                continue
            if isinstance(parsed, dict):
                return parsed
    return {"result": result}
