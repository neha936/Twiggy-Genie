"""Authenticated agent chat routes."""

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.agent.exceptions import AgentConversationError
from app.agent.orchestrator import run_chat
from app.agent.provider import GeminiProvider
from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.agent import AgentChatIn, AgentChatOut, AgentHealthOut

router = APIRouter(prefix="/api/v1/agent", tags=["agent"])


@router.post("/chat", response_model=AgentChatOut)
def chat(
    data: AgentChatIn,
    authorization: str | None = Header(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AgentChatOut:
    """Run one FoodPilot agent turn. Requires Bearer auth.

    Body: message, optional conversation_id. Returns conversation_id, concise
    assistant message, safe tool-call summaries, and confirmation state. Never
    returns provider keys, raw provider payloads, or chain-of-thought.
    """
    try:
        return run_chat(
            user=current_user,
            session=db,
            message=data.message,
            conversation_id=data.conversation_id,
            preferred_language=data.language,
            access_token=authorization,
        )
    except AgentConversationError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/health", response_model=AgentHealthOut)
def health() -> AgentHealthOut:
    """Return Gemini provider status without secrets or raw provider responses."""
    provider = GeminiProvider()
    result = provider.health()
    return AgentHealthOut(
        status=result.get("status", "unavailable"),
        model=result.get("model", provider.model),
        configured=bool(result.get("configured")),
        detail=result.get("detail"),
    )
