from pydantic import BaseModel
from typing import Any
from datetime import datetime


class ChatCreateRequest(BaseModel):
    query: str


class ChatMessage(BaseModel):
    role: str
    content: str
    meta: dict[str, Any] | None = None


class ChatRead(BaseModel):
    id: str
    org_id: str
    user_id: str
    messages: list[ChatMessage]
    created_at: datetime | None = None
