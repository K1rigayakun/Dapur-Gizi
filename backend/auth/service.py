"""Service autentikasi: orkestrasi provider, sesi, dan repository."""

from __future__ import annotations

import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any

from backend.auth.provider import AuthProvider
from backend.auth.session import Session, SessionStore
from backend.core.logging_setup import get_logger
from backend.database.repository import Repository, SupabaseRepository

log = get_logger()

GENERIC_RESET_MESSAGE = (
    "Jika email tersebut terdaftar, instruksi pemulihan kata sandi telah dikirim. "
    "Periksa kotak masuk email Anda."
)

MIN_PASSWORD_LENGTH = 6
MAX_FAILED_ATTEMPTS = 5
ATTEMPT_WINDOW_SECONDS = 300
LOCKOUT_SECONDS = 60


class AuthService:
    def __init__(
        self,
        provider: AuthProvider,
        sessions: SessionStore,
        repository: Repository,
    ) -> None:
        self._provider = provider
        self._sessions = sessions
        self._repository = repository
        self._lock = threading.RLock()
        self._failed_attempts: dict[str, list[float]] = {}
        self._locked_until: dict[str, float] = {}

    def _check_rate_limit(self, email: str) -> None:
        now = time.monotonic()
        with self._lock:
            locked_until = self._locked_until.get(email, 0.0)
            if now < locked_until:
                wait_sec = max(1, int(locked_until - now))
                raise PermissionError(
                    f"Terlalu banyak percobaan masuk gagal. Coba lagi dalam {wait_sec} detik."
                )

    def _record_failure(self, email: str) -> None:
        now = time.monotonic()
        with self._lock:
            recent = [
                ts for ts in self._failed_attempts.get(email, [])
                if now - ts <= ATTEMPT_WINDOW_SECONDS
            ]
            recent.append(now)
            self._failed_attempts[email] = recent
            if len(recent) >= MAX_FAILED_ATTEMPTS:
                self._locked_until[email] = now + LOCKOUT_SECONDS
                self._failed_attempts[email] = []

    def _clear_failures(self, email: str) -> None:
        with self._lock:
            self._failed_attempts.pop(email, None)
            self._locked_until.pop(email, None)

    def login(self, payload: dict[str, Any]) -> dict[str, Any]:
        email = str(payload.get("email") or "").strip().lower()
        password = str(payload.get("password") or "")
        remember = bool(payload.get("remember"))

        if not email or not password:
            raise ValueError("Email dan kata sandi wajib diisi.")

        self._check_rate_limit(email)
        try:
            result = self._provider.sign_in(email, password)
        except PermissionError:
            self._record_failure(email)
            raise
        self._clear_failures(email)
        self._repository.set_access_token(result.access_token)
        session = self._sessions.start(
            result.user,
            access_token=result.access_token,
            refresh_token=result.refresh_token,
            expires_at=None,
            token_expires_at=result.expires_at,
            remembered=remember,
        )

        # Catat waktu login terakhir; kegagalan audit tidak boleh menggagalkan login.
        try:
            if isinstance(self._repository, SupabaseRepository):
                self._repository.rpc("record_last_login")
            else:
                self._repository.update_where(
                    "app_users",
                    {"id": result.user.id},
                    {"last_login": datetime.now(timezone.utc).isoformat()},
                )
        except Exception as exc:  # noqa: BLE001 - audit bersifat best-effort
            log.warning("Gagal memperbarui last_login: %s", type(exc).__name__)

        data = session.to_api()
        data["isDemo"] = False
        return data

    def logout(self) -> dict[str, Any]:
        self._sessions.clear()
        self._provider.sign_out()
        self._repository.set_access_token(None)
        return {"loggedOut": True}

    def ensure_fresh_session(self) -> Session | None:
        session = self._sessions.current()
        if session is None:
            return None
        if (
            session.token_expires_at is not None
            and session.refresh_token
            and hasattr(self._provider, "refresh_session")
        ):
            now = datetime.now(timezone.utc)
            if now >= session.token_expires_at - timedelta(seconds=60):
                try:
                    refreshed = self._provider.refresh_session(session.refresh_token)
                    self._sessions.refresh_tokens(
                        refreshed.access_token,
                        refreshed.refresh_token,
                        token_expires_at=refreshed.expires_at,
                    )
                    self._repository.set_access_token(refreshed.access_token)
                except Exception as exc:  # noqa: BLE001
                    log.warning("Pembaruan sesi otomatis gagal: %s", type(exc).__name__)
                    if now >= session.token_expires_at:
                        self._sessions.clear()
                        self._repository.set_access_token(None)
                        return None
        return self._sessions.current()

    def get_session(self) -> dict[str, Any] | None:
        session = self.ensure_fresh_session()
        return session.to_api() if session else None

    def reset_password(self, payload: dict[str, Any]) -> dict[str, Any]:
        email = str(payload.get("email") or "").strip().lower()
        if not email:
            raise ValueError("Masukkan alamat email terdaftar.")
        if "@" not in email or email.startswith("@") or email.endswith("@"):
            raise ValueError("Format alamat email tidak valid.")

        try:
            self._provider.reset_password(email)
        except Exception as exc:  # noqa: BLE001 - jangan bocorkan keberadaan akun
            log.warning("Permintaan reset password gagal: %s", type(exc).__name__)

        return {"message": GENERIC_RESET_MESSAGE}

    def change_password(self, payload: dict[str, Any]) -> dict[str, Any]:
        session = self._sessions.require()
        current_password = str(payload.get("currentPassword") or "")
        new_password = str(payload.get("newPassword") or "")

        if not current_password:
            raise ValueError("Kata sandi saat ini wajib diisi.")
        if len(new_password) < MIN_PASSWORD_LENGTH:
            raise ValueError(
                f"Kata sandi baru minimal {MIN_PASSWORD_LENGTH} karakter."
            )
        if new_password == current_password:
            raise ValueError("Kata sandi baru harus berbeda dari kata sandi saat ini.")

        result = self._provider.change_password(
            session.user.email, current_password, new_password
        )
        if result.access_token:
            self._sessions.refresh_tokens(result.access_token, result.refresh_token)
            self._repository.set_access_token(result.access_token)

        return {
            "updated": True,
            "message": "Kata sandi berhasil diperbarui. Gunakan kata sandi baru pada login berikutnya.",
        }
