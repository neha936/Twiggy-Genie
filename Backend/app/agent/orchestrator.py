"""Agent execution loop with bounded tool calling and confirmation safety."""

from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from app.agent.conversation import Conversation, ConversationStore
from app.agent.exceptions import AgentConversationError, AgentProviderError, AgentToolError
from app.agent.prompts import AGENT_SYSTEM_INSTRUCTION, profile_context
from app.agent.provider import GeminiProvider
from app.agent.tool_registry import GEMINI_TOOLS, TOOL_NAMES, execute_tool, validate_arguments
from app.core.config import get_settings
from app.models.user import User
from app.schemas.agent import AgentChatOut, AgentConfirmationOut, AgentToolCallOut

_APPROVAL_RE = re.compile(r"\b(yes|yeah|yep|confirm|confirmed|approve|approved|place it|go ahead|ok|okay|done)\b", re.I)


def _profile_dict(user: User) -> dict[str, Any]:
    profile = getattr(user, "profile", None)
    if profile is None:
        return {}
    return {"diet": profile.diet, "allergens": profile.allergens or [], "city": profile.city, "budget": profile.budget}


def _explicit_approval(text: str, pending: dict[str, Any]) -> bool:
    if not _APPROVAL_RE.search(text):
        return False
    total = pending.get("grand_total")
    threshold = get_settings().agent_high_value_threshold
    if isinstance(total, int) and total >= threshold and str(total) not in text:
        return False
    return True


def _pending_from_preview(result: dict[str, Any]) -> dict[str, Any] | None:
    if not result.get("ready") or not result.get("confirmation_id"):
        return None
    items = result.get("items") or []
    expires = result.get("expires_at")
    return {
        "confirmation_id": result["confirmation_id"],
        "grand_total": result.get("grand_total"),
        "delivery_address": result.get("delivery_address"),
        "item_count": sum(int(i.get("quantity", 0)) for i in items),
        "expires_at": expires.isoformat() if isinstance(expires, datetime) else expires,
    }


def _confirmation_out(pending: dict[str, Any]) -> AgentConfirmationOut:
    return AgentConfirmationOut(
        confirmation_id=pending["confirmation_id"],
        grand_total=int(pending.get("grand_total") or 0),
        delivery_address=pending.get("delivery_address") or "",
        item_count=int(pending.get("item_count") or 0),
        expires_at=pending.get("expires_at"),
    )


def _function_response(name: str, payload: dict[str, Any]) -> dict[str, Any]:
    return {"functionResponse": {"name": name, "response": {"result": payload}}}


def _summarize(name: str, ok: bool, payload: dict[str, Any]) -> AgentToolCallOut:
    if ok:
        summary = str(payload.get("message") or payload.get("status") or "ok")[:160]
    else:
        summary = str(payload.get("error") or payload.get("detail") or "tool failed")[:160]
    return AgentToolCallOut(name=name, status="ok" if ok else "error", summary=summary)


def run_chat(
    *,
    user: User,
    session: Session,
    message: str,
    conversation_id: str | None = None,
    provider: GeminiProvider | None = None,
    store: ConversationStore | None = None,
) -> AgentChatOut:
    provider = provider or GeminiProvider()
    store = store or ConversationStore()
    conv = store.get_or_create(user.id, conversation_id)
    store.append_user(conv, message)

    # Deterministic approval gate: only real user text can approve a pending preview.
    if conv.pending_confirmation and _explicit_approval(message, conv.pending_confirmation):
        store.approve_pending(conv, conv.pending_confirmation["confirmation_id"])

    system_instruction = AGENT_SYSTEM_INSTRUCTION + "\n\n" + profile_context(_profile_dict(user))
    tool_calls: list[AgentToolCallOut] = []
    max_iterations = get_settings().agent_max_tool_iterations

    for _ in range(max_iterations):
        try:
            response = provider.generate(conv.contents, tools=GEMINI_TOOLS, system_instruction=system_instruction)
        except AgentProviderError as exc:
            return AgentChatOut(
                conversation_id=conv.id,
                message=f"FoodPilot AI is unavailable right now ({exc.__class__.__name__}). Please try again or use the menu/cart directly.",
                tool_calls=tool_calls,
            )

        if response.raw_parts:
            store.append_model_parts(conv, response.raw_parts)

        if not response.function_calls:
            final = response.text or "I can help you find food, build a cart, preview an order, or track an order."
            return AgentChatOut(
                conversation_id=conv.id,
                message=final,
                tool_calls=tool_calls,
                requires_confirmation=bool(conv.pending_confirmation and not conv.approved_confirmation_id),
                confirmation_id=(conv.pending_confirmation or {}).get("confirmation_id") if conv.pending_confirmation and not conv.approved_confirmation_id else None,
                confirmation=_confirmation_out(conv.pending_confirmation) if conv.pending_confirmation else None,
            )

        function_responses: list[dict[str, Any]] = []
        for call in response.function_calls:
            name = call.get("name")
            args = call.get("args") or {}
            if name not in TOOL_NAMES:
                function_responses.append(_function_response(str(name), {"success": False, "error": "unsupported tool"}))
                tool_calls.append(AgentToolCallOut(name=str(name), status="error", summary="unsupported tool"))
                continue
            errors = validate_arguments(name, args)
            if errors:
                payload = {"success": False, "error": "; ".join(errors)}
                function_responses.append(_function_response(name, payload))
                tool_calls.append(AgentToolCallOut(name=name, status="error", summary=payload["error"]))
                continue

            if name == "place_order":
                pending = conv.pending_confirmation or {}
                approved = conv.approved_confirmation_id
                requested = str(args.get("confirmation_id") or "")
                if not pending or not approved or requested != approved:
                    payload = {"success": False, "error": "Order placement requires explicit user approval of the pending preview"}
                    function_responses.append(_function_response(name, payload))
                    tool_calls.append(AgentToolCallOut(name=name, status="error", summary=payload["error"]))
                    continue
                args = {"confirmation_id": approved}

            try:
                result = execute_tool(name, user, session, args)
            except Exception as exc:  # noqa: BLE001 - converted to safe tool response
                payload = {"success": False, "error": str(exc)[:200] or "tool failed"}
                function_responses.append(_function_response(name, payload))
                tool_calls.append(AgentToolCallOut(name=name, status="error", summary=payload["error"]))
                continue

            if name == "preview_order":
                pending = _pending_from_preview(result)
                if pending:
                    store.set_pending_confirmation(conv, pending)
            if name == "place_order" and result.get("id"):
                store.clear_pending(conv)

            function_responses.append(_function_response(name, {"success": True, "result": result}))
            tool_calls.append(_summarize(name, True, {"message": "ok"}))

        store.append_function_responses(conv, function_responses)

    return AgentChatOut(
        conversation_id=conv.id,
        message="I reached the tool-call limit for this request. Please narrow it down or try again.",
        tool_calls=tool_calls,
        requires_confirmation=bool(conv.pending_confirmation and not conv.approved_confirmation_id),
        confirmation_id=(conv.pending_confirmation or {}).get("confirmation_id") if conv.pending_confirmation and not conv.approved_confirmation_id else None,
        confirmation=_confirmation_out(conv.pending_confirmation) if conv.pending_confirmation else None,
    )
