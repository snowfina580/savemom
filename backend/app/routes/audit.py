from typing import Any

from fastapi import APIRouter, Depends, Query
from pymongo.database import Database

from app.database import get_database
from app.dependencies import require_permissions
from app.services.audit import audit_public

router = APIRouter(prefix="/audit-logs", tags=["audit logs"])


@router.get("")
def list_audit_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Database = Depends(get_database),
    _: dict[str, Any] = Depends(require_permissions("audit:read")),
) -> dict[str, Any]:
    total = db.audit_logs.count_documents({})
    entries = db.audit_logs.find().sort("created_at", -1).skip((page - 1) * page_size).limit(page_size)
    return {
        "items": [audit_public(item) for item in entries],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size,
    }
