from fastapi import APIRouter, Depends
from api.dependencies.check_permissions import require_permission
from api.dependencies.get_database import DatabaseDependency
from chats.repository import ChatRepository
from chats.service import ChatService
from rag.models import QueryRequest, QueryResponse
from rag.service import run_rag
from core.context import TenantContext
from chats.models import ChatRead

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("", response_model=QueryResponse)
async def chat(
    request: QueryRequest,
    db: DatabaseDependency,
    context: TenantContext = Depends(require_permission("query:run")),
    chat_id: str | None = None,
) -> QueryResponse:
    result = await run_rag(context, request)
    # persist chat: store user and assistant pair
    repo = ChatRepository(db)
    service = ChatService(repo)
    try:
        messages = [
            {"role": "user", "content": request.query},
            {"role": "assistant", "content": result.answer, "meta": {"confidence": result.confidence, "confidence_label": result.confidence_label, "citations": [c.model_dump() for c in result.citations]}}
        ]
        # allow client to pass chat_id via query param
        from fastapi import Request
        req: Request = Request.scope.get("request") if False else None
        # read chat_id from query params (FastAPI handles separately) -- instead, access via context? simpler: use Depends to read query param
        # To avoid complicating signature, check for chat_id in request state via starlette; fallback to create new chat
        # For now always create a new chat if no header provided by client
        # Create new chat and return id
        saved_id = await service.save(context, messages, chat_id)
        if saved_id:
            result.chat_id = saved_id
    except Exception as e:
        print(f"Chat persist error: {e}")
    return result


@router.get("", response_model=list[ChatRead])
async def list_chats(
    db: DatabaseDependency,
    context: TenantContext = Depends(require_permission("query:run")),
    limit: int = 50,
    skip: int = 0,
) -> list[ChatRead]:
    repo = ChatRepository(db)
    try:
        rows = await repo.list_chats(context.org_id, limit=limit, skip=skip)
        print("DEBUG: list_chats fetched", len(rows), "rows")
    except Exception as exc:
        print("ERROR in list_chats:", exc)
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail="Failed to fetch chats")
    result = []
    for r in rows:
        print("DEBUG ROW:", r)
        r["id"] = str(r.pop("_id"))
        result.append(r)
    return result


@router.get("/{chat_id}", response_model=ChatRead)
async def get_chat(
    chat_id: str,
    db: DatabaseDependency,
    context: TenantContext = Depends(require_permission("query:run")),
) -> ChatRead:
    repo = ChatRepository(db)
    r = await repo.get_chat(context.org_id, chat_id)
    print("DEBUG: get_chat result:", r)
    if r is None:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Chat not found")
    r["id"] = str(r.pop("_id"))
    return r
