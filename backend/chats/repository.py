from db.repositories.base import TenantRepository
from datetime import datetime, UTC
from bson import ObjectId


class ChatRepository(TenantRepository):
    collection_name = "chats"

    async def save_chat(self, org_id: str, data: dict) -> str:
        return await self.insert_one(org_id, data)

    async def list_chats(self, org_id: str, limit: int = 50, skip: int = 0) -> list[dict]:
        return await self.list_many(org_id, limit=limit, skip=skip)

    async def get_chat(self, org_id: str, chat_id: str) -> dict | None:
        return await self.find_by_id(org_id, chat_id)

    async def create_chat(self, org_id: str, data: dict) -> str:
        return await self.insert_one(org_id, data)

    async def append_message(self, org_id: str, chat_id: str, message: dict) -> bool:
        try:
            result = await self.collection.update_one({"_id": ObjectId(chat_id), "org_id": org_id}, {"$push": {"messages": message}, "$set": {"updated_at": datetime.now()}})
            return result.matched_count > 0
        except Exception:
            return False
