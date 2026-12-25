"""Evaluation token endpoint."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.auth import EvalTokenIn, EvalTokenOut
from app.services import auth_service

router = APIRouter(tags=["eval"])


@router.post("/api/eval/token", response_model=EvalTokenOut)
def create_eval_token(data: EvalTokenIn, db: Session = Depends(get_db)) -> EvalTokenOut:
    _user, token = auth_service.create_eval_user(db, data)
    return EvalTokenOut(token=token)
