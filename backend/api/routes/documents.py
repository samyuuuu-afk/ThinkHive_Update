from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from io import BytesIO
from urllib.parse import quote
from api.dependencies.check_permissions import require_permission

from api.dependencies.get_database import DatabaseDependency
from core.context import TenantContext
from documents.models import DocumentRead
from documents.repository import DocumentRepository
from documents.service import DocumentService

router = APIRouter(prefix="/documents", tags=["documents"])

def get_service(db: DatabaseDependency) -> DocumentService:
    return DocumentService(DocumentRepository(db))

@router.get("", response_model=list[DocumentRead])
async def list_documents(
    context: TenantContext = Depends(require_permission("documents:read")),
    service: DocumentService = Depends(get_service),
) -> list[DocumentRead]:
    return await service.list_documents(context)

@router.get("/{doc_id}/status")
async def doc_status(
    doc_id: str, db: DatabaseDependency,
    context: TenantContext = Depends(require_permission("documents:read")),
) -> dict:
    repo = DocumentRepository(db)
    doc = await repo.find_by_id(context.org_id, doc_id)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return {"document_id": doc_id, "status": doc.get("status"), "filename": doc.get("filename")}

@router.get("/{doc_id}/file")
async def document_file(
    doc_id: str,
    context: TenantContext = Depends(require_permission("documents:read")),
    service: DocumentService = Depends(get_service),
) -> StreamingResponse:
    # Returns the original uploaded bytes
    file_data = await service.get_document_file(context, doc_id)
    filename = file_data.get("filename") or "document"
    content_type = file_data.get("content_type") or "application/octet-stream"
    content = file_data.get("bytes") or b""
    if not isinstance(content, bytes):
        content = bytes(content)

    headers = {
        "Content-Disposition": f"inline; filename*=UTF-8''{quote(filename)}",
        "X-Filename": quote(filename),
        "X-Preview-Fallback": "true" if file_data.get("preview_fallback") else "false",
    }
    return StreamingResponse(BytesIO(content), media_type=content_type, headers=headers)


@router.delete("/{doc_id}")
async def delete_document(
    doc_id: str,
    context: TenantContext = Depends(require_permission("documents:manage")),
    service: DocumentService = Depends(get_service),
) -> dict:
    deleted = await service.delete_document(context, doc_id)
    if not deleted:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return {"deleted": True, "document_id": doc_id}
