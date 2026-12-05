"""Authenticated, rule-based text chat for customers and providers."""

from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..assistant_guidance import reply
from ..dependencies import get_claims
from ..exceptions import ApiError

router = APIRouter()


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=16)


def _require_supported_role(claims: dict) -> str:
    role = claims.get("role")
    if role not in ("customer", "provider"):
        raise ApiError(403, "The assistant is available to customers and providers only.")
    return role


@router.post("/chat")
async def chat(body: ChatRequest, claims: dict = Depends(get_claims)):
    role = _require_supported_role(claims)
    if any(not message.content.strip() for message in body.messages):
        raise ApiError(422, "Messages cannot be empty.")
    latest = body.messages[-1]
    if latest.role != "user":
        raise ApiError(422, "The last message must be from the user.")
    return {"reply": reply(latest.content, role)}


@router.post("/transcribe")
async def transcribe(claims: dict = Depends(get_claims)):
    _require_supported_role(claims)
    raise ApiError(501, "Voice input is unavailable. Please type your message.", "voice_unavailable")
