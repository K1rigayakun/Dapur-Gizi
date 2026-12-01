"""Tests for DapurGizi security hardening (config, auth rate-limit, Eel HTTP/WS, adapters)."""

from __future__ import annotations

import base64
import json
from types import SimpleNamespace

import pytest

from backend.core.config import load_settings
from backend.core.errors import ConfigError
from backend.database.domain_adapters import FoodCompositionRepositoryAdapter
from backend.database.repository import SupabaseRepository
from backend.services.dashboard import DashboardService
from main import _build_secure_bottle_app


def _fake_jwt(role: str) -> str:
    hdr = base64.urlsafe_b64encode(b'{"alg":"HS256","typ":"JWT"}').decode().rstrip("=")
    pld = (
        base64.urlsafe_b64encode(json.dumps({"role": role}).encode())
        .decode()
        .rstrip("=")
    )
    return f"{hdr}.{pld}.sig"


def test_rejects_privileged_env_vars():
    with pytest.raises(ConfigError):
        load_settings(
            {
                "SUPABASE_URL": "https://abc.supabase.co",
                "SUPABASE_ANON_KEY": "sb_publishable_ok",
                "SUPABASE_SERVICE_ROLE_KEY": "anything",
            }
        )
    with pytest.raises(ConfigError):
        load_settings(
            {
                "SUPABASE_URL": "https://abc.supabase.co",
                "SUPABASE_ANON_KEY": "sb_publishable_ok",
                "SUPABASE_SECRET_KEY": "sb_secret_bad",
            }
        )


def test_rejects_secret_or_service_role_in_anon_key():
    with pytest.raises(ConfigError):
        load_settings(
            {
                "SUPABASE_URL": "https://abc.supabase.co",
                "SUPABASE_ANON_KEY": "sb_secret_123456",
            }
        )
    with pytest.raises(ConfigError):
        load_settings(
            {
                "SUPABASE_URL": "https://abc.supabase.co",
                "SUPABASE_ANON_KEY": _fake_jwt("service_role"),
            }
        )


def test_requires_https_supabase_url_outside_test():
    with pytest.raises(ConfigError):
        load_settings(
            {
                "APP_ENV": "production",
                "SUPABASE_URL": "http://abc.supabase.co",
                "SUPABASE_ANON_KEY": "sb_publishable_ok",
            }
        )


def test_auth_rate_limit_locks_after_repeated_failures(container):
    for _ in range(5):
        with pytest.raises(PermissionError):
            container.auth.login(
                {"email": "kepala@example.test", "password": "wrong-password"}
            )
    with pytest.raises(PermissionError, match="Terlalu banyak percobaan"):
        container.auth.login(
            {"email": "kepala@example.test", "password": "secret123"}
        )


def test_food_composition_adapter_supabase_mode_without_python_fallback():
    class FakeQuery:
        def __init__(self, rows):
            self._rows = rows

        def select(self, *_a, **_kw):
            return self

        def eq(self, col, val):
            self._rows = [r for r in self._rows if str(r.get(col)) == str(val)]
            return self

        def order(self, *_a, **_kw):
            return self

        def limit(self, n):
            self._rows = self._rows[:n]
            return self

        def execute(self):
            return SimpleNamespace(data=list(self._rows), count=len(self._rows))

    rows = [
        {
            "id": "00000000-0000-4000-8000-000000000001",
            "reference_code": "TKPI-A001",
            "food_name": "Beras giling medium",
            "aliases": ["beras medium", "nasi"],
            "edition": "Kemenkes RI 2019",
            "source_reference": "Tabel Komposisi Pangan Indonesia (TKPI)",
            "energy_kcal_per_100g": 360.0,
            "protein_g_per_100g": 6.8,
            "carbs_g_per_100g": 78.9,
            "fat_g_per_100g": 0.7,
            "edible_portion_pct": 100.0,
        }
    ]
    fake_client = SimpleNamespace(
        table=lambda _t: FakeQuery(list(rows)),
        postgrest=SimpleNamespace(headers={}, auth=lambda _t: None),
    )
    adapter = FoodCompositionRepositoryAdapter(SupabaseRepository(fake_client))
    assert adapter._tkpi_fallback is None
    assert adapter.get_by_code("TKPI-A001")["name"] == "Beras giling medium"
    assert adapter.search_by_name("beras medium")["is_verified"] is True
    assert adapter.search_by_name("bahan-tidak-ada") is None
    assert len(adapter.list_all()) == 1


