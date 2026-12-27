"""Pydantic schemas for the agent chat API."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class AgentChatIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    message: str = Field(min_length=1, max_length=2000)
    conversation_id: str | None = Field(default=None, max_length=64)
    language: str | None = Field(default=None, max_length=16)


class AgentToolCallOut(BaseModel):
    name: str
    status: str
    summary: str = ""


class AgentConfirmationOut(BaseModel):
    confirmation_id: str
    grand_total: int
    delivery_address: str
    item_count: int
    expires_at: str | None = None


class AgentChatOut(BaseModel):
    conversation_id: str
    message: str
    reply: str = ""
    language: str = "english"
    action_taken: list[str] = []
    cart: dict[str, Any] | None = None
    order: dict[str, Any] | None = None
    suggested_dishes: list[dict[str, Any]] = []
    tool_calls: list[AgentToolCallOut] = []
    requires_confirmation: bool = False
    confirmation_id: str | None = None
    confirmation: AgentConfirmationOut | None = None


class AgentHealthOut(BaseModel):
    status: str
    provider: str = "gemini"
    model: str
    configured: bool
    detail: str | None = None
