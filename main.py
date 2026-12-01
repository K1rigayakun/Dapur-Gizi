"""DapurGizi Application Entrypoint.

Eel desktop shell for the DapurGizi SPPG Management System.
Semua handler domain didaftarkan oleh ``backend.handlers.register_all()``.
"""

from __future__ import annotations

import ctypes
import os
import socket
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import bottle
import eel

from backend import create_response
from backend.core.config import load_settings
from backend.core.errors import ConfigError
from backend.core.logging_setup import get_logger
from backend.handlers import register_all

APP_VERSION = "1.0.0"
_DEFAULT_EEL_MODE = object()
_LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}


def get_resource_path(relative_path: str) -> str:
    """Resolve resource path for both development and PyInstaller bundle."""
    base_path = getattr(sys, "_MEIPASS", os.path.abspath(os.path.dirname(__file__)))
    return str(Path(base_path) / relative_path)


def _show_fatal_dialog(title: str, message: str) -> None:
    """Display native Windows dialog when running windowed EXE without console."""
    if sys.platform == "win32" and getattr(sys, "frozen", False):
        try:
            ctypes.windll.user32.MessageBoxW(0, message, title, 0x10)
        except Exception:
            pass


def _pick_free_port(host: str) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind((host, 0))
        return int(sock.getsockname()[1])


def _resolve_browser_mode() -> str:
    try:
        modules = getattr(eel.browsers, "_browser_modules", {})
        if "chrome" in modules and modules["chrome"].find_path():
            return "chrome"
        if "edge" in modules and modules["edge"].find_path():
            return "edge"
    except Exception:
        pass
    return "default"


def _build_secure_bottle_app(bound_port: int) -> bottle.Bottle:
    """Create Bottle instance with CSWSH origin checks and strict security headers."""
    app = bottle.Bottle()

    @app.hook("before_request")
    def _enforce_local_origin() -> None:
        host_header = (bottle.request.headers.get("Host") or "").strip().lower()
        if host_header:
            host_only = host_header.split(":", 1)[0].strip("[]")
            if host_only not in _LOCAL_HOSTS:
                bottle.abort(403, "Forbidden host.")

        origin = (bottle.request.headers.get("Origin") or "").strip()
        if origin:
            parsed = urlparse(origin)
            origin_host = (parsed.hostname or "").lower()
            origin_port = parsed.port
            if (
                parsed.scheme not in {"http", "https"}
                or origin_host not in _LOCAL_HOSTS
                or (origin_port is not None and origin_port != bound_port)
            ):
                bottle.abort(403, "Forbidden origin.")

    @app.hook("after_request")
    def _apply_security_headers() -> None:
        resp = bottle.response
        resp.set_header("X-Content-Type-Options", "nosniff")
        resp.set_header("X-Frame-Options", "DENY")
        resp.set_header("Referrer-Policy", "no-referrer")
        resp.set_header("Cache-Control", "no-store, no-cache, must-revalidate")
        resp.set_header(
            "Content-Security-Policy",
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; "
            "font-src 'self'; "
            f"connect-src 'self' ws://127.0.0.1:{bound_port} ws://localhost:{bound_port}; "
            "object-src 'none'; "
            "base-uri 'self'; "
            "frame-ancestors 'none';",
        )

    return app


@eel.expose
def get_app_status() -> dict[str, Any]:
    """Return minimal application shell readiness status."""
    settings = load_settings()
    frozen = bool(getattr(sys, "frozen", False))
    configured = bool(settings.supabase_url and settings.supabase_anon_key)
    return create_response(
        success=True,
        data={
            "app_name": "DapurGizi",
            "app_version": APP_VERSION,
            "status": "ready",
            "environment": settings.app_env,
            "frozen": frozen,
            "supabaseConfigured": configured,
            "productionLocked": bool(frozen or configured),
        },
        error=None,
    )


def start_app(
    *,
    mode: Any = _DEFAULT_EEL_MODE,
    host: str | None = None,
    port: int | None = None,
    block: bool = True,
) -> None:
    frozen = bool(getattr(sys, "frozen", False))
    try:
        settings = load_settings()
    except ConfigError as exc:
        _show_fatal_dialog("DapurGizi — Kesalahan Konfigurasi", str(exc))
        raise SystemExit(str(exc)) from exc

    log = get_logger()
    log.info(
        "Memulai DapurGizi %s (env=%s, frozen=%s)",
        APP_VERSION,
        settings.app_env,
        frozen,
    )

    register_all()
    log.info("Handler Eel terdaftar: %d", len(eel._exposed_functions))

    if not (settings.supabase_url and settings.supabase_anon_key):
        message = (
            "SUPABASE_URL dan SUPABASE_ANON_KEY wajib diisi. "
            "Letakkan berkas .env di folder yang sama dengan DapurGizi.exe "
            "(jangan dibundel ke dalam executable)."
            if frozen
            else (
                "SUPABASE_URL / SUPABASE_ANON_KEY belum diisi. "
                "Salin .env.example menjadi .env di akar proyek."
            )
        )
        log.error(message)
        if frozen:
            _show_fatal_dialog("DapurGizi — Konfigurasi Supabase Diperlukan", message)
            raise SystemExit(message)

    bind_host = host or settings.app_host
    if frozen and bind_host not in _LOCAL_HOSTS:
        log.warning("Host %s ditolak pada paket EXE. Dipaksa ke 127.0.0.1.", bind_host)
        bind_host = "127.0.0.1"

    bind_port = (
        _pick_free_port(bind_host if bind_host in {"127.0.0.1", "localhost"} else "127.0.0.1")
        if (frozen and port is None)
        else (settings.app_port if port is None else port)
    )
    if bind_port == 0:
        bind_port = _pick_free_port("127.0.0.1")

    chosen_mode = _resolve_browser_mode() if mode is _DEFAULT_EEL_MODE else mode

    eel.init(get_resource_path("web"))
    secure_app = _build_secure_bottle_app(bind_port)
    start_kwargs: dict[str, Any] = {
        "host": bind_host,
        "port": bind_port,
        "size": (settings.window_width, settings.window_height),
        "block": block,
        "app": secure_app,
        "mode": chosen_mode,
    }

    eel.start("index.html", **start_kwargs)


if __name__ == "__main__":
    start_app()
