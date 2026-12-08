from typing import Any, Callable

from bson import ObjectId
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from pymongo.database import Database

from app.database import get_database
from app.security import decode_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Database = Depends(get_database),
) -> dict[str, Any]:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication is required",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    try:
        claims = decode_token(credentials.credentials, "access")
        user_id = claims["sub"]
        if not ObjectId.is_valid(user_id):
            raise unauthorized
    except JWTError:
        raise unauthorized from None
    user = db.users.find_one({"_id": ObjectId(user_id)})
    if not user or not user.get("is_active", False):
        raise unauthorized
    role = db.roles.find_one({"_id": user.get("role_id")}) if user.get("role_id") else None
    user["role"] = role
    return user


def require_permissions(*required: str) -> Callable:
    def permission_dependency(
        user: dict[str, Any] = Depends(get_current_user),
    ) -> dict[str, Any]:
        role = user.get("role") or {}
        granted = set(role.get("permissions", []))
        if role.get("key") != "super_admin" and not set(required).issubset(granted):
            raise HTTPException(status_code=403, detail="You do not have permission to perform this action")
        return user

    return permission_dependency


def get_actor_id(user: dict[str, Any]) -> ObjectId:
    return user["_id"]
