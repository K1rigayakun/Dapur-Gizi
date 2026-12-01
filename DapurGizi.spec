# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller spec untuk DapurGizi (Production Hardened).

Aturan keamanan:
- `.env` TIDAK pernah dibundel ke dalam EXE. Konfigurasi dibaca dari berkas
  `.env` di folder yang sama dengan `DapurGizi.exe` saat runtime.
- `SUPABASE_SERVICE_ROLE_KEY` / secret key ditolak keras oleh config.py.
- Sertifikat CA (`certifi`) disertakan agar koneksi HTTPS ke Supabase valid.
"""

from pathlib import Path
import base64
import json

from dotenv import dotenv_values
from PyInstaller.utils.hooks import collect_data_files, collect_submodules


def _build_standalone_runtime_config() -> str:
    """Generate sanitized public-only Supabase config for standalone EXE."""
    root = Path(SPECPATH)
    env_file = root / ".env"
    values = dotenv_values(env_file) if env_file.is_file() else {}

    for bad_key in ("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SERVICE_ROLE_KEY"):
        if str(values.get(bad_key) or "").strip():
            raise SystemExit(f"Build aborted: {bad_key} must never be present in .env.")

    url = str(values.get("SUPABASE_URL") or "").strip()
    anon_key = str(values.get("SUPABASE_ANON_KEY") or "").strip()
    if not url.startswith("https://") or not anon_key:
        raise SystemExit(
            "Build aborted: .env must define HTTPS SUPABASE_URL and publishable SUPABASE_ANON_KEY."
        )
    if anon_key.startswith("sb_" + "secret_"):
        raise SystemExit("Build aborted: SUPABASE_ANON_KEY cannot be a secret key.")
    if anon_key.count(".") == 2:
        try:
            pld = anon_key.split(".")[1]
            pld += "=" * (-len(pld) % 4)
            claims = json.loads(base64.urlsafe_b64decode(pld).decode("utf-8"))
            if str(claims.get("role") or "").lower() == "service_" + "role":
                raise SystemExit("Build aborted: service_role JWT disallowed.")
        except SystemExit:
            raise
        except Exception:
            pass

    build_dir = root / "build"
    build_dir.mkdir(parents=True, exist_ok=True)
    cfg_path = build_dir / "_runtime_config.json"
    cfg_path.write_text(
        json.dumps({"SUPABASE_URL": url, "SUPABASE_ANON_KEY": anon_key}, indent=2),
        encoding="utf-8",
    )
    return str(cfg_path)

hiddenimports = (
    collect_submodules("eel")
    + collect_submodules("bottle")
    + collect_submodules("gevent")
    + collect_submodules("geventwebsocket")
    + collect_submodules("backend")
    + collect_submodules("supabase")
    + collect_submodules("postgrest")
    + collect_submodules("supabase_auth")
    + collect_submodules("httpx")
    + collect_submodules("pydantic")
    + collect_submodules("jaraco")
    + [
        "dotenv",
        "certifi",
        "pkg_resources",
    ]
)

datas = [("web", "web"), (_build_standalone_runtime_config(), ".")] + collect_data_files("certifi")

a = Analysis(
    ["main.py"],
    pathex=[],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        "pytest",
        "tkinter",
        "torch",
        "torchvision",
        "torchaudio",
        "sklearn",
        "scipy",
        "numpy",
        "pandas",
        "matplotlib",
        "cv2",
        "PIL",
        "playwright",
        "IPython",
        "jupyter",
        "notebook",
        "sphinx",
        "pygments",
        "pip",
    ],
    noarchive=False,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="DapurGizi",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
)
