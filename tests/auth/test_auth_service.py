"""Test service autentikasi dengan provider in-memory."""

from __future__ import annotations

import pytest

from backend.core.container import AppContainer


def login(container: AppContainer, email: str = "kepala@example.test", password: str = "secret123"):
    return container.auth.login({"email": email, "password": password, "remember": False})


def test_login_success_returns_safe_user(container):
    data = login(container)
    assert data["isDemo"] is False
    assert data["user"] == {
        "id": "user-kepala",
        "name": "Kepala Uji",
        "email": "kepala@example.test",
        "role": "Kepala SPPG",
        "unit": "TEST-01",
        "phone": "000",
    }
    assert "password" not in str(data).lower()
    assert "token" not in str(data).lower()
    assert container.sessions.current() is not None


def test_login_updates_last_login(container, repository):
    login(container)
    rows = repository.select("app_users", filters={"id": "user-kepala"})
    assert rows[0]["last_login"] is not None


def test_login_wrong_password(container):
    with pytest.raises(PermissionError):
        login(container, password="salah")


def test_login_inactive_account_rejected(container):
    with pytest.raises(PermissionError):
        login(container, email="nonaktif@example.test")


def test_login_requires_email_and_password(container):
    with pytest.raises(ValueError):
        container.auth.login({"email": "", "password": ""})
    with pytest.raises(ValueError):
        container.auth.login({"email": "kepala@example.test", "password": ""})


def test_get_session_without_login_is_none(container):
    assert container.auth.get_session() is None


def test_logout_clears_session(container):
    login(container)
    assert container.auth.logout() == {"loggedOut": True}
    assert container.auth.get_session() is None


def test_logout_is_idempotent(container):
    assert container.auth.logout() == {"loggedOut": True}


def test_reset_password_never_reveals_account_existence(container):
    known = container.auth.reset_password({"email": "kepala@example.test"})
    unknown = container.auth.reset_password({"email": "tidak-ada@example.test"})
    assert known == unknown
    assert "terdaftar" in known["message"]


def test_reset_password_requires_email(container):
    with pytest.raises(ValueError):
        container.auth.reset_password({"email": ""})


def test_change_password_requires_session(container):
    with pytest.raises(PermissionError):
        container.auth.change_password(
            {"currentPassword": "secret123", "newPassword": "baru12345"}
        )


def test_change_password_flow(container):
    login(container)
    result = container.auth.change_password(
        {"currentPassword": "secret123", "newPassword": "baru12345"}
    )
    assert result["updated"] is True
    assert "baru12345" not in result["message"]

    container.auth.logout()
    with pytest.raises(PermissionError):
        login(container, password="secret123")
    assert login(container, password="baru12345")["user"]["id"] == "user-kepala"


def test_change_password_validation(container):
    login(container)
    with pytest.raises(ValueError):
        container.auth.change_password(
            {"currentPassword": "secret123", "newPassword": "123"}
        )
    with pytest.raises(ValueError):
        container.auth.change_password(
            {"currentPassword": "secret123", "newPassword": "secret123"}
        )
    with pytest.raises(ValueError):
        container.auth.change_password(
            {"currentPassword": "", "newPassword": "baru12345"}
        )


def test_login_remember_extends_app_session_and_decouples_jwt_expiry(container):
    from datetime import datetime, timezone

    short_res = container.auth.login(
        {"email": "kepala@example.test", "password": "secret123", "remember": False}
    )
    short_exp = datetime.fromisoformat(short_res["expiresAt"])
    short_hours = (short_exp - datetime.now(timezone.utc)).total_seconds() / 3600
    assert 7.0 < short_hours <= 8.5

    container.auth.logout()
    long_res = container.auth.login(
        {"email": "kepala@example.test", "password": "secret123", "remember": True}
    )
    long_exp = datetime.fromisoformat(long_res["expiresAt"])
    long_hours = (long_exp - datetime.now(timezone.utc)).total_seconds() / 3600
    assert long_hours > 24.0


def test_supabase_provider_clears_token_on_inactive_profile():
    from types import SimpleNamespace

    from backend.auth.provider import SupabaseAuthProvider

    cleared: list[bool] = []
    signed_out: list[bool] = []

    class FakeAuthApi:
        def sign_in_with_password(self, _creds):
            return SimpleNamespace(
                user={"id": "u-pending", "email": "pending@example.test"},
                session={"access_token": "jwt-temp", "refresh_token": "ref", "expires_at": 9999999999},
            )

        def sign_out(self):
            signed_out.append(True)

    provider = SupabaseAuthProvider(
        client=SimpleNamespace(auth=FakeAuthApi()),
        profile_loader=lambda _uid, _tok=None: {
            "id": "u-pending",
            "email": "pending@example.test",
            "full_name": "Pending Uji",
            "role": "Pengawas Gizi",
            "status": "Menunggu Aktivasi",
        },
        clear_token_cb=lambda: cleared.append(True),
    )

    with pytest.raises(PermissionError, match="Menunggu Aktivasi"):
        provider.sign_in("pending@example.test", "secret123")

    assert len(signed_out) == 1
    assert len(cleared) == 1
