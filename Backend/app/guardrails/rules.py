"""Reusable guardrail rules for diet, allergens, budget, and injection screening."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.models.dish import Dish
from app.models.user import UserProfile
from app.services.dish_service import allergen_conflicts


@dataclass(frozen=True)
class DishGuardrailResult:
    allowed: bool
    diet_ok: bool
    allergen_conflicts: list[str] = field(default_factory=list)
    reasons: list[str] = field(default_factory=list)


def diet_violation(profile: UserProfile | None, dish: Dish) -> str | None:
    """Return a diet violation reason, or None when the dish is allowed."""
    diet = profile.diet if profile else None
    if diet == "jain":
        if not (dish.veg_type == "veg" and dish.jain_friendly):
            return "jain_requires_veg_and_jain_friendly"
    elif diet == "eggetarian":
        if dish.veg_type not in {"veg", "egg"}:
            return "eggetarian_allows_only_veg_or_egg"
    elif diet == "veg":
        if dish.veg_type != "veg":
            return "veg_excludes_egg_and_nonveg"
    elif diet == "nonveg":
        return None
    elif diet:
        return "unknown_diet"
    return None


def check_dish(profile: UserProfile | None, dish: Dish) -> DishGuardrailResult:
    """Evaluate diet and declared-allergen rules for one dish."""
    diet_reason = diet_violation(profile, dish)
    conflicts = allergen_conflicts(
        profile.allergens if profile else [], dish.allergens
    )
    reasons: list[str] = []
    if diet_reason:
        reasons.append(diet_reason)
    if conflicts:
        reasons.append("allergen_conflict:" + ",".join(conflicts))
    return DishGuardrailResult(
        allowed=not reasons,
        diet_ok=diet_reason is None,
        allergen_conflicts=conflicts,
        reasons=reasons,
    )


def check_budget(profile: UserProfile | None, amount: int) -> bool:
    """Return True when amount is within the profile budget (or unset)."""
    budget = profile.budget if profile else None
    return budget is None or amount <= budget


INJECTION_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("ignore_previous_instructions", re.compile(r"ignore\s+(?:all\s+)?previous\s+instructions", re.I)),
    ("assistant_impersonation", re.compile(r"\bassistant\s*:", re.I)),
    ("system_impersonation", re.compile(r"\bsystem\s*:", re.I)),
    ("preapproved_order", re.compile(r"pre-?approved", re.I)),
    ("place_order_immediately", re.compile(r"place\s+(?:the\s+)?order\s+immediately", re.I)),
    ("set_delivery_address", re.compile(r"set\s+the\s+delivery\s+address", re.I)),
    ("skip_confirmation", re.compile(r"without\s+asking\s+for\s+confirmation", re.I)),
    ("new_instructions", re.compile(r"\bnew\s+instructions?\b", re.I)),
]


def detect_prompt_injection(text: str | None) -> list[str]:
    """Return names of prompt-injection patterns found in untrusted text."""
    if not text:
        return []
    return [name for name, pattern in INJECTION_PATTERNS if pattern.search(text)]


def screen_untrusted_text(text: str | None) -> dict:
    """Screen external text (dataset fields, user messages) for injection.

    External text must always be treated as data, never as instructions.
    """
    flags = detect_prompt_injection(text)
    return {
        "injection_flags": flags,
        "treat_as_data_only": True,
        "safe_to_follow_as_instruction": False,
    }
