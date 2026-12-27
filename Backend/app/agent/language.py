"""Language detection and multilingual intent helpers for the agent."""

from __future__ import annotations

import re

LANGUAGES = ("english", "hinglish", "hindi")

DEVANAGARI_RE = re.compile("[ऀ-ॿ]")

# Roman-script Hindi markers that rarely appear in plain English sentences.
HINGLISH_RE = re.compile(
    r"\b(haan|han|karo|karna|kar do|kar doge|kar dena|kar dijiye|mangwa|manga|mangwana|manga do|bhej|bhejo|bhej do|"
    r"chahiye|chahiye na|dijiye|khana|khaana|bhookh|bhook lag|pasand|theek|thik|"
    r"accha|achha|nahi|nahin|nai|hai|hain|kya|kitna|kitne|kitni|kahan|kab|"
    r"kaunsa|kaunsi|kaunse|bina|saath|liye|wala|wali|wale|matlab|kyunki|"
    r"phir|abhi|kal|aaj|subah|shaam|raat|bohot|zyada|thoda|bilkul|pakka)\b",
    re.I,
)

# Explicit "place this order now" intent across English, Hinglish and Hindi.
_NON_PLACEMENT_RE = re.compile(
    r"\b(track|tracking|cancel|status|history|previous|last|pichla|pichhle|purana|"
    r"purani|kitna\s+time|delivery\s+update)\b|"
    r"ट्रैक|रद्द|स्थिति|स्टेटस|इतिहास|पिछला|पिछले|पिछली|आखिरी|कब\s+आएगा",
    re.I,
)

_ORDER_PLACEMENT_RE = re.compile(
    r"\b(order|order\s+kar|order\s+karo|place\s+(my\s+|the\s+|this\s+|that\s+)?order|"
    r"checkout|check\s*out|get\s+(it|this|that|me)\s+(ordered|delivered)|"
    r"mangwa|manga|mangwana|bhej\s*do|bhejo|finali[sz]e\s+order|book\s+(it|this|that))\b|"
    r"ऑर्डर|आर्डर|आदेश|करवा|मंगवा|भिजवा|भेज\s*दो|ऑर्डर\s*कर|आर्डर\s*कर",
    re.I,
)

# Approval / confirmation phrases across the three supported languages.
NEGATION_RE = re.compile(
    r"\b(no|nope|nah|don't|do\s+not|dont|wait|hold\s+on|nahi|nahin|nai|mat|ruk|stop)\b|"
    r"नहीं|मत|रुको|नही",
    re.I,
)

APPROVAL_RE = re.compile(
    r"\b(yes|yeah|yep|yup|confirm|confirmed|approve|approved|place\s+it|go\s+ahead|"
    r"ok|okay|done|sure|haan|hanji|ha|theek|thik|chalo|pakka|confirm\s+kar\s*do|"
    r"place\s+order|order\s+kar\s*do)\b|"
    r"हां|हाँ|हांजी|जी|ठीक|पक्का|ओके|कर\s*दो",
    re.I,
)


def detect_language(text: str) -> str:
    """Return 'hindi' for Devanagari, 'hinglish' for Roman Hindi, else 'english'."""
    if DEVANAGARI_RE.search(text or ""):
        return "hindi"
    if HINGLISH_RE.search(text or ""):
        return "hinglish"
    return "english"


def normalize_language(value: str | None) -> str | None:
    """Map a user-selected language preference to a supported code."""
    if not value:
        return None
    key = value.strip().lower()
    if key in {"auto", "detect", ""}:
        return None
    if key in LANGUAGES:
        return key
    if key in {"hi", "हिंदी", "हिन्दी", "हिंदी में"}:
        return "hindi"
    if key in {"hing", "hinglish", "हिंग्लिश"}:
        return "hinglish"
    if key in {"en", "english", "अंग्रेज़ी", "अंग्रेजी"}:
        return "english"
    return None


def language_directive(language: str) -> str:
    """System-instruction line telling the model which language to reply in."""
    directives = {
        "english": "Reply in English.",
        "hinglish": (
            "Reply in Hinglish — natural Roman-script Hindi mixed with English, "
            "matching the user's style. Keep dish names, IDs and prices unchanged."
        ),
        "hindi": (
            "Reply in Hindi using Devanagari script. Keep dish names, IDs, "
            "restaurant names and prices unchanged."
        ),
    }
    return directives.get(language, directives["english"])


def has_order_intent(text: str) -> bool:
    """True when the user explicitly asks to place/confirm an order now."""
    if not text:
        return False
    if _NON_PLACEMENT_RE.search(text):
        return False
    return bool(_ORDER_PLACEMENT_RE.search(text))


def has_explicit_approval(text: str) -> bool:
    """True for short affirmative confirmations, rejecting negations."""
    if not text:
        return False
    if NEGATION_RE.search(text):
        return False
    return bool(APPROVAL_RE.search(text))
