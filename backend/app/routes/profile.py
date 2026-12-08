from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pymongo.database import Database

from app.database import get_database
from app.dependencies import get_current_user
from app.models.schemas import ProfileUpdate
from app.security import hash_password, verify_password
from app.services.audit import write_audit

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/me")
def get_profile(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    role = user.get("role") or {}
    return {
        "id": str(user["_id"]),
        "name": user["name"],
        "email": user["email"],
        "role_id": str(user["role_id"]) if user.get("role_id") else None,
        "role_name": role.get("name"),
        "role_key": role.get("key"),
        "permissions": role.get("permissions", []),
        "is_active": user.get("is_active", False),
        "created_at": user["created_at"],
        "last_login": user.get("last_login"),
    }


@router.patch("/me")
def update_profile(
    payload: ProfileUpdate,
    db: Database = Depends(get_database),
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    current_password = changes.pop("current_password", None)
    new_password = changes.pop("new_password", None)
    if new_password:
        if not current_password or not verify_password(current_password, user["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        changes["password_hash"] = hash_password(new_password)
        db.refresh_tokens.delete_many({"user_id": user["_id"]})
    if changes:
        changes["updated_at"] = datetime.now(timezone.utc)
        db.users.update_one({"_id": user["_id"]}, {"$set": changes})
    updated = db.users.find_one({"_id": user["_id"]})
    updated["role"] = user.get("role")
    write_audit(
        db,
        user,
        "profile.updated",
        "user",
        {
            "fields": [field for field in changes if field != "password_hash"],
            "password_changed": "password_hash" in changes,
        },
    )
    role = updated.get("role") or {}
    return {
        "id": str(updated["_id"]),
        "name": updated["name"],
        "email": updated["email"],
        "role_id": str(updated["role_id"]) if updated.get("role_id") else None,
        "role_name": role.get("name"),
        "role_key": role.get("key"),
        "permissions": role.get("permissions", []),
        "is_active": updated.get("is_active", False),
        "created_at": updated["created_at"],
        "last_login": updated.get("last_login"),
    }
