"""In-memory scoped conversation store."""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass, field
from typing import Any

from app.agent.exceptions import AgentConversationError
from app.core.config import get_settings


@dataclass
class Conversation:
    id: str
    user_id: uuid.UUID
    contents: list[dict[str, Any]] = field(default_factory=list)
    pending_confirmation: dict[str, Any] | None = None
    approved_confirmation_id: str | None = None
    updated_at: float = field(default_factory=time.time)


class ConversationStore:
    """Per-process conversation store scoped by authenticated user."""

    def __init__(self) -> None:
        self._items: dict[str, Conversation] = {}

    def _purge(self) -> None:
        ttl = get_settings().agent_conversation_ttl_seconds
        now = time.time()
        for cid in [c for c, conv in self._items.items() if now - conv.updated_at > ttl]:
            self._items.pop(cid, None)

    def get_or_create(self, user_id: uuid.UUID, conversation_id: str | None) -> Conversation:
        self._purge()
        if conversation_id:
            conv = self._items.get(conversation_id)
            if conv is None:
                raise AgentConversationError("Conversation not found")
            if conv.user_id != user_id:
                raise AgentConversationError("Conversation belongs to another user")
            conv.updated_at = time.time()
            return conv
        conv = Conversation(id=uuid.uuid4().hex, user_id=user_id)
        self._items[conv.id] = conv
        return conv

    def append_user(self, conv: Conversation, text: str) -> None:
        conv.contents.append({"role": "user", "parts": [{"text": text}]})
        self._trim(conv)

    def append_model_parts(self, conv: Conversation, parts: list[dict[str, Any]]) -> None:
        if parts:
            conv.contents.append({"role": "model", "parts": parts})
            self._trim(conv)

    def append_function_responses(self, conv: Conversation, responses: list[dict[str, Any]]) -> None:
        if responses:
            conv.contents.append({"role": "user", "parts": responses})
            self._trim(conv)

    def set_pending_confirmation(self, conv: Conversation, pending: dict[str, Any]) -> None:
        conv.pending_confirmation = pending
        conv.approved_confirmation_id = None
        conv.updated_at = time.time()

    def approve_pending(self, conv: Conversation, confirmation_id: str) -> None:
        conv.approved_confirmation_id = confirmation_id
        conv.updated_at = time.time()

    def clear_pending(self, conv: Conversation) -> None:
        conv.pending_confirmation = None
        conv.approved_confirmation_id = None
        conv.updated_at = time.time()

    def _trim(self, conv: Conversation) -> None:
        max_messages = get_settings().agent_max_history_messages
        # Keep contents as pairs where possible; simple tail trim is acceptable.
        if len(conv.contents) > max_messages * 2:
            conv.contents = conv.contents[-(max_messages * 2) :]
