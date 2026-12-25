"""Agent orchestration package."""

from app.agent.conversation import Conversation, ConversationStore
from app.agent.exceptions import (
    AgentAuthError,
    AgentConversationError,
    AgentEmptyResponseError,
    AgentInvalidArgumentError,
    AgentNetworkError,
    AgentProviderError,
    AgentRateLimitError,
    AgentServerError,
    AgentToolError,
    AgentTruncatedError,
    AgentUnavailableError,
)
from app.agent.gemini import AgentError, AgentRateLimitError as GeminiRateLimitError, AgentUnavailableError as GeminiUnavailableError, GeminiClient
from app.agent.orchestrator import run_chat
from app.agent.prompts import AGENT_SYSTEM_INSTRUCTION, profile_context
from app.agent.provider import GeminiProvider, ProviderResponse
from app.agent.service import FOODPILOT_AGENT_SYSTEM, run_agent
from app.agent.tool_registry import FUNCTION_DECLARATIONS, GEMINI_TOOLS, TOOL_NAMES, execute_tool, validate_arguments

__all__ = [
    "AgentAuthError",
    "AgentConversationError",
    "AgentEmptyResponseError",
    "AgentError",
    "AgentInvalidArgumentError",
    "AgentNetworkError",
    "AgentProviderError",
    "AgentRateLimitError",
    "AgentServerError",
    "AgentToolError",
    "AgentTruncatedError",
    "AgentUnavailableError",
    "AGENT_SYSTEM_INSTRUCTION",
    "FOODPILOT_AGENT_SYSTEM",
    "FUNCTION_DECLARATIONS",
    "GEMINI_TOOLS",
    "GeminiClient",
    "GeminiProvider",
    "GeminiRateLimitError",
    "GeminiUnavailableError",
    "ProviderResponse",
    "TOOL_NAMES",
    "Conversation",
    "ConversationStore",
    "execute_tool",
    "profile_context",
    "run_agent",
    "run_chat",
    "validate_arguments",
]
