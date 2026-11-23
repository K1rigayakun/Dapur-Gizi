"""DapurGizi — Distribution & Delivery Operational Service (Module G).

Implements delivery scheduling, status workflow transitions
('Siap Kirim' -> 'Dalam Perjalanan' -> 'Diterima'), receipt confirmation,
portion discrepancy auditing, and decoupled repository protocol.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional, Protocol

VALID_DISTRIBUTION_STATUSES: tuple[str, ...] = (
    "Siap Kirim",
    "Dalam Perjalanan",
    "Diterima",
)


class DistributionRepositoryProtocol(Protocol):
    """Repository contract required by DistributionService."""

    def list(self, filters: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]: ...

    def get_by_id(self, record_id: str) -> Optional[Dict[str, Any]]: ...

    def insert(self, record: Dict[str, Any]) -> Dict[str, Any]: ...

    def update(self, record_id: str, changes: Dict[str, Any]) -> Dict[str, Any]: ...

    def get_production_batch(self, batch_id: str) -> Optional[Dict[str, Any]]: ...

    def get_destination(self, destination_id: str) -> Optional[Dict[str, Any]]: ...


class InMemoryDistributionRepository:
    """In-memory repository for unit testing and offline development."""

    def __init__(
        self,
        initial_records: Optional[List[Dict[str, Any]]] = None,
        batches: Optional[Dict[str, Dict[str, Any]]] = None,
        destinations: Optional[Dict[str, Dict[str, Any]]] = None,
    ) -> None:
        self._records: Dict[str, Dict[str, Any]] = {}
        for rec in initial_records or []:
            stored = dict(rec)
            rec_id = str(stored.get("id") or f"dist-{uuid.uuid4().hex[:8]}")
            stored["id"] = rec_id
            self._records[rec_id] = stored
        self._batches: Dict[str, Dict[str, Any]] = dict(batches or {})
        self._destinations: Dict[str, Dict[str, Any]] = dict(destinations or {})

    def list(self, filters: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        items = [dict(r) for r in self._records.values()]
        if filters:
            date_filter = str(filters.get("date") or "").strip()
            if date_filter and date_filter != "ALL":
                items = [i for i in items if i.get("date") == date_filter]
            status_filter = str(filters.get("status") or "").strip()
            if status_filter and status_filter != "ALL":
                items = [i for i in items if i.get("status") == status_filter]
        items.sort(key=lambda r: (str(r.get("date", "")), str(r.get("routeCode", ""))))
        return items

    def get_by_id(self, record_id: str) -> Optional[Dict[str, Any]]:
        rec = self._records.get(str(record_id))
        return dict(rec) if rec else None

    def insert(self, record: Dict[str, Any]) -> Dict[str, Any]:
        stored = dict(record)
        rec_id = str(stored.get("id") or f"dist-{uuid.uuid4().hex[:8]}")
        stored["id"] = rec_id
        self._records[rec_id] = stored
        return dict(stored)

    def update(self, record_id: str, changes: Dict[str, Any]) -> Dict[str, Any]:
        key = str(record_id)
        if key not in self._records:
            raise LookupError(f"Distribusi {record_id} tidak ditemukan.")
        self._records[key].update(dict(changes))
        return dict(self._records[key])

    def get_production_batch(self, batch_id: str) -> Optional[Dict[str, Any]]:
        rec = self._batches.get(str(batch_id))
        return dict(rec) if rec else None

    def get_destination(self, destination_id: str) -> Optional[Dict[str, Any]]:
        rec = self._destinations.get(str(destination_id))
        return dict(rec) if rec else None


class DistributionService:
    """Domain service for MBG meal distribution routes and receipt confirmation."""

    VALID_STATUSES = list(VALID_DISTRIBUTION_STATUSES)

    def __init__(self, repository: DistributionRepositoryProtocol) -> None:
        self.repository = repository

    @staticmethod
    def _parse_strict_int(value: Any, error_msg: str) -> int:
        if isinstance(value, bool) or value is None or value == "":
            raise ValueError(error_msg)
        if isinstance(value, float) and not value.is_integer():
            raise ValueError(error_msg)
        if isinstance(value, str):
            text = value.strip()
            if not text or "." in text or "," in text:
                raise ValueError(error_msg)
            value = text
        try:
            return int(value)
        except (TypeError, ValueError) as exc:
            raise ValueError(error_msg) from exc

    def list(self, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        filters = dict(payload or {})
        date_val = str(filters.get("date") or "").strip()
        if not date_val or date_val == "ALL":
            filters.pop("date", None)
        status_val = str(filters.get("status") or "").strip()
        if not status_val or status_val == "ALL":
            filters.pop("status", None)

        items = self.repository.list(filters)
        if date_val and date_val != "ALL":
            items = [i for i in items if i.get("date") == date_val]
        if status_val and status_val != "ALL":
            items = [i for i in items if i.get("status") == status_val]
        return {"items": items}

    def create(self, payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        if not payload or not isinstance(payload, dict):
            raise ValueError("Payload distribusi tidak boleh kosong.")

        dest_name = str(payload.get("destinationName") or "").strip()
        if not dest_name:
            raise ValueError("Tujuan distribusi wajib diisi.")

        date_str = str(payload.get("date") or "").strip()
        try:
            datetime.strptime(date_str, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError("Format tanggal tidak valid (gunakan YYYY-MM-DD).") from exc

        portions = self._parse_strict_int(
            payload.get("dispatchedPortions"),
            "Jumlah porsi dikirim harus berupa angka bulat.",
        )
        if portions <= 0:
            raise ValueError("Jumlah porsi dikirim harus lebih dari 0.")

        batch_id = payload.get("batchId") or payload.get("productionId")
        if batch_id and not self.repository.get_production_batch(str(batch_id)):
            raise LookupError("Batch produksi tidak ditemukan.")

        destination_id = payload.get("destinationId")
        if destination_id and not self.repository.get_destination(str(destination_id)):
            raise LookupError("Tujuan distribusi tidak terdaftar pada master destinasi.")

        route_code = str(payload.get("routeCode") or "").strip()
        if not route_code:
            route_code = f"RT-{uuid.uuid4().hex[:4].upper()}"

        # Enforce unique (date, routeCode) aligned with distribution_date_route_idx
        existing_on_date = self.repository.list({"date": date_str})
        for row in existing_on_date:
            if (
                row.get("date") == date_str
                and str(row.get("routeCode") or "").strip().upper() == route_code.upper()
            ):
                raise ValueError(
                    f"Kode rute '{route_code}' pada tanggal {date_str} sudah terdaftar."
                )

        status = str(payload.get("status") or "Siap Kirim").strip()
        if status not in VALID_DISTRIBUTION_STATUSES:
            raise ValueError(
                f"Status distribusi '{status}' tidak valid. Pilihan: {', '.join(VALID_DISTRIBUTION_STATUSES)}."
            )
        if status == "Diterima":
            raise ValueError(
                "Rute distribusi baru tidak dapat langsung berstatus 'Diterima'. Gunakan konfirmasi serah terima."
            )

        now_iso = datetime.now().isoformat(timespec="seconds")
        record: Dict[str, Any] = {
            "id": str(payload.get("id") or f"dist-{uuid.uuid4().hex[:8]}"),
            "routeCode": route_code,
            "date": date_str,
            "destinationId": destination_id,
            "destinationName": dest_name,
            "destinationType": str(payload.get("destinationType") or "Sekolah Dasar").strip(),
            "address": str(payload.get("address") or "-").strip(),
            "driverName": str(payload.get("driverName") or "Belum ditugaskan").strip(),
            "departureTime": str(payload.get("departureTime") or "-").strip(),
            "etaTime": str(payload.get("etaTime") or "-").strip(),
            "dispatchedPortions": portions,
            "receivedPortions": 0,
            "receivedTime": "-",
            "receiverName": "-",
            "discrepancy": 0,
            "status": status,
            "notes": str(payload.get("notes") or "").strip(),
            "batchId": batch_id,
            "statusHistory": [{"status": status, "timestamp": now_iso}],
        }
        return self.repository.insert(record)

    def update(self, payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        if not payload or not isinstance(payload, dict):
            raise ValueError("Payload pembaruan distribusi tidak boleh kosong.")

        record_id = str(payload.get("id") or "").strip()
        if not record_id:
            raise ValueError("ID distribusi wajib diisi.")

        existing = self.repository.get_by_id(record_id)
        if not existing:
            raise LookupError("Data distribusi tidak ditemukan.")

        changes: Dict[str, Any] = {}

        if "date" in payload:
            date_str = str(payload.get("date") or "").strip()
            try:
                datetime.strptime(date_str, "%Y-%m-%d")
            except ValueError as exc:
                raise ValueError("Format tanggal tidak valid (gunakan YYYY-MM-DD).") from exc
            changes["date"] = date_str

        if "routeCode" in payload:
            route_code = str(payload.get("routeCode") or "").strip()
            if not route_code:
                raise ValueError("Kode rute wajib diisi.")
            changes["routeCode"] = route_code

        target_date = changes.get("date", existing.get("date"))
        target_route = changes.get("routeCode", existing.get("routeCode"))
        if "date" in changes or "routeCode" in changes:
            for row in self.repository.list({"date": target_date}):
                if (
                    str(row.get("id")) != record_id
                    and row.get("date") == target_date
                    and str(row.get("routeCode") or "").strip().upper()
                    == str(target_route or "").strip().upper()
                ):
                    raise ValueError(
                        f"Kode rute '{target_route}' pada tanggal {target_date} sudah digunakan."
                    )

        if "destinationName" in payload:
            dest_name = str(payload.get("destinationName") or "").strip()
            if not dest_name:
                raise ValueError("Tujuan distribusi wajib diisi.")
            changes["destinationName"] = dest_name

        for text_field in (
            "destinationType",
            "address",
            "driverName",
            "departureTime",
            "etaTime",
            "notes",
        ):
            if text_field in payload:
                changes[text_field] = str(payload.get(text_field) or "").strip()

        if "dispatchedPortions" in payload:
            if existing.get("status") == "Diterima":
                raise ValueError(
                    "Jumlah porsi dikirim tidak dapat diubah setelah status 'Diterima'."
                )
            portions = self._parse_strict_int(
                payload["dispatchedPortions"],
                "Jumlah porsi dikirim harus berupa angka bulat.",
            )
            if portions <= 0:
                raise ValueError("Jumlah porsi tidak boleh negatif atau nol.")
            existing_received = int(existing.get("receivedPortions") or 0)
            if portions < existing_received:
                raise ValueError(
                    f"Porsi dikirim ({portions}) tidak boleh kurang dari porsi diterima ({existing_received})."
                )
            changes["dispatchedPortions"] = portions

        if "batchId" in payload or "productionId" in payload:
            batch_id = payload.get("batchId") if "batchId" in payload else payload.get("productionId")
            if batch_id and not self.repository.get_production_batch(str(batch_id)):
                raise LookupError("Batch produksi tidak ditemukan.")
            changes["batchId"] = batch_id or None

        new_status = payload.get("status")
        if new_status and new_status != existing.get("status"):
            if new_status not in VALID_DISTRIBUTION_STATUSES:
                raise ValueError("Status distribusi tidak valid.")
            if existing.get("status") == "Diterima":
                raise ValueError(
                    "Distribusi yang sudah diterima tidak dapat diubah statusnya."
                )
            if new_status == "Diterima":
                raise ValueError(
                    "Status harus melalui 'Dalam Perjalanan' dan konfirmasi serah terima sebelum 'Diterima'."
                )
            history = list(existing.get("statusHistory") or [])
            history.append(
                {
                    "status": new_status,
                    "timestamp": datetime.now().isoformat(timespec="seconds"),
                }
            )
            changes["status"] = new_status
            changes["statusHistory"] = history

        if not changes:
            return existing

        return self.repository.update(record_id, changes)

    def confirm_receipt(self, payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        if not payload or not isinstance(payload, dict):
            raise ValueError("Payload konfirmasi penerimaan tidak boleh kosong.")

        record_id = str(payload.get("id") or "").strip()
        if not record_id:
            raise ValueError("ID distribusi wajib diisi.")

        existing = self.repository.get_by_id(record_id)
        if not existing:
            raise LookupError("Data distribusi tidak ditemukan.")

        if existing.get("status") != "Dalam Perjalanan":
            raise ValueError(
                "Konfirmasi penerimaan hanya dapat dilakukan saat status 'Dalam Perjalanan'. "
                "Berangkatkan armada terlebih dahulu."
            )

        received_portions = self._parse_strict_int(
            payload.get("receivedPortions"),
            "Jumlah porsi diterima harus berupa bilangan bulat.",
        )

        dispatched = int(existing.get("dispatchedPortions") or 0)
        if received_portions < 0:
            raise ValueError("Jumlah porsi diterima tidak boleh negatif.")
        if received_portions > dispatched:
            raise ValueError(
                f"Jumlah porsi diterima ({received_portions}) tidak boleh melebihi porsi dikirim ({dispatched})."
            )

        receiver_name = str(payload.get("receiverName") or "").strip()
        if not receiver_name:
            raise ValueError("Nama penerima wajib diisi.")

        received_time = str(payload.get("receivedTime") or "").strip()
        if not received_time:
            raise ValueError("Waktu serah terima wajib diisi.")

        discrepancy = received_portions - dispatched
        history = list(existing.get("statusHistory") or [])
        history.append(
            {
                "status": "Diterima",
                "timestamp": datetime.now().isoformat(timespec="seconds"),
            }
        )

        notes = str(payload.get("notes") or existing.get("notes") or "").strip()
        if discrepancy != 0:
            marker = f"[Selisih Porsi: {discrepancy:+d}]"
            if marker not in notes:
                notes = f"{notes} {marker}".strip()

        changes = {
            "receivedPortions": received_portions,
            "receivedTime": received_time,
            "receiverName": receiver_name,
            "discrepancy": discrepancy,
            "status": "Diterima",
            "notes": notes,
            "statusHistory": history,
        }
        return self.repository.update(record_id, changes)
