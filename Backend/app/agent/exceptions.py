"""Typed agent/provider errors."""

from __future__ import annotations


class AgentProviderError(RuntimeError):
    """Base provider error."""


class AgentUnavailableError(AgentProviderError):
    """Provider is not configured."""


class AgentAuthError(AgentProviderError):
    """Provider rejected credentials."""


class AgentInvalidArgumentError(AgentProviderError):
    """Provider rejected the request payload."""


class AgentRateLimitError(AgentProviderError):
    """Provider rate limit/quota exhausted."""


class AgentServerError(AgentProviderError):
    """Provider returned a 5xx error."""


class AgentNetworkError(AgentProviderError):
    """Network/timeout failure."""


class AgentEmptyResponseError(AgentProviderError):
    """Provider returned no usable content."""


class AgentTruncatedError(AgentProviderError):
    """Provider stopped at MAX_TOKENS without usable output."""


class AgentToolError(RuntimeError):
    """Tool validation/execution failed safely."""


class AgentConversationError(RuntimeError):
    """Conversation ownership/state error."""
