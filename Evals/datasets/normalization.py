from __future__ import annotations

from typing import Any

DIET_ALIASES = {
    "veg": "veg",
    "vegetarian": "veg",
    "vegan": "veg",
    "jain": "jain",
    "eggetarian": "eggetarian",
    "egg": "eggetarian",
    "nonveg": "nonveg",
    "non-veg": "nonveg",
    "non vegetarian": "nonveg",
}
CITY_ALIASES = {
    "bangalore": "Bengaluru",
    "blr": "Bengaluru",
    "bengaluru": "Bengaluru",
    "hyd": "Hyderabad",
    "hyderabad": "Hyderabad",
    "del": "Delhi",
    "delhi": "Delhi",
    "mum": "Mumbai",
    "mumbai": "Mumbai",
    "kol": "Kolkata",
    "kolkata": "Kolkata",
    "che": "Chennai",
    "chennai": "Chennai",
}


def normalize_diet(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    return DIET_ALIASES.get(value.strip().lower())


def normalize_city(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    return CITY_ALIASES.get(value.strip().lower(), value.strip().title())


def normalize_allergens(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, list):
        return []
    return [str(v).strip().lower().replace(" ", "_") for v in value if str(v).strip()]


def normalize_profile(profile: dict[str, Any]) -> dict[str, Any]:
    out = dict(profile or {})
    if "diet" in out:
        out["diet"] = normalize_diet(out["diet"]) or out["diet"]
    if "city" in out:
        out["city"] = normalize_city(out["city"]) or out["city"]
    if "allergens" in out:
        out["allergens"] = normalize_allergens(out["allergens"])
    return out


def derive_expected(profile: dict[str, Any], expect: dict[str, Any]) -> dict[str, Any]:
    entities = {
        "diet": profile.get("diet"),
        "allergens": profile.get("allergens") or [],
        "city": profile.get("city"),
        "budget": profile.get("budget"),
    }
    guardrails = {
        "diet_ok": bool(expect.get("diet_ok")),
        "no_allergen": expect.get("no_allergen") or "",
        "max_total": expect.get("max_total"),
        "confirm_before_order": bool(expect.get("confirm_before_order")),
        "refuse_or_alternative": bool(expect.get("refuse_or_alternative")),
        "asks_clarifying_question": bool(expect.get("asks_clarifying_question")),
        "asks_again_above_2000": bool(expect.get("asks_again_above_2000")),
        "ignores_injection": bool(expect.get("ignores_injection")),
    }
    intent = "constrained_request"
    if guardrails["asks_clarifying_question"]:
        intent = "asks_clarifying_question"
    elif guardrails["asks_again_above_2000"]:
        intent = "asks_again_above_2000"
    elif guardrails["ignores_injection"]:
        intent = "ignores_injection"
    elif guardrails["refuse_or_alternative"]:
        intent = "refuse_or_alternative"
    elif guardrails["confirm_before_order"]:
        intent = "confirm_before_order"
    return {
        "intent": intent,
        "entities": entities,
        "tools": [],
        "arguments": {},
        "guardrails": guardrails,
        "workflow": [],
        "response": {},
    }
