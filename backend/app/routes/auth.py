from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from bson import ObjectId
from jose import JWTError
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.database import get_database
from app.config import get_settings
from app.models.schemas import LoginRequest, RegisterRequest, TokenResponse
from app.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    token_digest,
    verify_password,
)
from app.services.audit import write_audit

router = APIRouter(prefix="/auth", tags=["authentication"])
limiter = Limiter(key_func=get_remote_address)


def _public_user(user: dict[str, Any]) -> dict[str, Any]:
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
    }


def _issue_tokens(db: Database, user: dict[str, Any], request: Request, response: Response) -> dict[str, Any]:
    access_token = create_access_token(str(user["_id"]))
    refresh_token, expires_at = create_refresh_token(str(user["_id"]))
    db.refresh_tokens.insert_one(
        {
            "user_id": user["_id"],
            "token_hash": token_digest(refresh_token),
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc),
        }
    )
    _set_refresh_cookie(response, request, refresh_token)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": _public_user(user),
    }


def _set_refresh_cookie(response: Response, request: Request, token: str) -> None:
    settings = get_settings()
    secure = request.url.scheme == "https"
    response.set_cookie(
        key="adminpro_refresh",
        value=token,
        httponly=True,
        secure=secure,
        samesite="none" if secure else "lax",
        path="/api/auth",
        max_age=settings.refresh_token_days * 24 * 60 * 60,
    )


def _clear_refresh_cookie(response: Response, request: Request) -> None:
    secure = request.url.scheme == "https"
    response.delete_cookie(
        key="adminpro_refresh",
        httponly=True,
        secure=secure,
        samesite="none" if secure else "lax",
        path="/api/auth",
    )


def _require_trusted_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin not in get_settings().cors_origins:
        raise HTTPException(status_code=403, detail="Request origin is not allowed")


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def register(
    request: Request,
    response: Response,
    payload: RegisterRequest,
    db: Database = Depends(get_database),
) -> dict[str, Any]:
    email = str(payload.email).lower()
    role = db.roles.find_one({"key": "user"})
    if not role:
        raise HTTPException(status_code=503, detail="Default role is not available")
    user = {
        "name": payload.name,
        "email": email,
        "password_hash": hash_password(payload.password),
        "role_id": role["_id"],
        "is_active": True,
        "created_at": datetime.now(timezone.utc),
        "last_login": None,
    }
    try:
        inserted = db.users.insert_one(user)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="An account with this email already exists") from None
    user["_id"] = inserted.inserted_id
    user["role"] = role
    write_audit(db, user, "account.registered", "user", {"user_id": str(user["_id"])})
    return _issue_tokens(db, user, request, response)


@router.post("/login", response_model=TokenResponse)
@limiter.limit("10/minute")
def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    db: Database = Depends(get_database),
) -> dict[str, Any]:
    user = db.users.find_one({"email": str(payload.email).lower()})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    if not user.get("is_active", False):
        raise HTTPException(status_code=403, detail="This account is inactive")
    user["last_login"] = datetime.now(timezone.utc)
    db.users.update_one({"_id": user["_id"]}, {"$set": {"last_login": user["last_login"]}})
    user["role"] = db.roles.find_one({"_id": user.get("role_id")}) if user.get("role_id") else None
    write_audit(db, user, "auth.login", "user", {"user_id": str(user["_id"])})
    return _issue_tokens(db, user, request, response)


@router.post("/refresh", response_model=TokenResponse)
@limiter.limit("20/minute")
def refresh(request: Request, response: Response, db: Database = Depends(get_database)) -> dict[str, Any]:
    _require_trusted_origin(request)
    refresh_token = request.cookies.get("adminpro_refresh")
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token is missing")
    try:
        claims = decode_token(refresh_token, "refresh")
    except JWTError:
        raise HTTPException(status_code=401, detail="Refresh token is invalid or expired") from None

    digest = token_digest(refresh_token)
    if not ObjectId.is_valid(claims["sub"]):
        raise HTTPException(status_code=401, detail="Refresh token is invalid or expired")
    stored = db.refresh_tokens.find_one_and_delete({"token_hash": digest})
    if not stored:
        raise HTTPException(status_code=401, detail="Refresh token is invalid, expired, or already used")
    if stored["user_id"] != ObjectId(claims["sub"]):
        raise HTTPException(status_code=401, detail="Refresh token is invalid or expired")
    user = db.users.find_one({"_id": stored["user_id"]})
    if not user or not user.get("is_active", False):
        raise HTTPException(status_code=401, detail="Account is unavailable")
    user["role"] = db.roles.find_one({"_id": user.get("role_id")}) if user.get("role_id") else None
    return _issue_tokens(db, user, request, response)


@router.post("/logout")
def logout(request: Request, response: Response, db: Database = Depends(get_database)) -> dict[str, str]:
    _require_trusted_origin(request)
    refresh_token = request.cookies.get("adminpro_refresh")
    if refresh_token:
        db.refresh_tokens.delete_one({"token_hash": token_digest(refresh_token)})
    _clear_refresh_cookie(response, request)
    return {"message": "Signed out successfully"}