def test_dashboard_uses_rpc_for_supabase_beneficiary_counts():
    class FakeSupabaseClient:
        def table(self, _name):
            class EmptyQ:
                def select(self, *_a, **_kw):
                    return self

                def eq(self, *_a, **_kw):
                    return self

                def order(self, *_a, **_kw):
                    return self

                def limit(self, *_a, **_kw):
                    return self

                def execute(self):
                    return SimpleNamespace(data=[], count=0)

            return EmptyQ()

        def rpc(self, name, _params):
            assert name == "dashboard_beneficiary_counts"
            return SimpleNamespace(
                execute=lambda: SimpleNamespace(
                    data={"activeCount": 6, "totalCount": 7}
                )
            )

    svc = DashboardService(SupabaseRepository(FakeSupabaseClient()))
    summary = svc.get_summary({"date": "2026-11-27"})
    assert summary["kpis"]["activeBeneficiaries"] == 6
    assert summary["kpis"]["totalRegisteredBeneficiaries"] == 7


def test_secure_bottle_app_rejects_foreign_origin_and_sets_headers():
    app = _build_secure_bottle_app(8123)

    @app.get("/ping")
    def _ping():
        return "ok"

    # Simulate valid local request
    env_ok = {
        "REQUEST_METHOD": "GET",
        "PATH_INFO": "/ping",
        "HTTP_HOST": "127.0.0.1:8123",
        "HTTP_ORIGIN": "http://127.0.0.1:8123",
        "wsgi.url_scheme": "http",
    }
    captured = {}

    def start_response(status, headers, exc_info=None):
        captured["status"] = status
        captured["headers"] = dict(headers)

    app(env_ok, start_response)
    assert captured["status"].startswith("200")
    assert captured["headers"].get("X-Frame-Options") == "DENY"
    assert captured["headers"].get("X-Content-Type-Options") == "nosniff"
    assert "default-src 'self'" in captured["headers"].get("Content-Security-Policy", "")

    # Simulate Cross-Site WebSocket Hijacking / foreign Origin
    env_evil = {
        "REQUEST_METHOD": "GET",
        "PATH_INFO": "/ping",
        "HTTP_HOST": "127.0.0.1:8123",
        "HTTP_ORIGIN": "https://evil.example.com",
        "wsgi.url_scheme": "http",
    }
    captured_evil = {}
    app(env_evil, lambda s, h, e=None: captured_evil.update({"status": s}))
    assert captured_evil["status"].startswith("403")


def test_frozen_bundled_public_config_loads_and_still_rejects_secrets(tmp_path, monkeypatch):
    import sys

    (tmp_path / "_runtime_config.json").write_text(
        json.dumps(
            {
                "SUPABASE_URL": "https://abc.supabase.co",
                "SUPABASE_ANON_KEY": "sb_publishable_safe_key",
                "SUPABASE_SERVICE_ROLE_KEY": "should_be_ignored",
            }
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setattr(sys, "_MEIPASS", str(tmp_path), raising=False)
    monkeypatch.delenv("APP_ENV", raising=False)
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_ANON_KEY", raising=False)

    s = load_settings()
    assert s.app_env == "production"
    assert s.app_host == "127.0.0.1"
    assert s.require_supabase() == ("https://abc.supabase.co", "sb_publishable_safe_key")

    # Bundled secret key must still be rejected by load_settings
    (tmp_path / "_runtime_config.json").write_text(
        json.dumps(
            {
                "SUPABASE_URL": "https://abc.supabase.co",
                "SUPABASE_ANON_KEY": "sb_secret_forbidden",
            }
        ),
        encoding="utf-8",
    )
    with pytest.raises(ConfigError):
        load_settings()
