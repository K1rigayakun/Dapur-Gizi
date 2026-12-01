"""Repository adapter yang menjembatani kontrak Repository ke domain service.

Lapisan ini memetakan tabel PostgreSQL (``snake_case``, primary key ``uuid``)
ke kontrak Repository Protocol milik Wiliam & Visel (``camelCase``) tanpa
menyisipkan logika bisnis atau ketergantungan langsung ke klien Supabase.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Mapping, Sequence

from backend.database.repository import Repository, SupabaseRepository
from backend.services.beneficiaries import detect_identifier_type
from backend.services.nutrition import InMemoryFoodCompositionRepository


def _is_supabase(repo: Any) -> bool:
    return isinstance(repo, SupabaseRepository)


def _ensure_uuid(value: Any) -> str:
    """Pertahankan UUID valid atau hasilkan UUIDv4 baru untuk PostgreSQL."""
    if value is not None:
        try:
            return str(uuid.UUID(str(value)))
        except (ValueError, TypeError, AttributeError):
            pass
    return str(uuid.uuid4())


def _optional_uuid(value: Any) -> str | None:
    """Kembalikan UUID terformat bila valid, atau ``None`` bila bukan UUID."""
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        return str(uuid.UUID(text))
    except (ValueError, TypeError, AttributeError):
        return None


def _iso_str(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return str(value)


def _num_int(value: Any, default: int = 0) -> int:
    if value is None or isinstance(value, bool):
        return default
    if isinstance(value, int):
        return value
    if isinstance(value, Decimal):
        return int(round(value))
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return default


def _num_float(value: Any, default: float = 0.0) -> float:
    if value is None or isinstance(value, bool):
        return default
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, Decimal):
        return float(value)
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


# ----------------------------------------------------------------------
# 1. Beneficiaries Adapter
# ----------------------------------------------------------------------
class BeneficiaryRepositoryAdapter:
    TABLE = "beneficiaries"

    def __init__(self, repository: Repository) -> None:
        self._repo = repository

    @staticmethod
    def _to_api(row: Mapping[str, Any]) -> dict[str, Any]:
        nik = str(row.get("nik") or "").strip()
        return {
            "id": str(row.get("id")),
            "nik": nik,
            "name": row.get("full_name") or "",
            "category": row.get("category") or "",
            "institution": row.get("institution") or "",
            "gradeOrGroup": row.get("grade_or_group") or "-",
            "status": row.get("status") or "Aktif",
            "notes": row.get("notes") or "",
            "registeredAt": _iso_str(row.get("registered_at")),
            "identifierType": detect_identifier_type(nik),
        }

    @staticmethod
    def _to_db(record: Mapping[str, Any], *, is_insert: bool = False) -> dict[str, Any]:
        row: dict[str, Any] = {}
        if is_insert:
            row["id"] = _ensure_uuid(record.get("id"))
        if "nik" in record:
            row["nik"] = str(record["nik"]).strip() or None
        if "name" in record:
            row["full_name"] = str(record["name"]).strip()
        if "category" in record:
            row["category"] = record["category"]
        if "institution" in record:
            row["institution"] = str(record["institution"]).strip()
        if "gradeOrGroup" in record:
            row["grade_or_group"] = str(record["gradeOrGroup"] or "-").strip()
        if "status" in record:
            row["status"] = record["status"]
        if "notes" in record:
            row["notes"] = str(record["notes"] or "").strip()
        if "registeredAt" in record and record["registeredAt"]:
            row["registered_at"] = str(record["registeredAt"]).strip()
        elif is_insert:
            row["registered_at"] = date.today().isoformat()
        return row

    def list(self, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:  # noqa: ARG002
        rows = self._repo.select(self.TABLE, order="full_name")
        return [self._to_api(r) for r in rows]

    def get_by_id(self, record_id: str) -> dict[str, Any] | None:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            return None
        row = self._repo.get(self.TABLE, record_id)
        return self._to_api(row) if row else None

    def get_by_identifier(self, identifier: str) -> dict[str, Any] | None:
        clean = str(identifier or "").strip()
        if not clean:
            return None
        rows = self._repo.select(self.TABLE, filters={"nik": clean}, limit=1)
        return self._to_api(rows[0]) if rows else None

    def insert(self, record: dict[str, Any]) -> dict[str, Any]:
        db_row = self._to_db(record, is_insert=True)
        saved = self._repo.insert(self.TABLE, db_row)
        return self._to_api(saved)

    def update(self, record_id: str, changes: dict[str, Any]) -> dict[str, Any]:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            raise LookupError(f"Data penerima manfaat dengan ID '{record_id}' tidak ditemukan.")
        patch = self._to_db(changes, is_insert=False)
        if not patch:
            existing = self.get_by_id(record_id)
            if existing is None:
                raise LookupError(f"Data penerima manfaat dengan ID '{record_id}' tidak ditemukan.")
            return existing
        saved = self._repo.update(self.TABLE, record_id, patch)
        if saved is None:
            raise LookupError(f"Data penerima manfaat dengan ID '{record_id}' tidak ditemukan.")
        return self._to_api(saved)

    def delete(self, record_id: str) -> dict[str, Any]:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            raise LookupError(f"Data penerima manfaat dengan ID '{record_id}' tidak ditemukan.")
        existing = self._repo.get(self.TABLE, record_id)
        if existing is None:
            raise LookupError(f"Data penerima manfaat dengan ID '{record_id}' tidak ditemukan.")
        self._repo.delete(self.TABLE, record_id)
        return {"deletedId": str(record_id), "name": existing.get("full_name", "")}

    def bulk_insert(self, records: Sequence[dict[str, Any]]) -> list[dict[str, Any]]:
        if not records:
            return []
        db_rows = [self._to_db(rec, is_insert=True) for rec in records]
        saved = self._repo.insert_many(self.TABLE, db_rows)
        return [self._to_api(r) for r in saved]


# ----------------------------------------------------------------------
# 2. Food Composition Adapter (Nutrition)
# ----------------------------------------------------------------------
class FoodCompositionRepositoryAdapter:
    TABLE = "food_compositions"

    def __init__(self, repository: Repository) -> None:
        self._repo = repository
        # Katalog Python hanya untuk uji in-memory. Supabase tidak boleh
        # diam-diam memakai angka yang tertanam di kode.
        self._tkpi_fallback = (
            None if _is_supabase(repository) else InMemoryFoodCompositionRepository()
        )

    @staticmethod
    def _row_to_comp(row: Mapping[str, Any]) -> dict[str, Any]:
        aliases = row.get("aliases") or []
        if isinstance(aliases, str):
            aliases = [part.strip() for part in aliases.split(",") if part.strip()]
        source = str(row.get("source_reference") or "Referensi Database SPPG")
        return {
            "code": str(row.get("reference_code") or row.get("id")),
            "name": str(row.get("food_name") or ""),
            "aliases": list(aliases),
            "basis_weight": 100.0,
            "basis_unit": "gram",
            "energy_kcal": _num_float(row.get("energy_kcal_per_100g")),
            "protein_g": _num_float(row.get("protein_g_per_100g")),
            "carbs_g": _num_float(row.get("carbs_g_per_100g")),
            "fat_g": _num_float(row.get("fat_g_per_100g")),
            "edible_portion_pct": _num_float(row.get("edible_portion_pct"), 100.0) or 100.0,
            "source_name": source,
            "source_edition": str(row.get("edition") or ""),
            "is_verified": "DEMO-SEED" not in source.upper(),
        }

    def _db_items(self) -> list[dict[str, Any]]:
        rows = self._repo.select(self.TABLE, order="food_name")
        return [self._row_to_comp(r) for r in rows]

    def get_by_code(self, code: str) -> dict[str, Any] | None:
        clean = str(code or "").strip()
        if not clean:
            return None
        uid = _optional_uuid(clean)
        if uid is not None:
            row = self._repo.get(self.TABLE, uid)
            if row:
                return self._row_to_comp(row)
        db_rows = self._repo.select(
            self.TABLE, filters={"reference_code": clean.upper()}, limit=1
        )
        if db_rows:
            return self._row_to_comp(db_rows[0])
        if self._tkpi_fallback is not None:
            return self._tkpi_fallback.get_by_code(clean)
        return None

    def search_by_name(self, name: str) -> dict[str, Any] | None:
        query = str(name or "").strip().lower()
        if not query:
            return None

        db_items = self._db_items()
        verified_db = [it for it in db_items if "DEMO-SEED" not in it["source_name"].upper()]
        demo_db = [it for it in db_items if "DEMO-SEED" in it["source_name"].upper()]
        verified_idx = InMemoryFoodCompositionRepository(verified_db) if verified_db else None

        # 1. Exact match in non-demo DB rows, then in-memory TKPI baseline (unit tests only)
        if verified_idx is not None and query in verified_idx._by_name:
            return dict(verified_idx._by_name[query])
        if self._tkpi_fallback is not None and query in self._tkpi_fallback._by_name:
            return dict(self._tkpi_fallback._by_name[query])

        # 2. Token overlap in non-demo DB rows, then in-memory TKPI baseline (unit tests only)
        if verified_idx is not None:
            match = verified_idx.search_by_name(name)
            if match:
                return match
        if self._tkpi_fallback is not None:
            tkpi_match = self._tkpi_fallback.search_by_name(name)
            if tkpi_match:
                return tkpi_match

        # 3. Last-resort fallback to demo DB seed entries
        if demo_db:
            return InMemoryFoodCompositionRepository(demo_db).search_by_name(name)
        return None

    def list_all(self) -> list[dict[str, Any]]:
        combined: dict[str, dict[str, Any]] = {}
        if self._tkpi_fallback is not None:
            for item in self._tkpi_fallback.list_all():
                combined[item["name"].strip().lower()] = item
        for item in self._db_items():
            key = item["name"].strip().lower()
            if "DEMO-SEED" in item["source_name"].upper() and key in combined:
                continue
            combined[key] = item
        return list(combined.values())


# ----------------------------------------------------------------------
# 3. Menus Adapter
# ----------------------------------------------------------------------
class MenuRepositoryAdapter:
    TABLE = "menus"
    INGREDIENTS_TABLE = "menu_ingredients"

    def __init__(self, repository: Repository) -> None:
        self._repo = repository

    @staticmethod
    def _ing_to_api(row: Mapping[str, Any]) -> dict[str, Any]:
        return {
            "name": row.get("name") or "",
            "amountGr": _num_float(row.get("amount_gr")),
            "role": row.get("role") or "-",
        }

    @classmethod
    def _to_api(
        cls, row: Mapping[str, Any], ingredients: Sequence[Mapping[str, Any]]
    ) -> dict[str, Any]:
        return {
            "id": str(row.get("id")),
            "weekLabel": row.get("week_label") or "",
            "dayName": row.get("day_name") or "",
            "date": _iso_str(row.get("menu_date")),
            "orderIndex": _num_int(row.get("order_index"), 0),
            "name": row.get("name") or "",
            "targetCategory": row.get("target_category") or "Semua Kategori",
            "plannedPortions": _num_int(row.get("planned_portions"), 0),
            "caloriesKcal": round(_num_float(row.get("calories_kcal")), 1),
            "proteinGram": round(_num_float(row.get("protein_gram")), 1),
            "carbsGram": round(_num_float(row.get("carbs_gram")), 1),
            "fatGram": round(_num_float(row.get("fat_gram")), 1),
            "costEstimatePerPortion": _num_int(row.get("cost_estimate_per_portion"), 0),
            "status": row.get("status") or "Draft",
            "reviewedBy": row.get("reviewed_by") or "-",
            "reviewNotes": row.get("review_notes") or "",
            "ingredients": [cls._ing_to_api(i) for i in ingredients],
        }

    @staticmethod
    def _to_db(record: Mapping[str, Any], *, is_insert: bool = False) -> dict[str, Any]:
        row: dict[str, Any] = {}
        if is_insert:
            row["id"] = _ensure_uuid(record.get("id"))
        field_map = {
            "weekLabel": "week_label",
            "dayName": "day_name",
            "date": "menu_date",
            "orderIndex": "order_index",
            "name": "name",
            "targetCategory": "target_category",
            "plannedPortions": "planned_portions",
            "caloriesKcal": "calories_kcal",
            "proteinGram": "protein_gram",
            "carbsGram": "carbs_gram",
            "fatGram": "fat_gram",
            "costEstimatePerPortion": "cost_estimate_per_portion",
            "status": "status",
            "reviewedBy": "reviewed_by",
            "reviewNotes": "review_notes",
        }
        for api_key, db_col in field_map.items():
            if api_key in record:
                row[db_col] = record[api_key]
        return row

    def list(self, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:  # noqa: ARG002
        menus = self._repo.select(self.TABLE, order="order_index")
        all_ings = self._repo.select(self.INGREDIENTS_TABLE)
        grouped: dict[str, list[dict[str, Any]]] = {}
        for ing in all_ings:
            grouped.setdefault(str(ing.get("menu_id")), []).append(ing)
        return [self._to_api(m, grouped.get(str(m.get("id")), [])) for m in menus]

    def get_by_id(self, record_id: str) -> dict[str, Any] | None:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            return None
        row = self._repo.get(self.TABLE, record_id)
        if row is None:
            return None
        ings = self._repo.select(
            self.INGREDIENTS_TABLE, filters={"menu_id": str(row.get("id"))}
        )
        return self._to_api(row, ings)

    def insert(self, record: dict[str, Any]) -> dict[str, Any]:
        db_row = self._to_db(record, is_insert=True)
        saved = self._repo.insert(self.TABLE, db_row)
        menu_id = str(saved["id"])

        raw_ings = list(record.get("ingredients") or [])
        saved_ings: list[dict[str, Any]] = []
        if raw_ings:
            ing_rows = [
                {
                    "id": str(uuid.uuid4()),
                    "menu_id": menu_id,
                    "food_composition_id": _optional_uuid(ing.get("foodCompositionId")),
                    "name": str(ing.get("name") or "").strip(),
                    "amount_gr": _num_float(ing.get("amountGr", ing.get("amount", 0))),
                    "role": str(ing.get("role") or "-").strip(),
                }
                for ing in raw_ings
                if isinstance(ing, Mapping) and str(ing.get("name") or "").strip()
            ]
            if ing_rows:
                saved_ings = self._repo.insert_many(self.INGREDIENTS_TABLE, ing_rows)

        return self._to_api(saved, saved_ings)

    def update(self, record_id: str, changes: dict[str, Any]) -> dict[str, Any]:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            raise LookupError(f"Menu dengan ID '{record_id}' tidak ditemukan.")
        patch = self._to_db(changes, is_insert=False)
        if patch:
            updated = self._repo.update(self.TABLE, record_id, patch)
            if updated is None:
                raise LookupError(f"Menu dengan ID '{record_id}' tidak ditemukan.")

        if "ingredients" in changes and isinstance(changes["ingredients"], list):
            existing_ings = self._repo.select(
                self.INGREDIENTS_TABLE, filters={"menu_id": record_id}
            )
            ing_rows = [
                {
                    "id": str(uuid.uuid4()),
                    "menu_id": record_id,
                    "food_composition_id": _optional_uuid(ing.get("foodCompositionId")),
                    "name": str(ing.get("name") or "").strip(),
                    "amount_gr": _num_float(ing.get("amountGr", ing.get("amount", 0))),
                    "role": str(ing.get("role") or "-").strip(),
                }
                for ing in changes["ingredients"]
                if isinstance(ing, Mapping) and str(ing.get("name") or "").strip()
            ]
            for ing in existing_ings:
                self._repo.delete(self.INGREDIENTS_TABLE, ing["id"])
            if ing_rows:
                self._repo.insert_many(self.INGREDIENTS_TABLE, ing_rows)

        fresh = self.get_by_id(record_id)
        if fresh is None:
            raise LookupError(f"Menu dengan ID '{record_id}' tidak ditemukan.")
        return fresh

    def reorder(self, ordered_ids: Sequence[str]) -> list[dict[str, Any]]:
        for idx, mid in enumerate(ordered_ids, start=1):
            if _is_supabase(self._repo) and _optional_uuid(mid) is None:
                raise LookupError(f"Menu dengan ID '{mid}' tidak ditemukan.")
            self._repo.update(self.TABLE, str(mid), {"order_index": idx})
        return self.list()


# ----------------------------------------------------------------------
# 4. Production Adapter
# ----------------------------------------------------------------------
class ProductionRepositoryAdapter:
    TABLE = "production_batches"

    def __init__(self, repository: Repository) -> None:
        self._repo = repository

    @staticmethod
    def _to_api(row: Mapping[str, Any]) -> dict[str, Any]:
        planned = _num_int(row.get("planned_portions"), 0)
        actual = _num_int(row.get("actual_portions"), 0)
        return {
            "id": str(row.get("id")),
            "date": _iso_str(row.get("production_date")),
            "dayLabel": row.get("day_label") or "",
            "batchCode": row.get("batch_code") or "",
            "menuId": row.get("menu_id"),
            "menuName": row.get("menu_name") or "",
            "plannedPortions": planned,
            "actualPortions": actual,
            "qcPassedPortions": _num_int(row.get("qc_passed_portions"), 0),
            "rejectedPortions": _num_int(row.get("rejected_portions"), 0),
            "foodCostTotal": _num_int(row.get("food_cost_total"), 0),
            "operationalCostTotal": _num_int(row.get("operational_cost_total"), 0),
            "isEffectiveServiceDay": bool(row.get("is_effective_service_day")),
            "status": row.get("status") or "Terjadwal",
            "leadChef": row.get("lead_chef") or "-",
            "notes": row.get("notes") or "",
            "timeline": list(row.get("timeline") or []),
            "discrepancyPortions": actual - planned,
        }

    @staticmethod
    def _to_db(record: Mapping[str, Any], *, is_insert: bool = False) -> dict[str, Any]:
        row: dict[str, Any] = {}
        if is_insert:
            row["id"] = _ensure_uuid(record.get("id"))
        field_map = {
            "date": "production_date",
            "dayLabel": "day_label",
            "batchCode": "batch_code",
            "menuName": "menu_name",
            "plannedPortions": "planned_portions",
            "actualPortions": "actual_portions",
            "qcPassedPortions": "qc_passed_portions",
            "rejectedPortions": "rejected_portions",
            "foodCostTotal": "food_cost_total",
            "operationalCostTotal": "operational_cost_total",
            "isEffectiveServiceDay": "is_effective_service_day",
            "status": "status",
            "leadChef": "lead_chef",
            "notes": "notes",
            "timeline": "timeline",
        }
        for api_key, db_col in field_map.items():
            if api_key in record:
                row[db_col] = record[api_key]
        if "menuId" in record:
            row["menu_id"] = _optional_uuid(record["menuId"])
        return row

    def list(self, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:  # noqa: ARG002
        rows = self._repo.select(self.TABLE, order="production_date")
        return [self._to_api(r) for r in rows]

    def get_by_id(self, record_id: str) -> dict[str, Any] | None:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            return None
        row = self._repo.get(self.TABLE, record_id)
        return self._to_api(row) if row else None

    def get_by_batch_code(self, batch_code: str) -> dict[str, Any] | None:
        target = str(batch_code or "").strip().upper()
        if not target:
            return None
        for row in self._repo.select(self.TABLE):
            if str(row.get("batch_code") or "").strip().upper() == target:
                return self._to_api(row)
        return None

    def insert(self, record: dict[str, Any]) -> dict[str, Any]:
        db_row = self._to_db(record, is_insert=True)
        saved = self._repo.insert(self.TABLE, db_row)
        return self._to_api(saved)

    def update(self, record_id: str, changes: dict[str, Any]) -> dict[str, Any]:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            raise LookupError(f"Batch produksi dengan ID '{record_id}' tidak ditemukan.")
        patch = self._to_db(changes, is_insert=False)
        if not patch:
            existing = self.get_by_id(record_id)
            if existing is None:
                raise LookupError(f"Batch produksi dengan ID '{record_id}' tidak ditemukan.")
            return existing
        saved = self._repo.update(self.TABLE, record_id, patch)
        if saved is None:
            raise LookupError(f"Batch produksi dengan ID '{record_id}' tidak ditemukan.")
        return self._to_api(saved)


# ----------------------------------------------------------------------
# 5. Distribution Adapter
# ----------------------------------------------------------------------
class DistributionRepositoryAdapter:
    TABLE = "distribution_routes"

    def __init__(self, repository: Repository) -> None:
        self._repo = repository

    @staticmethod
    def _to_api(row: Mapping[str, Any]) -> dict[str, Any]:
        dispatched = _num_int(row.get("dispatched_portions"), 0)
        received = _num_int(row.get("received_portions"), 0)
        status = row.get("status") or "Siap Kirim"
        return {
            "id": str(row.get("id")),
            "routeCode": row.get("route_code") or "",
            "date": _iso_str(row.get("distribution_date")),
            "destinationId": None,
            "destinationName": row.get("destination_name") or "",
            "destinationType": row.get("destination_type") or "-",
            "address": row.get("address") or "-",
            "driverName": row.get("driver_name") or "-",
            "departureTime": row.get("departure_time") or "-",
            "etaTime": row.get("eta_time") or "-",
            "receivedTime": row.get("received_time") or "-",
            "dispatchedPortions": dispatched,
            "receivedPortions": received,
            "discrepancy": (received - dispatched) if status == "Diterima" else 0,
            "status": status,
            "receiverName": row.get("receiver_name") or "-",
            "notes": row.get("notes") or "",
            "batchId": row.get("production_id"),
            "statusHistory": [],
        }

    @staticmethod
    def _to_db(record: Mapping[str, Any], *, is_insert: bool = False) -> dict[str, Any]:
        row: dict[str, Any] = {}
        if is_insert:
            row["id"] = _ensure_uuid(record.get("id"))
        field_map = {
            "routeCode": "route_code",
            "date": "distribution_date",
            "destinationName": "destination_name",
            "destinationType": "destination_type",
            "address": "address",
            "driverName": "driver_name",
            "departureTime": "departure_time",
            "etaTime": "eta_time",
            "receivedTime": "received_time",
            "dispatchedPortions": "dispatched_portions",
            "status": "status",
            "receiverName": "receiver_name",
            "notes": "notes",
        }
        for api_key, db_col in field_map.items():
            if api_key in record:
                row[db_col] = record[api_key]
        if "receivedPortions" in record:
            row["received_portions"] = _num_int(record["receivedPortions"], 0)
        elif is_insert:
            row["received_portions"] = 0
        if "batchId" in record or "productionId" in record:
            raw_prod = record.get("batchId") or record.get("productionId")
            row["production_id"] = _optional_uuid(raw_prod)
        return row

    def list(self, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        rows = self._repo.select(self.TABLE, order="distribution_date")
        items = [self._to_api(r) for r in rows]
        if filters:
            date_filter = str(filters.get("date") or "").strip()
            if date_filter and date_filter != "ALL":
                items = [i for i in items if i["date"] == date_filter]
            status_filter = str(filters.get("status") or "").strip()
            if status_filter and status_filter != "ALL":
                items = [i for i in items if i["status"] == status_filter]
        return items

    def get_by_id(self, record_id: str) -> dict[str, Any] | None:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            return None
        row = self._repo.get(self.TABLE, record_id)
        return self._to_api(row) if row else None

    def insert(self, record: dict[str, Any]) -> dict[str, Any]:
        db_row = self._to_db(record, is_insert=True)
        saved = self._repo.insert(self.TABLE, db_row)
        return self._to_api(saved)

    def update(self, record_id: str, changes: dict[str, Any]) -> dict[str, Any]:
        if _is_supabase(self._repo) and _optional_uuid(record_id) is None:
            raise LookupError(f"Distribusi {record_id} tidak ditemukan.")
        patch = self._to_db(changes, is_insert=False)
        if not patch:
            existing = self.get_by_id(record_id)
            if existing is None:
                raise LookupError(f"Distribusi {record_id} tidak ditemukan.")
            return existing
        saved = self._repo.update(self.TABLE, record_id, patch)
        if saved is None:
            raise LookupError(f"Distribusi {record_id} tidak ditemukan.")
        return self._to_api(saved)

    def get_production_batch(self, batch_id: str) -> dict[str, Any] | None:
        valid_id = _optional_uuid(batch_id)
        if not valid_id:
            return None
        return self._repo.get("production_batches", valid_id)

    def get_destination(self, destination_id: str) -> dict[str, Any] | None:  # noqa: ARG002
        return None


# ----------------------------------------------------------------------
# 6. Food Safety Adapter
# ----------------------------------------------------------------------
class FoodSafetyRepositoryAdapter:
    CHECKLISTS_TABLE = "hygiene_checklists"
    ITEMS_TABLE = "hygiene_items"
    SLHS_TABLE = "slhs_certificates"
    INCIDENTS_TABLE = "food_safety_incidents"
    WASTE_TABLE = "food_waste_records"

    def __init__(self, repository: Repository) -> None:
        self._repo = repository

    @staticmethod
    def _item_to_api(row: Mapping[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row.get("item_code") or row.get("id")),
            "area": row.get("area") or "",
            "parameter": row.get("parameter") or "",
            "checked": bool(row.get("checked")),
            "notes": row.get("notes") or "",
        }

    def get_checklist(self, date_str: str) -> dict[str, Any] | None:
        all_checklists = self._repo.select(
            self.CHECKLISTS_TABLE, order="checklist_date", descending=True
        )
        if not all_checklists:
            return None

        target = None
        if date_str:
            for row in all_checklists:
                if _iso_str(row.get("checklist_date")) == date_str:
                    target = row
                    break
        else:
            target = all_checklists[0]

        if target is None:
            return None

        items_rows = self._repo.select(
            self.ITEMS_TABLE,
            filters={"checklist_id": str(target["id"])},
            order="item_code",
        )
        history = [
            {
                "date": _iso_str(c.get("checklist_date")),
                "inspector": c.get("inspector_name") or "-",
                "scorePercent": _num_float(c.get("score_percent")),
                "status": c.get("status") or "Memenuhi Syarat",
            }
            for c in all_checklists
        ]
        return {
            "id": str(target["id"]),
            "date": _iso_str(target.get("checklist_date")),
            "inspectorName": target.get("inspector_name") or "",
            "lastUpdated": _iso_str(target.get("last_updated")),
            "scorePercent": _num_float(target.get("score_percent")),
            "status": target.get("status") or "Perlu Verifikasi",
            "items": [self._item_to_api(r) for r in items_rows],
            "history": history,
        }

    def save_checklist(self, date_str: str, payload: dict[str, Any]) -> dict[str, Any]:
        existing_rows = self._repo.select(
            self.CHECKLISTS_TABLE, filters={"checklist_date": date_str}, limit=1
        )
        items = list(payload.get("items") or [])
        checked_count = sum(1 for i in items if bool(i.get("checked")))
        score = round((checked_count / len(items)) * 100, 2) if items else 100.0
        status = (
            payload.get("status")
            or ("Memenuhi Syarat" if items and checked_count == len(items) else "Perlu Verifikasi")
        )
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")

        if existing_rows:
            checklist_id = str(existing_rows[0]["id"])
            self._repo.update(
                self.CHECKLISTS_TABLE,
                checklist_id,
                {
                    "inspector_name": payload.get("inspectorName") or existing_rows[0].get("inspector_name"),
                    "score_percent": score,
                    "status": status,
                    "last_updated": now_iso,
                },
            )
        else:
            saved = self._repo.insert(
                self.CHECKLISTS_TABLE,
                {
                    "id": str(uuid.uuid4()),
                    "checklist_date": date_str,
                    "inspector_name": payload.get("inspectorName") or "",
                    "score_percent": score,
                    "status": status,
                    "last_updated": now_iso,
                },
            )
            checklist_id = str(saved["id"])

        existing_items = self._repo.select(
            self.ITEMS_TABLE, filters={"checklist_id": checklist_id}
        )
        existing_by_code = {str(r.get("item_code")): r for r in existing_items}
        submitted_codes: set[str] = set()

        for idx, item in enumerate(items, start=1):
            code = str(item.get("id") or f"HYG-{idx:02d}").strip()
            submitted_codes.add(code)
            item_patch = {
                "area": str(item.get("area") or "Area Dapur").strip(),
                "parameter": str(item.get("parameter") or "").strip(),
                "checked": bool(item.get("checked")),
                "notes": str(item.get("notes") or "").strip(),
            }
            if code in existing_by_code:
                self._repo.update(self.ITEMS_TABLE, existing_by_code[code]["id"], item_patch)
            else:
                self._repo.insert(
                    self.ITEMS_TABLE,
                    {
                        "id": str(uuid.uuid4()),
                        "checklist_id": checklist_id,
                        "item_code": code,
                        **item_patch,
                    },
                )

        # Hapus item lama yang tidak lagi ada saat mode full checklist replacement.
        for old_code, old_row in existing_by_code.items():
            if old_code not in submitted_codes:
                self._repo.delete(self.ITEMS_TABLE, old_row["id"])

        result = self.get_checklist(date_str)
        if result is None:
            raise LookupError("Checklist higienitas gagal dimuat setelah disimpan.")
        return result

    def list_slhs(self, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:  # noqa: ARG002
        rows = self._repo.select(self.SLHS_TABLE, order="expiry_date")
        return [
            {
                "id": str(r.get("id")),
                "certificateNumber": r.get("certificate_number") or "",
                "documentName": r.get("document_name") or "",
                "issuedBy": r.get("issued_by") or "-",
                "issueDate": _iso_str(r.get("issue_date")),
                "expiryDate": _iso_str(r.get("expiry_date")),
                "status": r.get("status") or "Aktif",
                "sourceReference": r.get("source_reference") or "",
            }
            for r in rows
        ]

    @staticmethod
    def _incident_to_api(row: Mapping[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row.get("id")),
            "date": _iso_str(row.get("incident_date")),
            "title": row.get("title") or "",
            "severity": row.get("severity") or "Sedang",
            "location": row.get("location") or "",
            "reportedBy": row.get("reported_by") or "-",
            "status": row.get("status") or "Investigasi",
            "actionTaken": row.get("action_taken") or "",
        }

    def list_incidents(self) -> list[dict[str, Any]]:
        rows = self._repo.select(self.INCIDENTS_TABLE, order="incident_date", descending=True)
        return [self._incident_to_api(r) for r in rows]

    def insert_incident(self, record: dict[str, Any]) -> dict[str, Any]:
        saved = self._repo.insert(
            self.INCIDENTS_TABLE,
            {
                "id": _ensure_uuid(record.get("id")),
                "incident_date": record.get("date") or date.today().isoformat(),
                "title": record.get("title") or "",
                "severity": record.get("severity") or "Sedang",
                "location": record.get("location") or "",
                "reported_by": record.get("reportedBy") or "-",
                "status": record.get("status") or "Investigasi",
                "action_taken": record.get("actionTaken") or "",
            },
        )
        return self._incident_to_api(saved)

    @staticmethod
    def _waste_to_api(row: Mapping[str, Any]) -> dict[str, Any]:
        return {
            "id": str(row.get("id")),
            "date": _iso_str(row.get("waste_date")),
            "category": row.get("category") or "",
            "weightKg": _num_float(row.get("weight_kg")),
            "percentageOfBatch": _num_float(row.get("percentage_of_batch")),
            "handlingMethod": row.get("handling_method") or "-",
            "notes": row.get("notes") or "",
        }

    def list_food_waste(self) -> list[dict[str, Any]]:
        rows = self._repo.select(self.WASTE_TABLE, order="waste_date", descending=True)
        return [self._waste_to_api(r) for r in rows]

    def insert_food_waste(self, record: dict[str, Any]) -> dict[str, Any]:
        saved = self._repo.insert(
            self.WASTE_TABLE,
            {
                "id": _ensure_uuid(record.get("id")),
                "waste_date": record.get("date") or date.today().isoformat(),
                "category": record.get("category") or "",
                "weight_kg": _num_float(record.get("weightKg")),
                "percentage_of_batch": _num_float(record.get("percentageOfBatch")),
                "handling_method": record.get("handlingMethod") or "-",
                "notes": record.get("notes") or "",
            },
        )
        return self._waste_to_api(saved)


# ----------------------------------------------------------------------
# 7. Reports Adapter
# ----------------------------------------------------------------------
class ReportRepositoryAdapter:
    def __init__(self, repository: Repository) -> None:
        self._repo = repository
        self._beneficiary_adapter = BeneficiaryRepositoryAdapter(repository)
        self._production_adapter = ProductionRepositoryAdapter(repository)
        self._distribution_adapter = DistributionRepositoryAdapter(repository)
        self._safety_adapter = FoodSafetyRepositoryAdapter(repository)

    def _active_incentive_rate(self) -> int:
        params = self._repo.select(
            "budget_parameters",
            filters={"is_active": True},
            order="effective_date",
            descending=True,
            limit=1,
        )
        if not params:
            return 0
        return _num_int(params[0].get("daily_facility_incentive_rate"), 0)

    def fetch_report_data(
        self,
        report_type: str,
        start_date: str,
        end_date: str,
        filters: dict[str, Any] | None = None,  # noqa: ARG002
    ) -> list[dict[str, Any]]:
        if report_type == "production":
            rows = self._production_adapter.list()
            return [r for r in rows if start_date <= r["date"] <= end_date]

        if report_type == "beneficiaries":
            return self._beneficiary_adapter.list()

        if report_type == "financial":
            rate = self._active_incentive_rate()
            rows = [
                r
                for r in self._production_adapter.list()
                if start_date <= r["date"] <= end_date
            ]
            for r in rows:
                r["incentive"] = rate if r.get("isEffectiveServiceDay") else 0
            return rows

        if report_type == "distribution":
            rows = self._distribution_adapter.list()
            return [r for r in rows if start_date <= r["date"] <= end_date]

        if report_type in ("food-safety", "food_safety"):
            checklists = self._repo.select(
                "hygiene_checklists", order="checklist_date", descending=True
            )
            in_range = [
                c
                for c in checklists
                if start_date <= _iso_str(c.get("checklist_date")) <= end_date
            ]
            if not in_range:
                return []
            target = in_range[0]
            items = self._repo.select(
                "hygiene_items",
                filters={"checklist_id": str(target["id"])},
                order="item_code",
            )
            return [self._safety_adapter._item_to_api(it) for it in items]

        return []
