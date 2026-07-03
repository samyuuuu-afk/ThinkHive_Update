from fastapi import APIRouter, Depends
from core.context import TenantContext
from api.dependencies.get_current_user import get_current_user
from api.dependencies.get_database import get_database
from documents.repository import DocumentRepository

router = APIRouter(prefix="/knowledge-map", tags=["knowledge-map"])


@router.get("/documents")
async def get_documents_for_map(
    user_context: TenantContext = Depends(get_current_user),
    db = Depends(get_database)
):
    """
    Fetch all documents for knowledge map visualization.
    Returns documents with metadata for solar system visualization.
    """
    repo = DocumentRepository(db)
    documents = await repo.list_documents(user_context.org_id)
    
    # Transform to knowledge map format
    map_data = {
        "org_id": user_context.org_id,
        "user_id": user_context.user_id,
        "documents": [],
        "stats": {
            "total": 0,
            "by_classification": {},
            "by_status": {},
            "by_usage": {}
        }
    }
    
    for doc in documents:
        doc_item = {
            "id": str(doc.get("_id")),
            "filename": doc.get("filename"),
            "classification": doc.get("classification"),
            "status": doc.get("status"),
            "usage_tag": doc.get("usage_tag"),
            "age_tag": doc.get("age_tag"),
            "freshness_tag": doc.get("freshness_tag"),
            "document_weight": doc.get("document_weight", 1.0),
            "created_at": doc.get("created_at").isoformat() if doc.get("created_at") else None,
            "updated_at": doc.get("updated_at").isoformat() if doc.get("updated_at") else None,
        }
        map_data["documents"].append(doc_item)
        
        # Update stats
        map_data["stats"]["total"] += 1
        classification = doc.get("classification", "unknown")
        status = doc.get("status", "unknown")
        usage = doc.get("usage_tag", "unknown")
        
        map_data["stats"]["by_classification"][classification] = map_data["stats"]["by_classification"].get(classification, 0) + 1
        map_data["stats"]["by_status"][status] = map_data["stats"]["by_status"].get(status, 0) + 1
        map_data["stats"]["by_usage"][usage] = map_data["stats"]["by_usage"].get(usage, 0) + 1
    
    return map_data
