from collections import Counter
from typing import Any

from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.database import get_database
from app.dependencies import require_permissions
from app.services.audit import audit_public

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def dashboard_summary(
    db: Database = Depends(get_database),
    _: dict[str, Any] = Depends(require_permissions("dashboard:read")),
) -> dict[str, Any]:
    user_counts = {
        "total": db.users.count_documents({}),
        "active": db.users.count_documents({"is_active": True}),
        "inactive": db.users.count_documents({"is_active": False}),
    }
    distribution: Counter[str] = Counter()
    for row in db.users.aggregate(
        [
            {"$group": {"_id": "$role_id", "count": {"$sum": 1}}},
        ]
    ):
        role = db.roles.find_one({"_id": row["_id"]}) if row["_id"] else None
        distribution[role.get("name", "Unassigned") if role else "Unassigned"] += row["count"]

    recent = [audit_public(item) for item in db.audit_logs.find().sort("created_at", -1).limit(6)]
    return {
        "users": user_counts,
        "total_roles": db.roles.count_documents({}),
        "distribution": [{"role": role, "count": count} for role, count in distribution.most_common()],
        "recent_activities": recent,
    }
