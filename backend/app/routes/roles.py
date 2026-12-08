from typing import Any

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from app.database import get_database
from app.dependencies import require_permissions
from app.models.schemas import PermissionCreate, RoleCreate, RoleUpdate
from app.services.audit import write_audit

router = APIRouter(tags=["roles and permissions"])


def _role_public(role: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(role["_id"]),
        "name": role["name"],
        "key": role["key"],
        "description": role.get("description", ""),
        "permissions": role.get("permissions", []),
        "is_system": role.get("is_system", False),
    }


@router.get("/roles")
def list_roles(
    db: Database = Depends(get_database),
    _: dict[str, Any] = Depends(require_permissions("roles:read")),
) -> list[dict[str, Any]]:
    return [_role_public(role) for role in db.roles.find().sort("name", 1)]


@router.post("/roles", status_code=201)
def create_role(
    payload: RoleCreate,
    db: Database = Depends(get_database),
    actor: dict[str, Any] = Depends(require_permissions("roles:manage")),
) -> dict[str, Any]:
    unknown = set(payload.permissions) - {item["key"] for item in db.permissions.find({}, {"key": 1})}
    if unknown:
        raise HTTPException(status_code=422, detail=f"Unknown permissions: {', '.join(sorted(unknown))}")
    role = {
        "name": payload.name,
        "key": payload.key,
        "description": payload.description,
        "permissions": sorted(set(payload.permissions)),
        "is_system": False,
    }
    try:
        result = db.roles.insert_one(role)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="A role with this key already exists") from None
    role["_id"] = result.inserted_id
    write_audit(db, actor, "role.created", "role", {"role_key": role["key"]})
    return _role_public(role)


@router.patch("/roles/{role_id}")
def update_role(
    role_id: str,
    payload: RoleUpdate,
    db: Database = Depends(get_database),
    actor: dict[str, Any] = Depends(require_permissions("roles:manage")),
) -> dict[str, Any]:
    if not ObjectId.is_valid(role_id):
        raise HTTPException(status_code=404, detail="Role not found")
    role = db.roles.find_one({"_id": ObjectId(role_id)})
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    if role.get("is_system") and "name" in changes and role["key"] in {"super_admin", "admin", "user"}:
        if changes["name"] != role["name"]:
            raise HTTPException(status_code=400, detail="Built-in role names cannot be changed")
        changes.pop("name")
    if "permissions" in changes:
        unknown = set(changes["permissions"]) - {item["key"] for item in db.permissions.find({}, {"key": 1})}
        if unknown:
            raise HTTPException(status_code=422, detail=f"Unknown permissions: {', '.join(sorted(unknown))}")
        changes["permissions"] = sorted(set(changes["permissions"]))
    if role["key"] == "super_admin" and "permissions" in changes:
        raise HTTPException(status_code=400, detail="Super Admin always has all permissions")
    if changes:
        db.roles.update_one({"_id": role["_id"]}, {"$set": changes})
    updated = db.roles.find_one({"_id": role["_id"]})
    write_audit(db, actor, "role.updated", "role", {"role_key": role["key"], "fields": list(changes)})
    return _role_public(updated)


@router.get("/permissions")
def list_permissions(
    db: Database = Depends(get_database),
    _: dict[str, Any] = Depends(require_permissions("roles:read")),
) -> list[dict[str, str]]:
    return [
        {"key": permission["key"], "description": permission.get("description", "")}
        for permission in db.permissions.find().sort("key", 1)
    ]


@router.post("/permissions", status_code=201)
def create_permission(
    payload: PermissionCreate,
    db: Database = Depends(get_database),
    actor: dict[str, Any] = Depends(require_permissions("roles:manage")),
) -> dict[str, str]:
    permission = {"key": payload.key, "description": payload.description, "is_system": False}
    try:
        db.permissions.insert_one(permission)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="A permission with this key already exists") from None
    write_audit(db, actor, "permission.created", "permission", {"permission_key": payload.key})
    return {"key": payload.key, "description": payload.description}
