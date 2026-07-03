from chats.repository import ChatRepository
from core.context import TenantContext


class ChatService:
    def __init__(self, repo: ChatRepository):
        self.repo = repo

    async def save(self, context: TenantContext, messages: list[dict], chat_id: str | None = None) -> str | None:
        try:
            if chat_id:
                # append messages to existing chat
                ok = await self.repo.append_message(context.org_id, chat_id, messages[0] if len(messages) == 1 else {"role": "batch", "items": messages})
                return chat_id if ok else None
            else:
                new_id = await self.repo.create_chat(context.org_id, {
                    "user_id": context.user_id,
                    "messages": messages,
                })
                return new_id
        except Exception as e:
            print(f"Chat save error: {e}")
            return None
