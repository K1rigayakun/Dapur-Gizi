"""DapurGizi — Food Safety, Hygiene, SLHS & Food Waste Service (Module H).

Aligns with INTEGRATION.md, web/js/pages/food-safety.js, and
migrations/001_initial_schema.sql.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List, Optional, Protocol

VALID_INCIDENT_SEVERITIES: tuple[str, ...] = ("Rendah", "Sedang", "Tinggi", "Kritis")
VALID_INCIDENT_STATUSES: tuple[str, ...] = ("Investigasi", "Terselesaikan", "Ditutup")


class FoodSafetyRepositoryProtocol(Protocol):
    """Repository contract required by FoodSafetyService."""

    def get_checklist(self, date: str) -> Optional[Dict[str, Any]]: ...

    def save_checklist(self, date: str, payload: Dict[str, Any]) -> Dict[str, Any]: ...

    def list_slhs(self, filters: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]: ...

    def insert_incident(self, record: Dict[str, Any]) -> Dict[str, Any]: ...

    def list_incidents(self) -> List[Dict[str, Any]]: ...

    def insert_food_waste(self, record: Dict[str, Any]) -> Dict[str, Any]: ...

    def list_food_waste(self) -> List[Dict[str, Any]]: ...


class InMemoryFoodSafetyRepository:
    """In-memory repository for unit testing and offline execution."""

    def __init__(
        self,
        *,
        checklists: Optional[Dict[str, Dict[str, Any]]] = None,
        slhs: Optional[List[Dict[str, Any]]] = None,
        incidents: Optional[List[Dict[str, Any]]] = None,
        food_waste: Optional[List[Dict[str, Any]]] = None,
    ) -> None:
        self._checklists: Dict[str, Dict[str, Any]] = {
            k: dict(v) for k, v in (checklists or {}).items()
        }
        self._slhs: List[Dict[str, Any]] = [dict(r) for r in (slhs or [])]
        self._incidents: List[Dict[str, Any]] = [dict(r) for r in (incidents or [])]
        self._food_waste: List[Dict[str, Any]] = [dict(r) for r in (food_waste or [])]

    def get_checklist(self, date: str) -> Optional[Dict[str, Any]]:
        if date and date in self._checklists:
            return dict(self._checklists[date])
        if not date and self._checklists:
            latest_key = sorted(self._checklists.keys())[-1]
            return dict(self._checklists[latest_key])
        return None

    def save_checklist(self, date: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        stored = dict(payload)
        self._checklists[date] = stored
        return dict(stored)

    def list_slhs(self, filters: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        return [dict(r) for r in self._slhs]

    def insert_incident(self, record: Dict[str, Any]) -> Dict[str, Any]:
        stored = dict(record)
        self._incidents.insert(0, stored)
        return dict(stored)

    def list_incidents(self) -> List[Dict[str, Any]]:
        return [dict(r) for r in self._incidents]

    def insert_food_waste(self, record: Dict[str, Any]) -> Dict[str, Any]:
        stored = dict(record)
        self._food_waste.insert(0, stored)
        return dict(stored)

    def list_food_waste(self) -> List[Dict[str, Any]]:
        return [dict(r) for r in self._food_waste]


class FoodSafetyService:
    """Domain service managing daily hygiene checklists, SLHS, incidents, and waste."""

    DEFAULT_ITEMS: List[Dict[str, Any]] = [
        {
            "id": "HYG-01",
            "area": "Personel Penjamah Makanan",
            "parameter": "Penggunaan APD lengkap (celemek bersih, hairnet, masker, sarung tangan food-grade)",
            "checked": False,
            "notes": "",
        },
        {
            "id": "HYG-02",
            "area": "Penerimaan Bahan Baku",
            "parameter": "Suhu penyimpanan bahan dingin sesuai standar (< 5 C) dan kesegaran terjaga",
            "checked": False,
            "notes": "",
        },
        {
            "id": "HYG-03",
            "area": "Pengolahan Termal",
            "parameter": "Verifikasi suhu inti pemasakan protein hewani mencapai minimal 75 C",
            "checked": False,
            "notes": "",
        },
        {
            "id": "HYG-04",
            "area": "Penyimpanan Sampel Makanan",
            "parameter": "Pengambilan sampel arsip (food bank) setiap menu selama 2x24 jam",
            "checked": False,
            "notes": "",
        },
        {
            "id": "HYG-05",
            "area": "Armada & Boks Distribusi",
            "parameter": "Desinfeksi boks termal dan sanitasi peralatan sebelum keberangkatan",
            "checked": False,
            "notes": "",
        },
    ]

    def __init__(self, repository: FoodSafetyRepositoryProtocol) -> None:
        self.repository = repository

    def _default_checklist(self, date_str: str) -> Dict[str, Any]:
        return {
            "date": date_str,
            "inspectorName": "",
            "lastUpdated": None,
            "scorePercent": 0.0,
            "status": "Belum Diperiksa",
            "items": [dict(item) for item in self.DEFAULT_ITEMS],
            "history": [],
        }

    @staticmethod
    def _compute_score(items: List[Dict[str, Any]]) -> tuple[float, str]:
        if not items:
            return 100.0, "Memenuhi Syarat"
        checked_count = sum(1 for item in items if bool(item.get("checked")))
        score = round((checked_count / len(items)) * 100, 2)
        status = "Memenuhi Syarat" if checked_count == len(items) else "Perlu Verifikasi"
        return score, status

    @staticmethod
    def _normalize_item(raw: Dict[str, Any], idx: int) -> Dict[str, Any]:
        item_code = str(raw.get("id") or raw.get("itemCode") or f"HYG-{idx:02d}").strip()
        area = str(raw.get("area") or raw.get("label") or "Area Dapur").strip()
        parameter = str(raw.get("parameter") or raw.get("label") or area).strip()
        return {
            "id": item_code,
            "area": area,
            "parameter": parameter,
            "checked": bool(raw.get("checked", False)),
            "notes": str(raw.get("notes") or "").strip(),
        }

    def get_checklist(self, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        req = payload or {}
        date_str = str(req.get("date") or "").strip()
        if date_str:
            try:
                datetime.strptime(date_str, "%Y-%m-%d")
            except ValueError as exc:
                raise ValueError("Format tanggal checklist tidak valid (gunakan YYYY-MM-DD).") from exc
        checklist = self.repository.get_checklist(date_str)
        if checklist is None:
            effective_date = date_str or datetime.now().strftime("%Y-%m-%d")
            checklist = self._default_checklist(effective_date)
        else:
            norm_items = [
                self._normalize_item(it, i)
                for i, it in enumerate(checklist.get("items") or [], start=1)
            ]
            checklist = dict(checklist)
            checklist["items"] = norm_items
            if "scorePercent" not in checklist:
                score, status = self._compute_score(norm_items)
                checklist["scorePercent"] = score
                checklist.setdefault("status", status)
            checklist.setdefault("history", [])

        slhs_items = self.list_slhs(req)["items"]
        incidents = self.repository.list_incidents()
        food_waste = self.repository.list_food_waste()

        return {
            "checklist": checklist,
            "slhsCertificates": slhs_items,
            "incidents": incidents,
            "foodWaste": food_waste,
        }

    def save_checklist(self, payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        if not payload or not isinstance(payload, dict):
            raise ValueError("Payload checklist higienitas tidak boleh kosong.")

        # Mode 1: Single item toggle from frontend ({ itemId, checked, notes? })
        if "itemId" in payload and not isinstance(payload.get("items"), list):
            item_id = str(payload.get("itemId") or "").strip()
            if not item_id:
                raise ValueError("ID item checklist wajib diisi.")

            date_str = str(payload.get("date") or "").strip()
            if date_str:
                try:
                    datetime.strptime(date_str, "%Y-%m-%d")
                except ValueError as exc:
                    raise ValueError("Format tanggal pemeriksaan tidak valid (gunakan YYYY-MM-DD).") from exc
            existing = self.repository.get_checklist(date_str)
            if existing is None:
                effective_date = date_str or datetime.now().strftime("%Y-%m-%d")
                existing = self._default_checklist(effective_date)
            else:
                effective_date = str(existing.get("date") or date_str or datetime.now().strftime("%Y-%m-%d"))

            items = [
                self._normalize_item(it, i)
                for i, it in enumerate(existing.get("items") or [], start=1)
            ]
            matched = False
            for item in items:
                if item["id"] == item_id:
                    item["checked"] = bool(payload.get("checked"))
                    if "notes" in payload and payload["notes"] is not None:
                        item["notes"] = str(payload["notes"]).strip()
                    matched = True
                    break

            if not matched:
                raise LookupError(f"Item checklist '{item_id}' tidak ditemukan.")

            inspector = str(
                payload.get("inspectorName")
                or existing.get("inspectorName")
                or "Petugas Sanitasi SPPG"
            ).strip()
            score, status = self._compute_score(items)
            record = {
                "date": effective_date,
                "inspectorName": inspector,
                "lastUpdated": datetime.now().isoformat(timespec="seconds"),
                "scorePercent": score,
                "status": status,
                "items": items,
                "notes": str(payload.get("notes") or existing.get("notes") or "").strip(),
                "history": list(existing.get("history") or []),
            }
            return self.repository.save_checklist(effective_date, record)

        # Mode 2: Full checklist submission ({ date, inspectorName, items: [...] })
        date_str = str(payload.get("date") or "").strip()
        if not date_str:
            raise ValueError("Tanggal pemeriksaan wajib diisi.")
        try:
            datetime.strptime(date_str, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("Format tanggal pemeriksaan tidak valid (gunakan YYYY-MM-DD).") from exc

        inspector = str(payload.get("inspectorName") or "").strip()
        if not inspector:
            raise ValueError("Identitas pemeriksa wajib diisi.")

        raw_items = payload.get("items")
        if not raw_items or not isinstance(raw_items, list):
            raise ValueError("Item checklist tidak boleh kosong.")

        items = [
            self._normalize_item(it, idx)
            for idx, it in enumerate(raw_items, start=1)
            if isinstance(it, dict)
        ]
        if not items:
            raise ValueError("Item checklist harus berisi objek pemeriksaan yang valid.")

        score, status = self._compute_score(items)
        existing = self.repository.get_checklist(date_str)
        record = {
            "date": date_str,
            "inspectorName": inspector,
            "lastUpdated": datetime.now().isoformat(timespec="seconds"),
            "scorePercent": score,
            "status": status,
            "items": items,
            "notes": str(payload.get("notes") or "").strip(),
            "history": list((existing or {}).get("history") or []),
        }
        return self.repository.save_checklist(date_str, record)

    def list_slhs(self, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        records = self.repository.list_slhs(payload or {})
        normalized: List[Dict[str, Any]] = []
        for rec in records:
            item = dict(rec)
            cert_num = str(item.get("certificateNumber") or "").strip()
            doc_ref = str(
                item.get("sourceReference") or item.get("documentRef") or item.get("documentName") or ""
            ).strip()
            if not cert_num or not doc_ref:
                item["status"] = "Belum Terverifikasi"
            else:
                item.setdefault("status", "Aktif")
            normalized.append(item)
        return {"items": normalized}

    def create_incident(self, payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        if not payload or not isinstance(payload, dict):
            raise ValueError("Payload laporan insiden tidak boleh kosong.")

        title = str(payload.get("title") or "").strip()
        location = str(payload.get("location") or "").strip()
        severity = str(payload.get("severity") or "").strip()
        action_taken = str(payload.get("actionTaken") or "").strip()

        if not all([title, location, severity, action_taken]):
            raise ValueError(
                "Judul, lokasi, tingkat keparahan, dan tindakan korektif wajib diisi."
            )
        if severity not in VALID_INCIDENT_SEVERITIES:
            raise ValueError(
                f"Tingkat keparahan '{severity}' tidak valid. Pilihan: {', '.join(VALID_INCIDENT_SEVERITIES)}."
            )

        date_str = str(payload.get("date") or datetime.now().strftime("%Y-%m-%d")).strip()
        try:
            datetime.strptime(date_str, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("Format tanggal insiden tidak valid (gunakan YYYY-MM-DD).") from exc

        status = str(payload.get("status") or "Investigasi").strip()
        if status not in VALID_INCIDENT_STATUSES:
            raise ValueError(
                f"Status insiden '{status}' tidak valid. Pilihan: {', '.join(VALID_INCIDENT_STATUSES)}."
            )

        record = {
            "id": str(payload.get("id") or f"inc-{uuid.uuid4().hex[:8]}"),
            "date": date_str,
            "title": title,
            "location": location,
            "severity": severity,
            "reportedBy": str(payload.get("reportedBy") or "Petugas Sanitasi SPPG").strip(),
            "status": status,
            "actionTaken": action_taken,
        }
        return self.repository.insert_incident(record)

    def create_food_waste(self, payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        if not payload or not isinstance(payload, dict):
            raise ValueError("Payload pencatatan food waste tidak boleh kosong.")

        if "date" in payload and not str(payload.get("date") or "").strip():
            raise ValueError("Tanggal pencatatan food waste wajib diisi.")
        date_str = str(payload.get("date") or datetime.now().strftime("%Y-%m-%d")).strip()
        try:
            datetime.strptime(date_str, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("Format tanggal food waste tidak valid (gunakan YYYY-MM-DD).") from exc

        category = str(payload.get("category") or "").strip()
        if not category:
            raise ValueError("Kategori limbah pangan wajib diisi.")

        raw_weight = payload.get("weightKg")
        if isinstance(raw_weight, bool):
            raise ValueError("Berat limbah harus berupa angka desimal yang valid.")
        try:
            weight = Decimal(str(raw_weight))
        except (InvalidOperation, TypeError, ValueError) as exc:
            raise ValueError("Berat limbah harus berupa angka desimal yang valid.") from exc

        if not weight.is_finite() or round(weight, 2) <= Decimal("0"):
            raise ValueError("Berat limbah pangan harus lebih besar dari 0 kg.")

        pct_raw = payload.get("percentageOfBatch")
        if pct_raw is None or pct_raw == "":
            pct_val = Decimal("0")
        elif isinstance(pct_raw, bool):
            raise ValueError("Persentase batch harus berupa angka yang valid.")
        else:
            try:
                pct_val = Decimal(str(pct_raw))
            except (InvalidOperation, TypeError, ValueError) as exc:
                raise ValueError("Persentase batch harus berupa angka yang valid.") from exc
            if not pct_val.is_finite() or pct_val < Decimal("0") or pct_val > Decimal("100"):
                raise ValueError("Persentase batch harus berada di antara 0 dan 100.")

        record = {
            "id": str(payload.get("id") or f"fw-{uuid.uuid4().hex[:8]}"),
            "date": date_str,
            "category": category,
            "weightKg": float(round(weight, 2)),
            "percentageOfBatch": float(round(pct_val, 2)),
            "handlingMethod": str(
                payload.get("handlingMethod") or "Pemilahan Organik Internal"
            ).strip(),
            "notes": str(payload.get("notes") or "").strip(),
        }
        return self.repository.insert_food_waste(record)
