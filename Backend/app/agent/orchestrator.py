"""Agent execution loop with bounded tool calling and confirmation safety."""

from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from app.agent.conversation import Conversation, ConversationStore
from app.agent.exceptions import AgentConversationError, AgentProviderError
from app.agent.language import (
    detect_language,
    has_explicit_approval,
    has_order_intent,
    language_directive,
    normalize_language,
)
from app.agent import mcp_client
from app.agent.mcp_client import McpError
from app.agent.prompts import AGENT_SYSTEM_INSTRUCTION, profile_context
from app.agent.provider import GeminiProvider, ProviderResponse
from app.agent.sarvam import SarvamProvider
from app.agent.tool_registry import GEMINI_TOOLS, TOOL_NAMES, execute_tool, validate_arguments
from app.core.config import get_settings
from app.models.user import User
from app.schemas.agent import AgentChatOut, AgentConfirmationOut, AgentToolCallOut
from app.services import cart_service

logger = logging.getLogger(__name__)

_CART_TOOLS = {"add_to_cart", "update_cart", "remove_from_cart", "view_cart"}
_DISH_SEARCH_TOOLS = {"search_menu", "get_menu"}


def _run_tool(name: str, user: User, session: Session, args: dict[str, Any], access_token: str | None) -> dict[str, Any]:
    """Execute a tool via the remote MCP server when configured, else in-process."""
    endpoint = get_settings().mcp_server_url
    if endpoint and access_token:
        try:
            return mcp_client.call_tool(name, args, authorization=access_token, endpoint=endpoint)
        except McpError as exc:
            logger.warning("Remote MCP tool %s unavailable (%s); using local execution", name, exc)
    return execute_tool(name, user, session, args)


def _profile_dict(user: User) -> dict[str, Any]:
    profile = getattr(user, "profile", None)
    if profile is None:
        return {}
    return {"diet": profile.diet, "allergens": profile.allergens or [], "city": profile.city, "budget": profile.budget}


