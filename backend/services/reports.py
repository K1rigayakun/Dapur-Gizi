"""DapurGizi — Operational Reports & Export Service (Module I).

Supports all 5 report categories required by INTEGRATION.md and
web/js/pages/reports.js:
- production
- beneficiaries
- financial
- distribution
- food-safety (plus alias food_safety)
"""

from __future__ import annotations

import csv
import io
import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Protocol

STRICT_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class ReportRepositoryProtocol(Protocol):
    """Repository contract required by ReportService."""

    def fetch_report_data(
        self,
        report_type: str,
        start_date: str,
        end_date: str,
        filters: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]: ...


class InMemoryReportRepository:
    """In-memory repository for unit testing without Supabase."""

    def __init__(
        self,
        *,
        productions: Optional[List[Dict[str, Any]]] = None,
        beneficiaries: Optional[List[Dict[str, Any]]] = None,
        distributions: Optional[List[Dict[str, Any]]] = None,
        hygiene_items: Optional[List[Dict[str, Any]]] = None,
        dist_repo: Any = None,
        safety_repo: Any = None,
        incentive_rate: int = 0,
    ) -> None:
        self._productions = list(productions or [])
        self._beneficiaries = list(beneficiaries or [])
        self._distributions = list(distributions or [])
        self._hygiene_items = list(hygiene_items or [])
        self.dist_repo = dist_repo
        self.safety_repo = safety_repo
        self._incentive_rate = incentive_rate

    def fetch_report_data(
        self,
        report_type: str,
        start_date: str,
        end_date: str,
        filters: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        if report_type in ("production", "financial"):
            rows = [
                dict(r)
                for r in self._productions
                if start_date <= str(r.get("date", "")) <= end_date
            ]
            if report_type == "financial":
                for r in rows:
                    if "incentive" not in r:
                        r["incentive"] = (
                            self._incentive_rate if r.get("isEffectiveServiceDay") else 0
                        )
            return rows

        if report_type == "beneficiaries":
            return [dict(r) for r in self._beneficiaries]

        if report_type == "distribution":
            source = self.dist_repo.list() if self.dist_repo else self._distributions
            return [
                dict(r)
                for r in source
                if start_date <= str(r.get("date", "")) <= end_date
            ]

        if report_type == "food-safety":
            if self._hygiene_items:
                return [dict(r) for r in self._hygiene_items]
            if self.safety_repo:
                checklist = self.safety_repo.get_checklist("")
                if checklist and checklist.get("items"):
                    return [dict(i) for i in checklist["items"]]
            return []

        return []


class ReportService:
    """Domain service generating operational report tables and UTF-8 BOM CSV exports."""

    REPORT_TITLES: Dict[str, str] = {
        "production": "Laporan Operasional Produksi Harian SPPG",
        "beneficiaries": "Laporan Rekapitulasi Penerima Manfaat MBG",
        "financial": "Laporan Realisasi Anggaran & Insentif Layanan SPPG",
        "distribution": "Laporan Distribusi & Konfirmasi Serah Terima Porsi",
        "food-safety": "Laporan Keamanan Pangan, Higienitas & SLHS",
    }

    TYPE_ALIASES: Dict[str, str] = {
        "food_safety": "food-safety",
    }

    def __init__(self, repository: ReportRepositoryProtocol) -> None:
        self.repository = repository

    @classmethod
    def _normalize_type(cls, raw_type: Optional[str]) -> str:
        chosen = str(raw_type or "production").strip()
        return cls.TYPE_ALIASES.get(chosen, chosen)

    @staticmethod
    def _validate_period(start_date: str, end_date: str) -> None:
        if not STRICT_ISO_DATE_RE.match(start_date) or not STRICT_ISO_DATE_RE.match(end_date):
            raise ValueError(
                "Format tanggal laporan tidak valid (gunakan YYYY-MM-DD)."
            )
        try:
            s_dt = datetime.strptime(start_date, "%Y-%m-%d")
            e_dt = datetime.strptime(end_date, "%Y-%m-%d")
        except ValueError as exc:
            raise ValueError(
                "Format tanggal laporan tidak valid (gunakan YYYY-MM-DD)."
            ) from exc
        if s_dt > e_dt:
            raise ValueError(
                "Tanggal awal tidak boleh lebih besar dari tanggal akhir."
            )

    @staticmethod
    def _deduplicate(records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        seen_ids: set[str] = set()
        unique: List[Dict[str, Any]] = []
        for rec in records:
            rec_id = rec.get("id")
            if rec_id is not None:
                key = str(rec_id)
                if key in seen_ids:
                    continue
                seen_ids.add(key)
            unique.append(rec)
        return unique

    def generate(self, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        req = payload or {}
        report_type = self._normalize_type(req.get("reportType"))
        if report_type not in self.REPORT_TITLES:
            raise ValueError(f"Jenis laporan '{report_type}' tidak didukung.")

        start_date = str(req.get("startDate") or "").strip()
        end_date = str(req.get("endDate") or "").strip()
        self._validate_period(start_date, end_date)

        raw_records = self.repository.fetch_report_data(
            report_type, start_date, end_date, filters=req
        )
        records = self._deduplicate(raw_records)

        if report_type == "production":
            headers = [
                "Tanggal",
                "Kode Batch",
                "Menu Harian",
                "Hari Layanan Efektif",
                "Target Porsi",
                "Realisasi Porsi",
                "Lolos QC",
                "Status",
            ]
            rows = [
                [
                    r.get("date", "-"),
                    r.get("batchCode", "-"),
                    r.get("menuName", "-"),
                    "Ya" if r.get("isEffectiveServiceDay") else "Tidak",
                    int(r.get("plannedPortions") or 0),
                    int(r.get("actualPortions") or 0),
                    int(r.get("qcPassedPortions") or 0),
                    r.get("status", "-"),
                ]
                for r in records
            ]
        elif report_type == "beneficiaries":
            headers = [
                "ID",
                "NIK / NISN",
                "Nama Lengkap",
                "Kategori MBG",
                "Sekolah / Posyandu",
                "Kelas / Kelompok",
                "Status",
                "Catatan Gizi/Alergi",
            ]
            rows = [
                [
                    r.get("id", "-"),
                    r.get("nik") or "-",
                    r.get("name", "-"),
                    r.get("category", "-"),
                    r.get("institution", "-"),
                    r.get("gradeOrGroup") or "-",
                    r.get("status", "-"),
                    r.get("notes") or "-",
                ]
                for r in records
            ]
        elif report_type == "financial":
            headers = [
                "Tanggal",
                "Kode Batch",
                "Porsi Aktual",
                "Belanja Bahan Pangan (Rp)",
                "Biaya Operasional (Rp)",
                "Insentif Fasilitas (Rp)",
                "Total Harian (Rp)",
            ]
            rows = []
            for r in records:
                food = int(round(float(r.get("foodCostTotal") or 0)))
                op = int(round(float(r.get("operationalCostTotal") or 0)))
                inc = int(round(float(r.get("incentive") or 0)))
                rows.append(
                    [
                        r.get("date", "-"),
                        r.get("batchCode", "-"),
                        int(r.get("actualPortions") or 0),
                        food,
                        op,
                        inc,
                        food + op + inc,
                    ]
                )
        elif report_type == "distribution":
            headers = [
                "Tanggal",
                "Kode Rute",
                "Tujuan Sekolah/Posyandu",
                "Pengemudi & Armada",
                "Dikirim (Porsi)",
                "Diterima (Porsi)",
                "Selisih",
                "Status",
                "Penerima",
            ]
            rows = []
            for r in records:
                dispatched = int(r.get("dispatchedPortions") or 0)
                received = int(r.get("receivedPortions") or 0)
                diff = (received - dispatched) if r.get("status") == "Diterima" else 0
                rows.append(
                    [
                        r.get("date", "-"),
                        r.get("routeCode", "-"),
                        r.get("destinationName", "-"),
                        r.get("driverName") or "-",
                        dispatched,
                        received,
                        diff,
                        r.get("status", "-"),
                        r.get("receiverName") or "-",
                    ]
                )
        else:
            headers = [
                "Kode Item",
                "Area Pengawasan",
                "Parameter Standar Sanitasi",
                "Status Verifikasi",
                "Catatan Inspeksi",
            ]
            rows = [
                [
                    r.get("id") or r.get("itemCode") or "-",
                    r.get("area") or r.get("category") or "-",
                    r.get("parameter") or r.get("handlingMethod") or "-",
                    "Memenuhi Syarat" if r.get("checked") else "Menunggu Verifikasi",
                    r.get("notes") or "-",
                ]
                for r in records
            ]

        return {
            "reportType": report_type,
            "title": self.REPORT_TITLES[report_type],
            "period": f"{start_date} s/d {end_date}",
            "totalRecords": len(rows),
            "headers": headers,
            "rows": rows,
        }

    def export(self, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        report = self.generate(payload)
        output = io.StringIO()
        output.write("\ufeff")
        writer = csv.writer(output)
        writer.writerow(report["headers"])
        writer.writerows(report["rows"])

        filename = (
            f"laporan_{report['reportType']}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        )
        return {
            **report,
            "filename": filename,
            "mimeType": "text/csv;charset=utf-8",
            "content": output.getvalue(),
        }
