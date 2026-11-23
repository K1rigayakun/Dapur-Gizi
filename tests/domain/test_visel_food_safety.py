"""Unit tests for Food Safety, SLHS & Food Waste Domain Service (Module H)."""

from __future__ import annotations

import pytest

from backend.services.food_safety import (
    FoodSafetyService,
    InMemoryFoodSafetyRepository,
)


@pytest.fixture
def repo() -> InMemoryFoodSafetyRepository:
    return InMemoryFoodSafetyRepository(
        slhs=[
            {
                "id": "slhs-1",
                "certificateNumber": "SLHS/001/2026",
                "documentName": "SLHS Dapur Utama",
                "issuedBy": "Dinkes Kota",
                "issueDate": "2026-01-10",
                "expiryDate": "2027-01-10",
                "status": "Aktif",
            },
            {
                "id": "slhs-2",
                "certificateNumber": "",
                "documentName": "Dokumen Tanpa Nomor",
                "issuedBy": "-",
                "issueDate": "2026-01-10",
                "expiryDate": "2027-01-10",
                "status": "Aktif",
            },
        ]
    )


@pytest.fixture
def service(repo: InMemoryFoodSafetyRepository) -> FoodSafetyService:
    return FoodSafetyService(repo)


def test_get_checklist_returns_full_contract_structure(service: FoodSafetyService) -> None:
    data = service.get_checklist({"date": "2026-11-12"})
    assert set(data.keys()) == {"checklist", "slhsCertificates", "incidents", "foodWaste"}
    assert data["checklist"]["date"] == "2026-11-12"
    assert len(data["checklist"]["items"]) >= 4
    assert data["slhsCertificates"][0]["status"] == "Aktif"
    assert data["slhsCertificates"][1]["status"] == "Belum Terverifikasi"


def test_save_checklist_full_and_single_item_toggle(service: FoodSafetyService) -> None:
    saved = service.save_checklist(
        {
            "date": "2026-11-12",
            "inspectorName": "Rina Uji, S.KM",
            "items": [
                {"id": "HYG-01", "area": "Personel", "parameter": "APD", "checked": True, "notes": "OK"},
                {"id": "HYG-02", "area": "Armada", "parameter": "Segel", "checked": False, "notes": "Pending"},
            ],
        }
    )
    assert saved["scorePercent"] == 50.0
    assert saved["status"] == "Perlu Verifikasi"

    toggled = service.save_checklist({"itemId": "HYG-02", "checked": True, "date": "2026-11-12"})
    assert toggled["scorePercent"] == 100.0
    assert toggled["status"] == "Memenuhi Syarat"

    with pytest.raises(LookupError, match="tidak ditemukan"):
        service.save_checklist({"itemId": "HYG-999", "checked": True, "date": "2026-11-12"})


def test_save_checklist_validation(service: FoodSafetyService) -> None:
    with pytest.raises(ValueError, match="Tanggal"):
        service.save_checklist({"date": "", "inspectorName": "Rina", "items": [{"id": "1"}]})
    with pytest.raises(ValueError, match="pemeriksa"):
        service.save_checklist({"date": "2026-11-12", "inspectorName": "", "items": [{"id": "1"}]})
    with pytest.raises(ValueError, match="kosong"):
        service.save_checklist({"date": "2026-11-12", "inspectorName": "Rina", "items": []})


def test_slhs_list_returns_items_dict(service: FoodSafetyService) -> None:
    res = service.list_slhs()
    assert "items" in res
    assert len(res["items"]) == 2


def test_create_incident_and_validation(service: FoodSafetyService) -> None:
    with pytest.raises(ValueError, match="wajib diisi"):
        service.create_incident({"title": "Suhu Naik"})

    with pytest.raises(ValueError, match="Tingkat keparahan"):
        service.create_incident(
            {
                "title": "Suhu Naik",
                "location": "Chiller",
                "severity": "Ekstrem",
                "actionTaken": "Pindah rak",
            }
        )

    inc = service.create_incident(
        {
            "title": "Chiller B-01 Naik ke 6 C",
            "location": "Ruang Dingin",
            "severity": "Sedang",
            "actionTaken": "Dipindah ke Chiller B-02",
            "reportedBy": "Petugas Sanitasi",
        }
    )
    assert inc["status"] == "Investigasi"
    assert inc["title"] == "Chiller B-01 Naik ke 6 C"


def test_create_food_waste_decimal_validation(service: FoodSafetyService) -> None:
    with pytest.raises(ValueError, match="lebih besar dari 0"):
        service.create_food_waste({"date": "2026-11-12", "category": "Sisa", "weightKg": 0})
    with pytest.raises(ValueError, match="angka desimal"):
        service.create_food_waste({"date": "2026-11-12", "category": "Sisa", "weightKg": "abc"})

    waste = service.create_food_waste(
        {
            "date": "2026-11-12",
            "category": "Sisa Konsumsi Sekolah",
            "weightKg": "12.35",
            "notes": "Kulit buah",
        }
    )
    assert waste["weightKg"] == 12.35
    assert waste["percentageOfBatch"] == 0.0
