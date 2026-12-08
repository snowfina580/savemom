from datetime import datetime
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

Password = Annotated[str, StringConstraints(min_length=12, max_length=128)]
DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]


class RegisterRequest(BaseModel):
    name: DisplayName
    email: EmailStr
    password: Password


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserCreate(BaseModel):
    name: DisplayName
    email: EmailStr
    password: Password
    role_id: str | None = None
    is_active: bool = True


class UserUpdate(BaseModel):
    name: DisplayName | None = None
    email: EmailStr | None = None
    password: Password | None = None
    role_id: str | None = None
    is_active: bool | None = None


class RoleCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=50)]
    key: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=50, pattern=r"^[a-z][a-z0-9_-]*$")]
    description: str = Field(default="", max_length=240)
    permissions: list[str] = Field(default_factory=list)


class RoleUpdate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=50)] | None = None
    description: str | None = Field(default=None, max_length=240)
    permissions: list[str] | None = None


class PermissionCreate(BaseModel):
    key: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=80, pattern=r"^[a-z][a-z0-9:_-]*$")]
    description: str = Field(default="", max_length=240)


class ProfileUpdate(BaseModel):
    name: DisplayName | None = None
    current_password: str | None = Field(default=None, min_length=1, max_length=128)
    new_password: Password | None = None


class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    role_id: str | None = None
    role_name: str | None = None
    role_key: str | None = None
    is_active: bool
    created_at: datetime
    last_login: datetime | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict[str, Any]


class RoleResponse(BaseModel):
    id: str
    name: str
    key: str
    description: str
    permissions: list[str]
    is_system: bool


class AuditResponse(BaseModel):
    id: str
    actor_name: str
    actor_email: str
    action: str
    target: str
    created_at: datetime
    details: dict[str, Any] = Field(default_factory=dict)


class APIModel(BaseModel):
    model_config = ConfigDict(extra="forbid")
