from fastapi import APIRouter, Depends
from api.dependencies.check_permissions import require_permission
from api.dependencies.get_database import DatabaseDependency
from core.context import TenantContext
from documents.repository import DocumentRepository
from core.embeddings import EmbeddingService
from core.retrieval import QdrantRetrievalService

router = APIRouter(prefix="/debug", tags=["debug"])


@router.get("/documents-count")
async def count_documents(
    context: TenantContext = Depends(require_permission("query:run")),
    db: DatabaseDependency = None,
):
    """Check how many documents are in the database."""
    if db is None:
        from api.dependencies.get_database import get_database
        db = await get_database().__anext__()
    
    repo = DocumentRepository(db)
    docs = await repo.list_many(context.org_id, limit=1000)
    return {
        "org_id": context.org_id,
        "total_documents": len(docs),
        "documents": [
            {
                "id": str(d.get("_id")),
                "filename": d.get("filename"),
                "status": d.get("status"),
                "word_count": d.get("word_count", 0)
            }
            for d in docs
        ]
    }


@router.get("/test-retrieval")
async def test_retrieval(
    query: str = "leave policy",
    context: TenantContext = Depends(require_permission("query:run")),
):
    """Test if documents can be retrieved."""
    embedder = EmbeddingService()
    retrieval = QdrantRetrievalService()
    
    try:
        vec = await embedder.embed_text(query)
        chunks = await retrieval.search(context, vec, limit=5)
        
        return {
            "query": query,
            "org_id": context.org_id,
            "chunks_found": len(chunks),
            "chunks": [
                {
                    "document_name": c.metadata.get("document_name"),
                    "score": c.final_score,
                    "text": c.text[:100] + "..."
                }
                for c in chunks
            ]
        }
    except Exception as e:
        return {"error": str(e), "query": query}