def _explicit_approval(text: str, pending: dict[str, Any]) -> bool:
    if not has_explicit_approval(text):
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
    eta = result.get("eta") or {}
    return {
        "confirmation_id": result["confirmation_id"],
        "grand_total": result.get("grand_total"),
        "delivery_address": result.get("delivery_address"),
        "item_count": sum(int(i.get("quantity", 0)) for i in items),
        "expires_at": expires.isoformat() if isinstance(expires, datetime) else expires,
        "eta_minutes": eta.get("overall_total_minutes") or eta.get("total_minutes"),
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


_DEFAULT_STORE: ConversationStore | None = None


def _default_store() -> ConversationStore:
    global _DEFAULT_STORE
    if _DEFAULT_STORE is None:
        _DEFAULT_STORE = ConversationStore()
    return _DEFAULT_STORE


def _default_providers() -> list[Any]:
    """Sarvam first (strong Indic language support), Gemini as fallback."""
    providers: list[Any] = []
    settings = get_settings()
    if settings.sarvam_api_key:
        providers.append(SarvamProvider())
    providers.append(GeminiProvider())
    return providers


def _generate_with_fallback(
    providers: list[Any],
    contents: list[dict[str, Any]],
    *,
    tools: list[dict[str, Any]],
    system_instruction: str,
) -> ProviderResponse:
    last_exc: Exception | None = None
    for candidate in providers:
        try:
            return candidate.generate(contents, tools=tools, system_instruction=system_instruction)
        except AgentProviderError as exc:
            last_exc = exc
            continue
    if last_exc is not None:
        raise last_exc
    raise AgentProviderError("No agent provider available")


def _cart_context(session: Session, user: User) -> dict[str, Any]:
    """Compact live cart snapshot injected into the system prompt."""
    try:
        cart = cart_service.get_cart(session, user).model_dump(mode="json")
    except Exception:  # noqa: BLE001 - cart context is best-effort
        return {}
    return {
        "item_count": cart.get("item_count"),
        "grand_total": cart.get("grand_total"),
        "budget": cart.get("budget"),
        "budget_exceeded": cart.get("budget_exceeded"),
        "items": [
            {
                "dish_id": i.get("dish_id"),
                "dish_name": i.get("dish_name"),
                "restaurant_name": i.get("restaurant_name"),
                "quantity": i.get("quantity"),
                "unit_price": i.get("unit_price"),
            }
            for i in (cart.get("items") or [])[:10]
        ],
    }


def _suggested_from(result: dict[str, Any]) -> list[dict[str, Any]]:
    """Trim dish-search results into compact suggestion payloads."""
    out: list[dict[str, Any]] = []
    for item in (result.get("items") or [])[:6]:
        if not isinstance(item, dict):
            continue
        out.append(
            {
                "id": item.get("id") or item.get("dish_id"),
                "name": item.get("name") or item.get("dish_name"),
                "restaurant_name": item.get("restaurant_name"),
                "price": item.get("price") or item.get("unit_price"),
                "veg_type": item.get("veg_type"),
                "rating": item.get("rating"),
                "can_order": item.get("can_order", item.get("allowed_for_you")),
            }
        )
    return out


def _chat_out(
    conv: Conversation,
    text: str,
    tool_calls: list[AgentToolCallOut],
    *,
    language: str,
    action_taken: list[str],
    cart: dict[str, Any] | None,
    order: dict[str, Any] | None,
    suggested_dishes: list[dict[str, Any]] | None = None,
) -> AgentChatOut:
    pending = conv.pending_confirmation
    approved = conv.approved_confirmation_id
    requires = bool(pending and not approved)
    return AgentChatOut(
        conversation_id=conv.id,
        message=text,
        reply=text,
        language=language,
        action_taken=action_taken,
        cart=cart,
        order=order,
        suggested_dishes=suggested_dishes or [],
        tool_calls=tool_calls,
        requires_confirmation=requires,
        confirmation_id=(pending or {}).get("confirmation_id") if requires else None,
        confirmation=_confirmation_out(pending) if pending else None,
    )


def run_chat(
    *,
    user: User,
    session: Session,
    message: str,
    conversation_id: str | None = None,
    preferred_language: str | None = None,
    access_token: str | None = None,
    provider: Any | None = None,
    store: ConversationStore | None = None,
) -> AgentChatOut:
    providers = [provider] if provider is not None else _default_providers()
    store = store or _default_store()
    conv = store.get_or_create(user.id, conversation_id)
    store.append_user(conv, message)

    language = normalize_language(preferred_language) or detect_language(message)
    auto_order = has_order_intent(message)

    # Deterministic approval gate: only real user text can approve a pending preview.
    if conv.pending_confirmation and _explicit_approval(message, conv.pending_confirmation):
        store.approve_pending(conv, conv.pending_confirmation["confirmation_id"])

    system_instruction = (
        AGENT_SYSTEM_INSTRUCTION
        + "\n\n"
        + profile_context(_profile_dict(user))
        + "\n\n"
        + language_directive(language)
        + "\n\nCurrent cart (JSON): "
        + json.dumps(_cart_context(session, user), ensure_ascii=False, default=str)
    )
    tool_calls: list[AgentToolCallOut] = []
    action_taken: list[str] = []
    cart_payload: dict[str, Any] | None = None
    order_payload: dict[str, Any] | None = None
    suggested_dishes: list[dict[str, Any]] = []
    max_iterations = get_settings().agent_max_tool_iterations

    for _ in range(max_iterations):
        try:
            response = _generate_with_fallback(
                providers,
                conv.contents,
                tools=GEMINI_TOOLS,
                system_instruction=system_instruction,
            )
        except AgentProviderError as exc:
            return _chat_out(
                conv,
                f"FoodPilot AI is unavailable right now ({exc.__class__.__name__}). Please try again or use the menu/cart directly.",
                tool_calls,
                language=language,
                action_taken=action_taken,
                cart=cart_payload,
                order=order_payload,
                suggested_dishes=suggested_dishes,
            )

        if response.raw_parts:
            store.append_model_parts(conv, response.raw_parts)

        if not response.function_calls:
            final = response.text or "I can help you find food, build a cart, preview an order, or track an order."
            return _chat_out(
                conv,
                final,
                tool_calls,
                language=language,
                action_taken=action_taken,
                cart=cart_payload,
                order=order_payload,
                suggested_dishes=suggested_dishes,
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
                result = _run_tool(name, user, session, args, access_token)
            except Exception as exc:  # noqa: BLE001 - converted to safe tool response
                payload = {"success": False, "error": str(exc)[:200] or "tool failed"}
                function_responses.append(_function_response(name, payload))
                tool_calls.append(AgentToolCallOut(name=name, status="error", summary=payload["error"]))
                continue

            if name == "preview_order":
                pending = _pending_from_preview(result)
                if pending:
                    store.set_pending_confirmation(conv, pending)
                    # Explicit same-turn order intent auto-approves below the
                    # high-value threshold so the agent can finish checkout.
                    if auto_order and int(pending.get("grand_total") or 0) < get_settings().agent_high_value_threshold:
                        store.approve_pending(conv, pending["confirmation_id"])
            if name in _CART_TOOLS and isinstance(result, dict):
                cart_payload = result
            if name in _DISH_SEARCH_TOOLS and isinstance(result, dict) and result.get("items"):
                suggested_dishes = _suggested_from(result) or suggested_dishes
            if name == "place_order" and isinstance(result, dict) and result.get("id"):
                eta_minutes = (conv.pending_confirmation or {}).get("eta_minutes")
                store.clear_pending(conv)
                order_payload = dict(result)
                if eta_minutes:
                    order_payload["eta_minutes"] = eta_minutes
                try:
                    cart_payload = cart_service.get_cart(session, user).model_dump(mode="json")
                except Exception:  # noqa: BLE001 - cart refresh is best-effort
                    cart_payload = None

            function_responses.append(_function_response(name, {"success": True, "result": result}))
            tool_calls.append(_summarize(name, True, {"message": "ok"}))
            if name not in action_taken:
                action_taken.append(name)

        store.append_function_responses(conv, function_responses)

    return _chat_out(
        conv,
        "I reached the tool-call limit for this request. Please narrow it down or try again.",
        tool_calls,
        language=language,
        action_taken=action_taken,
        cart=cart_payload,
        order=order_payload,
        suggested_dishes=suggested_dishes,
    )
