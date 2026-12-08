import os
import unittest
from unittest.mock import patch

from jose import JWTError
from fastapi import HTTPException

from app.config import get_settings
from app.dependencies import require_permissions
from app.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    token_digest,
    verify_password,
)


class SecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.environment = patch.dict(
            os.environ,
            {
                "MONGODB_URI": "mongodb://localhost:27017",
                "JWT_SECRET": "test-secret-with-more-than-thirty-two-characters",
            },
        )
        cls.environment.start()
        get_settings.cache_clear()

    @classmethod
    def tearDownClass(cls) -> None:
        get_settings.cache_clear()
        cls.environment.stop()

    def test_password_hash_verifies_without_storing_plaintext(self) -> None:
        password = "a-very-long-test-password"
        password_hash = hash_password(password)

        self.assertNotEqual(password, password_hash)
        self.assertTrue(verify_password(password, password_hash))
        self.assertFalse(verify_password("incorrect-password", password_hash))

    def test_access_token_has_the_expected_type_and_subject(self) -> None:
        token = create_access_token("0123456789abcdef01234567")

        claims = decode_token(token, "access")

        self.assertEqual(claims["sub"], "0123456789abcdef01234567")
        self.assertEqual(claims["type"], "access")

    def test_refresh_tokens_are_distinct_and_digest_is_stable(self) -> None:
        first, _ = create_refresh_token("0123456789abcdef01234567")
        second, _ = create_refresh_token("0123456789abcdef01234567")

        self.assertNotEqual(first, second)
        self.assertEqual(token_digest(first), token_digest(first))
        self.assertNotEqual(token_digest(first), token_digest(second))

    def test_token_type_mismatch_is_rejected(self) -> None:
        token, _ = create_refresh_token("0123456789abcdef01234567")

        with self.assertRaises(JWTError):
            decode_token(token, "access")

    def test_permission_check_requires_every_requested_permission(self) -> None:
        check = require_permissions("users:read", "users:update")
        allowed_user = {"role": {"key": "admin", "permissions": ["users:read", "users:update"]}}
        denied_user = {"role": {"key": "admin", "permissions": ["users:read"]}}

        self.assertIs(check(user=allowed_user), allowed_user)
        with self.assertRaises(HTTPException) as error:
            check(user=denied_user)
        self.assertEqual(error.exception.status_code, 403)

    def test_super_admin_permission_check_is_not_limited_by_role_list(self) -> None:
        user = {"role": {"key": "super_admin", "permissions": []}}

        self.assertIs(require_permissions("audit:read", "users:delete")(user=user), user)


if __name__ == "__main__":
    unittest.main()
