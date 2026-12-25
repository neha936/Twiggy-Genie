import uuid
from types import SimpleNamespace

import pytest

from app.agent import orchestrator
from app.agent.conversation import ConversationStore
from app.agent.provider import ProviderResponse
from app.schemas.agent import AgentChatOut


class FakeProvider:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = 0

    def generate(self, contents, *, tools=None, system_instruction=None, generation_config=None):
        self.calls += 1
        return self.responses.pop(0)


def _user():
    return SimpleNamespace(id=uuid.uuid4(), profile=SimpleNamespace(diet="veg", allergens=["peanut"], city="Delhi", budget=500))


def _patch_tools(monkeypatch, mapping):
    def fake_execute(name, user, session, args):
        return mapping[name](args)
    monkeypatch.setattr(orchestrator, "execute_tool", fake_execute)


def test_simple_final_answer(monkeypatch):
    provider = FakeProvider([ProviderResponse(text="Here are options.", raw_parts=[{"text": "Here are options."}])])
    out = orchestrator.run_chat(user=_user(), session=None, message="find veg food", provider=provider, store=ConversationStore())
    assert isinstance(out, AgentChatOut)
    assert out.message == "Here are options."
    assert out.conversation_id


def test_tool_call_then_final(monkeypatch):
    _patch_tools(monkeypatch, {"search_restaurants": lambda args: {"items": [{"id": "R001"}], "total": 1}})
    provider = FakeProvider([
        ProviderResponse(text="", function_calls=[{"name": "search_restaurants", "args": {"city": "Delhi"}, "raw": {"functionCall": {"name": "search_restaurants", "args": {"city": "Delhi"}}}}], raw_parts=[{"functionCall": {"name": "search_restaurants", "args": {"city": "Delhi"}}}]),
        ProviderResponse(text="Found R001.", raw_parts=[{"text": "Found R001."}]),
    ])
    out = orchestrator.run_chat(user=_user(), session=None, message="search Delhi", provider=provider, store=ConversationStore())
    assert out.message == "Found R001."
    assert out.tool_calls[0].name == "search_restaurants"
    assert out.tool_calls[0].status == "ok"


def test_invalid_tool_args_blocked(monkeypatch):
    called = []
    monkeypatch.setattr(orchestrator, "execute_tool", lambda *a, **k: called.append(1) or {})
    provider = FakeProvider([
        ProviderResponse(text="", function_calls=[{"name": "get_menu", "args": {}, "raw": {"functionCall": {"name": "get_menu", "args": {}}}}], raw_parts=[{"functionCall": {"name": "get_menu", "args": {}}}]),
        ProviderResponse(text="Need restaurant id.", raw_parts=[{"text": "Need restaurant id."}]),
    ])
    out = orchestrator.run_chat(user=_user(), session=None, message="menu", provider=provider, store=ConversationStore())
    assert called == []
    assert out.tool_calls[0].status == "error"


def test_place_order_requires_explicit_approval(monkeypatch):
    monkeypatch.setattr(orchestrator, "execute_tool", lambda *a, **k: {"id": "order"})
    store = ConversationStore()
    user = _user()
    provider = FakeProvider([
        ProviderResponse(text="", function_calls=[{"name": "place_order", "args": {"confirmation_id": "c1"}, "raw": {"functionCall": {"name": "place_order", "args": {"confirmation_id": "c1"}}}}], raw_parts=[{"functionCall": {"name": "place_order", "args": {"confirmation_id": "c1"}}}]),
        ProviderResponse(text="Please approve first.", raw_parts=[{"text": "Please approve first."}]),
    ])
    out = orchestrator.run_chat(user=user, session=None, message="place order", conversation_id=None, provider=provider, store=store)
    assert out.tool_calls[0].status == "error"
    assert "approval" in out.tool_calls[0].summary.lower()


def test_preview_then_approve_then_place(monkeypatch):
    preview = {"ready": True, "confirmation_id": "conf1", "grand_total": 100, "delivery_address": "1 St", "items": [{"quantity": 1}], "expires_at": None}
    order = {"id": "order1"}
    calls = []
    def fake_execute(name, user, session, args):
        calls.append(name)
        return preview if name == "preview_order" else order
    monkeypatch.setattr(orchestrator, "execute_tool", fake_execute)
    user = _user()
    store = ConversationStore()
    p1 = FakeProvider([
        ProviderResponse(text="", function_calls=[{"name": "preview_order", "args": {}, "raw": {"functionCall": {"name": "preview_order", "args": {}}}}], raw_parts=[{"functionCall": {"name": "preview_order", "args": {}}}]),
        ProviderResponse(text="Preview total 100. Approve?", raw_parts=[{"text": "Preview total 100. Approve?"}]),
    ])
    first = orchestrator.run_chat(user=user, session=None, message="preview", conversation_id=None, provider=p1, store=store)
    assert first.requires_confirmation is True
    assert first.confirmation_id == "conf1"

    p2 = FakeProvider([
        ProviderResponse(text="", function_calls=[{"name": "place_order", "args": {"confirmation_id": "conf1"}, "raw": {"functionCall": {"name": "place_order", "args": {"confirmation_id": "conf1"}}}}], raw_parts=[{"functionCall": {"name": "place_order", "args": {"confirmation_id": "conf1"}}}]),
        ProviderResponse(text="Order placed.", raw_parts=[{"text": "Order placed."}]),
    ])
    second = orchestrator.run_chat(user=user, session=None, message="yes confirm", conversation_id=first.conversation_id, provider=p2, store=store)
    assert calls == ["preview_order", "place_order"]
    assert second.requires_confirmation is False


def test_high_value_requires_total(monkeypatch):
    monkeypatch.setattr(orchestrator, "execute_tool", lambda *a, **k: {"id": "order"})
    store = ConversationStore()
    user = _user()
    conv = store.get_or_create(user.id, None)
    store.set_pending_confirmation(conv, {"confirmation_id": "conf2", "grand_total": 2500, "delivery_address": "1 St", "item_count": 1, "expires_at": None})
    provider = FakeProvider([
        ProviderResponse(text="", function_calls=[{"name": "place_order", "args": {"confirmation_id": "conf2"}, "raw": {"functionCall": {"name": "place_order", "args": {"confirmation_id": "conf2"}}}}], raw_parts=[{"functionCall": {"name": "place_order", "args": {"confirmation_id": "conf2"}}}]),
        ProviderResponse(text="Need exact total.", raw_parts=[{"text": "Need exact total."}]),
    ])
    out = orchestrator.run_chat(user=user, session=None, message="yes", conversation_id=conv.id, provider=provider, store=store)
    assert out.tool_calls[0].status == "error"
