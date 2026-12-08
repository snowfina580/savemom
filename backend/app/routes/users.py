from datetime import datetime, timezone
import re
from typing import Any

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from app.database import get_database
from app.dependencies import require_permissions
from app.models.schemas import UserCreate, UserUpdate
from app.security import hash_password
from app.services.audit import write_audit

router = APIRouter(prefix="/users", tags=["users"])


def _serialize(user: dict[str, Any], role: dict[str, Any] | None = None) -> dict[str, Any]:
    return {
        "id": str(user["_id"]),
        "name": user["name"],
        "email": user["email"],
        "role_id": str(user["role_id"]) if user.get("role_id") else None,
        "role_name": role.get("name") if role else None,
        "role_key": role.get("key") if role else None,
        "is_active": user.get("is_active", False),
        "created_at": user["created_at"],
        "last_login": user.get("last_login"),
    }


def _valid_role(db: Database, role_id: str | None) -> dict[str, Any] | None:
    if not role_id or not ObjectId.is_valid(role_id):
        raise HTTPException(status_code=422, detail="A valid role is required")
    role = db.roles.find_one({"_id": ObjectId(role_id)})
    if not role:
        raise HTTPException(status_code=422, detail="The selected role does not exist")
    return role


def _is_super_admin(db: Database, user: dict[str, Any]) -> bool:
    role = db.roles.find_one({"_id": user.get("role_id")}) if user.get("role_id") else None
    return bool(role and role.get("key") == "super_admin")


@router.get("")
def list_users(
    search: str = Query(default="", max_length=100),
    role_id: str | None = None,
    active: bool | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Database = Depends(get_database),
    _: dict[str, Any] = Depends(require_permissions("users:read")),
) -> dict[str, Any]:
    query: dict[str, Any] = {}
    if search:
        literal_search = re.escape(search)
        query["$or"] = [
            {"name": {"$regex": literal_search, "$options": "i"}},
            {"email": {"$regex": literal_search, "$options": "i"}},
        ]
    if role_id:
        if not ObjectId.is_valid(role_id):
            raise HTTPException(status_code=422, detail="Invalid role ID")
        query["role_id"] = ObjectId(role_id)
    if active is not None:
        query["is_active"] = active

    total = db.users.count_documents(query)
    documents = list(db.users.find(query).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size))
    role_ids = {user.get("role_id") for user in documents if user.get("role_id")}
    roles = {role["_id"]: role for role in db.roles.find({"_id": {"$in": list(role_ids)}})} if role_ids else {}
    return {
        "items": [_serialize(user, roles.get(user.get("role_id"))) for user in documents],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": (total + page_size - 1) // page_size,
    }


@router.post("", status_code=201)
def create_user(
    payload: UserCreate,
    db: Database = Depends(get_database),
    actor: dict[str, Any] = Depends(require_permissions("users:create")),
) -> dict[str, Any]:
    role = _valid_role(db, payload.role_id) if payload.role_id else db.roles.find_one({"key": "user"})
    if not role:
        raise HTTPException(status_code=503, detail="Default role is not available")
    if role.get("key") == "super_admin" and actor.get("role", {}).get("key") != "super_admin":
        raise HTTPException(status_code=403, detail="Only a Super Admin can assign the Super Admin role")
    user = {
        "name": payload.name,
        "email": str(payload.email).lower(),
        "password_hash": hash_password(payload.password),
        "role_id": role["_id"],
        "is_active": payload.is_active,
        "created_at": datetime.now(timezone.utc),
        "last_login": None,
    }
    try:
        result = db.users.insert_one(user)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="An account with this email already exists") from None
    user["_id"] = result.inserted_id
    write_audit(db, actor, "user.created", "user", {"user_id": str(result.inserted_id)})
    return _serialize(user, role)


