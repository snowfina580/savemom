from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo.database import Database


def write_audit(
    db: Database,
    actor: dict[str, Any] | None,
    action: str,
    target: str,
    details: dict[str, Any] | None = None,
) -> None:
    db.audit_logs.insert_one(
        {
            "actor_id": actor.get("_id") if actor else None,
            "actor_name": actor.get("name", "System") if actor else "System",
            "actor_email": actor.get("email", "") if actor else "",
            "action": action,
            "target": target,
            "details": details or {},
            "created_at": datetime.now(timezone.utc),
        }
    )


def audit_public(document: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(document["_id"]) if isinstance(document.get("_id"), ObjectId) else str(document.get("_id", "")),
        "actor_name": document.get("actor_name", "System"),
        "actor_email": document.get("actor_email", ""),
        "action": document.get("action", ""),
        "target": document.get("target", ""),
        "created_at": document["created_at"],
        "details": document.get("details", {}),
    }
