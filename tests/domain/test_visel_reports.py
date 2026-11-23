"""Unit tests for Operational Reports & CSV Export Service (Module I)."""

from __future__ import annotations

import pytest

from backend.services.reports import InMemoryReportRepository, ReportService


@pytest.fixture
def repo() -> InMemoryReportRepository:
    return InMemoryReportRepository(
        productions=[
            {
                "id": "p1",
                "date": "2026-11-10",
                "batchCode": "BATCH-01",
                "menuName": "Menu A",
                "isEffectiveServiceDay": True,
                "plannedPortions": 300,
                "actualPortions": 295,
                "qcPassedPortions": 295,
                "foodCostTotal": 2950000,
                "operationalCostTotal": 600000,
                "status": "Selesai",
            },
            {
                "id": "p1",  # intentional duplicate ID to verify deduplication
                "date": "2026-11-10",
                "batchCode": "BATCH-01",
                "menuName": "Menu A",
                "isEffectiveServiceDay": True,
                "plannedPortions": 300,
                "actualPortions": 295,
                "qcPassedPortions": 295,
                "foodCostTotal": 2950000,
                "operationalCostTotal": 600000,
                "status": "Selesai",
            },
            {
                "id": "p2",
                "date": "2026-12-05",
                "batchCode": "BATCH-02",
                "menuName": "Menu B",
                "isEffectiveServiceDay": False,
                "plannedPortions": 300,
                "actualPortions": 200,
                "qcPassedPortions": 200,
                "foodCostTotal": 2000000,
                "operationalCostTotal": 400000,
                "status": "Terjadwal",
            },
        ],
        beneficiaries=[
            {
                "id": "b1",
                "nik": "0000000000000001",
                "name": "Penerima Uji 1",
                "category": "Siswa SD",
                "institution": "SDN Uji",
                "gradeOrGroup": "4A",
                "status": "Aktif",
                "notes": "-",
            }
        ],
        distributions=[
            {
                "id": "d1",
                "date": "2026-11-10",
                "routeCode": "RT-1",
                "destinationName": "SDN Uji",
                "driverName": "Sopir Uji",
                "dispatchedPortions": 295,
                "receivedPortions": 290,
                "status": "Diterima",
                "receiverName": "Kepsek",
            }
        ],
        hygiene_items=[
            {
                "id": "HYG-01",
                "area": "Personel",
                "parameter": "APD Lengkap",
                "checked": True,
                "notes": "Aman",
            }
        ],
        incentive_rate=6_000_000,
    )


@pytest.fixture
def service(repo: InMemoryReportRepository) -> ReportService:
    return ReportService(repo)


def test_all_five_report_types(service: ReportService) -> None:
    period = {"startDate": "2026-11-01", "endDate": "2026-11-30"}

    prod = service.generate({"reportType": "production", **period})
    assert prod["reportType"] == "production"
    assert prod["totalRecords"] == 1  # p2 excluded by date, duplicate p1 deduplicated

    ben = service.generate({"reportType": "beneficiaries", **period})
    assert ben["totalRecords"] == 1
    assert ben["rows"][0][2] == "Penerima Uji 1"

    fin = service.generate({"reportType": "financial", **period})
    assert fin["totalRecords"] == 1
    assert fin["rows"][0][5] == 6_000_000
    assert fin["rows"][0][6] == 2_950_000 + 600_000 + 6_000_000

    dist = service.generate({"reportType": "distribution", **period})
    assert dist["totalRecords"] == 1
    assert dist["rows"][0][6] == -5  # discrepancy 290 - 295

    fs = service.generate({"reportType": "food-safety", **period})
    assert fs["reportType"] == "food-safety"
    assert fs["rows"][0][3] == "Memenuhi Syarat"

    fs_alias = service.generate({"reportType": "food_safety", **period})
    assert fs_alias["reportType"] == "food-safety"


def test_invalid_period_and_unknown_type(service: ReportService) -> None:
    with pytest.raises(ValueError, match="tidak didukung"):
        service.generate({"reportType": "unknown", "startDate": "2026-11-01", "endDate": "2026-11-30"})

    with pytest.raises(ValueError, match="Format tanggal"):
        service.generate({"reportType": "production", "startDate": "bad", "endDate": "2026-11-30"})

    with pytest.raises(ValueError, match="lebih besar"):
        service.generate({"reportType": "production", "startDate": "2026-11-30", "endDate": "2026-11-01"})


def test_empty_dataset_and_csv_export(service: ReportService) -> None:
    empty_rep = service.generate(
        {"reportType": "production", "startDate": "2025-01-01", "endDate": "2025-01-31"}
    )
    assert empty_rep["totalRecords"] == 0
    assert empty_rep["rows"] == []

    exported = service.export(
        {"reportType": "distribution", "startDate": "2026-11-01", "endDate": "2026-11-30"}
    )
    assert exported["content"].startswith("\ufeff")
    assert "Kode Rute" in exported["content"]
    assert "RT-1" in exported["content"]
    assert exported["filename"].endswith(".csv")
    assert exported["headers"]
    assert len(exported["rows"]) == 1
