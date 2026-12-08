from datetime import datetime, timezone
from functools import lru_cache

from pymongo import MongoClient
from pymongo.database import Database

from app.config import get_settings
from app.security import hash_password
from app.services.audit import write_audit

PERMISSIONS = {
    "dashboard:read": "View dashboard metrics and activity",
    "users:read": "View and search users",
    "users:create": "Create user accounts",
    "users:update": "Edit user accounts and status",
    "users:delete": "Deactivate user accounts",
    "roles:read": "View roles and permissions",
    "roles:manage": "Create and edit roles and permissions",
    "audit:read": "View audit history",
}

ADMIN_PERMISSIONS = [
    "dashboard:read",
    "users:read",
    "users:create",
    "users:update",
    "users:delete",
    "roles:read",
    "audit:read",
]


@lru_cache
def get_client() -> MongoClient:
    settings = get_settings()
    return MongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)


def get_database() -> Database:
    settings = get_settings()
    return get_client()[settings.mongodb_database]


def initialize_database(db: Database) -> None:
    db.users.create_index("email", unique=True)
    db.roles.create_index("key", unique=True)
    db.permissions.create_index("key", unique=True)
    db.refresh_tokens.create_index("token_hash", unique=True)
    db.refresh_tokens.create_index("expires_at", expireAfterSeconds=0)
    db.audit_logs.create_index("created_at")

    for key, description in PERMISSIONS.items():
        db.permissions.update_one(
            {"key": key},
            {"$setOnInsert": {"key": key, "description": description, "is_system": True}},
            upsert=True,
        )

    base_roles = [
        {
            "key": "super_admin",
            "name": "Super Admin",
            "description": "Full access to every AdminPro feature.",
            "permissions": list(PERMISSIONS),
            "is_system": True,
        },
        {
            "key": "admin",
            "name": "Admin",
            "description": "Manage users and view operational activity.",
            "permissions": ADMIN_PERMISSIONS,
            "is_system": True,
        },
        {
            "key": "user",
            "name": "User",
            "description": "Standard account with access to personal profile.",
            "permissions": [],
            "is_system": True,
        },
    ]
    for role in base_roles:
        db.roles.update_one({"key": role["key"]}, {"$setOnInsert": role}, upsert=True)

    settings = get_settings()
    if bool(settings.admin_email) != bool(settings.admin_password):
        raise ValueError("Set both ADMIN_EMAIL and ADMIN_PASSWORD to configure the bootstrap account")
    if settings.admin_email and settings.admin_password:
        email = settings.admin_email.strip().lower()
        if len(settings.admin_password) < 12:
            raise ValueError("ADMIN_PASSWORD must be at least 12 characters long")
        if not db.users.find_one({"email": email}):
            super_admin = db.roles.find_one({"key": "super_admin"})
            user = {
                "name": "Super Admin",
                "email": email,
                "password_hash": hash_password(settings.admin_password),
                "role_id": super_admin["_id"],
                "is_active": True,
                "created_at": datetime.now(timezone.utc),
                "last_login": None,
            }
            user["_id"] = db.users.insert_one(user).inserted_id
            write_audit(db, user, "account.bootstrap_created", "user", {"user_id": email})


def close_database() -> None:
    get_client().close()
    get_client.cache_clear()
