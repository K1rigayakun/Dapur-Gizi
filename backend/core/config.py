"""Pembacaan konfigurasi aplikasi dari environment variable (.env)."""

import base64
import json
import os
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Mapping
from urllib.parse import urlparse

from dotenv import load_dotenv

from backend.core.errors import ConfigError

# Nama variabel dilarang di aplikasi desktop. Disusun terpisah agar tidak
# pernah menjadi nilai rahasia yang ikut terpaket di EXE.
_PRIVILEGED_VARS = (
    "SUPABASE_" + "SERVICE_" + "ROLE_KEY",
    "SUPABASE_" + "SECRET_KEY",
    "SERVICE_" + "ROLE_KEY",
)

VALID_ENVS = {"development", "test", "production"}
DEFAULT_TIMEZONE = "Asia/Jakarta"


def _clean(value: str | None) -> str | None:
    """Anggap nilai kosong atau placeholder bawaan .env.example sebagai 'belum diisi'."""
    if value is None:
        return None
    value = value.strip()
    if not value or "your-" in value:
        return None
    return value


@dataclass(frozen=True)
class Settings:
    app_env: str
    app_host: str
    app_port: int
    window_width: int
    window_height: int
    supabase_url: str | None
    supabase_anon_key: str | None
    timezone: str = DEFAULT_TIMEZONE
    session_ttl_hours: int = 8
    remember_session_ttl_hours: int = 168

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def is_test(self) -> bool:
        return self.app_env == "test"

    def require_supabase(self) -> tuple[str, str]:
        """Kembalikan (url, key) atau lempar ConfigError bila belum diisi."""
        missing = []
        if not self.supabase_url:
            missing.append("SUPABASE_URL")
        if not self.supabase_anon_key:
            missing.append("SUPABASE_ANON_KEY")
        if missing:
            raise ConfigError(
                "Konfigurasi Supabase belum lengkap: " + ", ".join(missing)
                + ". Isi file .env (lihat .env.example)."
            )
        return self.supabase_url, self.supabase_anon_key


def _positive_int(environ: Mapping[str, str], name: str, default: int) -> int:
    try:
        value = int(environ.get(name, str(default)))
    except (TypeError, ValueError) as exc:
        raise ConfigError(f"{name} harus berupa angka.") from exc
    if value <= 0:
        raise ConfigError(f"{name} harus lebih besar dari nol.")
    return value


def dotenv_path() -> Path:
    """Lokasi `.env` di luar paket EXE.

    PyInstaller mengekstrak aset ke folder sementara. Berkas rahasia tidak
    boleh ikut ke sana. Saat aplikasi dibekukan, `.env` hanya dibaca dari
    folder yang sama dengan `DapurGizi.exe`.
    """
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent / ".env"
    return Path(__file__).resolve().parents[2] / ".env"


def _reject_privileged_key(environ: Mapping[str, str]) -> None:
    for var_name in _PRIVILEGED_VARS:
        if _clean(environ.get(var_name)):
            raise ConfigError(
                "Aplikasi desktop menolak kunci administratif database. "
                "Hapus variabel tersebut dari environment dan dari berkas .env "
                "di samping executable. Pakai hanya URL proyek dan publishable/anon key."
            )

    anon_key = _clean(environ.get("SUPABASE_ANON_KEY"))
    if anon_key:
        if anon_key.startswith("sb_" + "secret_"):
            raise ConfigError(
                "SUPABASE_ANON_KEY tidak boleh diisi secret key. Gunakan publishable/anon key."
            )
        if anon_key.count(".") == 2:
            try:
                payload_b64 = anon_key.split(".")[1]
                payload_b64 += "=" * (-len(payload_b64) % 4)
                claims = json.loads(base64.urlsafe_b64decode(payload_b64).decode("utf-8"))
                if str(claims.get("role") or "").lower() == "service_" + "role":
                    raise ConfigError(
                        "SUPABASE_ANON_KEY berisi token administratif yang dilarang di aplikasi desktop."
                    )
            except ConfigError:
                raise
            except Exception:
                pass


def _validate_supabase_url(url: str | None, *, app_env: str) -> str | None:
    if not url:
        return None
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https":
        is_local = host in {"127.0.0.1", "localhost", "::1"}
        if app_env != "test" and not is_local:
            raise ConfigError("SUPABASE_URL wajib menggunakan protokol HTTPS.")
    if not parsed.netloc:
        raise ConfigError("Format SUPABASE_URL tidak valid.")
    return url


def _load_bundled_frozen_public_config() -> dict[str, str]:
    """Muat URL & publishable key non-rahasia yang dibundel di EXE standalone."""
    if not getattr(sys, "frozen", False):
        return {}
    meipass = getattr(sys, "_MEIPASS", None)
    if not meipass:
        return {}
    cfg_file = Path(meipass) / "_runtime_config.json"
    if not cfg_file.is_file():
        return {}
    try:
        raw = json.loads(cfg_file.read_text(encoding="utf-8"))
    except Exception:
        return {}
    if not isinstance(raw, dict):
        return {}
    allowed: dict[str, str] = {}
    for key in ("SUPABASE_URL", "SUPABASE_ANON_KEY"):
        val = raw.get(key)
        if isinstance(val, str) and val.strip():
            allowed[key] = val.strip()
    return allowed


def load_settings(environ: Mapping[str, str] | None = None) -> Settings:
    """Muat pengaturan. Parameter `environ` dipakai tes agar tidak menyentuh .env asli."""
    frozen = bool(getattr(sys, "frozen", False))
    if environ is None:
        path = dotenv_path()
        if path.is_file():
            load_dotenv(path, override=False)
        merged_env = dict(os.environ)
        for key, val in _load_bundled_frozen_public_config().items():
            if not _clean(merged_env.get(key)):
                merged_env[key] = val
        environ = merged_env

    _reject_privileged_key(environ)

    default_env = "production" if frozen else "development"
    app_env = environ.get("APP_ENV", default_env).strip().lower()
    if app_env not in VALID_ENVS:
        raise ConfigError(
            f"APP_ENV '{app_env}' tidak valid. Pilih salah satu: {', '.join(sorted(VALID_ENVS))}."
        )
    if frozen and app_env == "test":
        raise ConfigError("APP_ENV='test' tidak diizinkan pada paket executable.")

    supabase_url = _validate_supabase_url(
        _clean(environ.get("SUPABASE_URL")), app_env=app_env
    )

    return Settings(
        app_env=app_env,
        app_host=environ.get("APP_HOST", "127.0.0.1" if frozen else "localhost"),
        app_port=_positive_int(environ, "APP_PORT", 8000),
        window_width=_positive_int(environ, "APP_WINDOW_WIDTH", 1280),
        window_height=_positive_int(environ, "APP_WINDOW_HEIGHT", 800),
        supabase_url=supabase_url,
        supabase_anon_key=_clean(environ.get("SUPABASE_ANON_KEY")),
        timezone=_clean(environ.get("APP_TIMEZONE")) or DEFAULT_TIMEZONE,
        session_ttl_hours=_positive_int(environ, "SESSION_TTL_HOURS", 8),
        remember_session_ttl_hours=_positive_int(
            environ, "REMEMBER_SESSION_TTL_HOURS", 168
        ),
    )