@router.get("/{user_id}")
def get_user(
    user_id: str,
    db: Database = Depends(get_database),
    _: dict[str, Any] = Depends(require_permissions("users:read")),
) -> dict[str, Any]:
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=404, detail="User not found")
    user = db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    role = db.roles.find_one({"_id": user.get("role_id")}) if user.get("role_id") else None
    return _serialize(user, role)


@router.patch("/{user_id}")
def update_user(
    user_id: str,
    payload: UserUpdate,
    db: Database = Depends(get_database),
    actor: dict[str, Any] = Depends(require_permissions("users:update")),
) -> dict[str, Any]:
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=404, detail="User not found")
    target_id = ObjectId(user_id)
    target = db.users.find_one({"_id": target_id})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    actor_is_super_admin = actor.get("role", {}).get("key") == "super_admin"
    target_is_super_admin = _is_super_admin(db, target)
    if target_is_super_admin and not actor_is_super_admin:
        raise HTTPException(status_code=403, detail="Only a Super Admin can manage a Super Admin account")
    if target_id == actor["_id"] and ("role_id" in changes or changes.get("is_active") is False):
        raise HTTPException(status_code=400, detail="You cannot change your own role or deactivate your account")

    if "role_id" in changes:
        role = _valid_role(db, changes["role_id"])
        if role and role.get("key") == "super_admin" and not actor_is_super_admin:
            raise HTTPException(status_code=403, detail="Only a Super Admin can assign the Super Admin role")
        changes["role_id"] = role["_id"] if role else None
        will_remain_super_admin = bool(role and role.get("key") == "super_admin")
    else:
        will_remain_super_admin = target_is_super_admin

    removes_active_super_admin = target_is_super_admin and (
        not will_remain_super_admin or changes.get("is_active") is False
    )
    if removes_active_super_admin:
        active_super_admins = db.users.count_documents(
            {
                "role_id": target["role_id"],
                "is_active": True,
            }
        )
        if active_super_admins <= 1:
            raise HTTPException(status_code=400, detail="The last active Super Admin cannot be deactivated or demoted")

    if "email" in changes and changes["email"] is not None:
        changes["email"] = str(changes["email"]).lower()
    if "password" in changes and changes["password"] is not None:
        changes["password_hash"] = hash_password(changes.pop("password"))
    if changes:
        try:
            db.users.update_one({"_id": target_id}, {"$set": changes})
        except DuplicateKeyError:
            raise HTTPException(status_code=409, detail="An account with this email already exists") from None
        if changes.get("is_active") is False:
            db.refresh_tokens.delete_many({"user_id": target_id})
    updated = db.users.find_one({"_id": target_id})
    role = db.roles.find_one({"_id": updated.get("role_id")}) if updated.get("role_id") else None
    write_audit(
        db,
        actor,
        "user.updated",
        "user",
        {
            "user_id": user_id,
            "fields": [field for field in changes if field != "password_hash"],
            "password_changed": "password_hash" in changes,
        },
    )
    return _serialize(updated, role)


@router.delete("/{user_id}")
def deactivate_user(
    user_id: str,
    db: Database = Depends(get_database),
    actor: dict[str, Any] = Depends(require_permissions("users:delete")),
) -> dict[str, str]:
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=404, detail="User not found")
    target_id = ObjectId(user_id)
    if target_id == actor["_id"]:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account")
    target = db.users.find_one({"_id": target_id})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if _is_super_admin(db, target):
        if actor.get("role", {}).get("key") != "super_admin":
            raise HTTPException(status_code=403, detail="Only a Super Admin can deactivate a Super Admin account")
        active_super_admins = db.users.count_documents(
            {
                "role_id": target["role_id"],
                "is_active": True,
            }
        )
        if active_super_admins <= 1:
            raise HTTPException(status_code=400, detail="The last active Super Admin cannot be deactivated")
    result = db.users.update_one({"_id": target_id}, {"$set": {"is_active": False}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    db.refresh_tokens.delete_many({"user_id": target_id})
    write_audit(db, actor, "user.deactivated", "user", {"user_id": user_id})
    return {"message": "User deactivated"}
