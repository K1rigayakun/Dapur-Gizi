"""End-to-end integration tests for all 42 Eel handlers wired with real domain adapters."""

from __future__ import annotations

import json
import uuid

import eel
import pytest

from backend.handlers import register_all


@pytest.fixture(autouse=True)
def _registered():
    register_all()


def _call(name: str, payload=None):
    res = eel._exposed_functions[name](payload)
    # Every response returned across Eel WebSocket must be strictly JSON-serializable.
    json.dumps(res)
    return res


def _login(email: str = "kepala@example.test", password: str = "secret123"):
    res = _call("auth_login", {"email": email, "password": password, "remember": False})
    assert res["success"] is True
    return res


def test_beneficiaries_crud_and_import_through_adapter(container):
    _login("gizi@example.test")

    listing = _call("beneficiaries_list", {})
    assert listing["success"] is True
    assert listing["data"]["totalCount"] == 3

    created = _call(
        "beneficiaries_create",
        {
            "nik": "0000000000000901",
            "name": "Siswa Integrasi",
            "category": "Siswa SD",
            "institution": "SDN Integrasi 01",
            "gradeOrGroup": "Kelas 5B",
            "status": "Aktif",
            "notes": "Tidak ada alergi",
        },
    )
    assert created["success"] is True
    uuid.UUID(created["data"]["id"])  # valid UUID for PostgreSQL

    updated = _call(
        "beneficiaries_update",
        {"id": created["data"]["id"], "status": "Nonaktif"},
    )
    assert updated["success"] is True
    assert updated["data"]["status"] == "Nonaktif"

    imported = _call(
        "beneficiaries_import",
        {
            "records": [
                {
                    "nik": "0000000000000902",
                    "name": "Balita Impor",
                    "category": "Balita",
                    "institution": "Posyandu Integrasi",
                }
            ]
        },
    )
    assert imported["success"] is True
    assert imported["data"]["importedCount"] == 1

    deleted = _call("beneficiaries_delete", {"id": created["data"]["id"]})
    assert deleted["success"] is True
    assert deleted["data"]["deletedId"] == created["data"]["id"]


def test_menus_nutrition_and_production_through_adapters(container):
    _login("gizi@example.test")

    created_menu = _call(
        "menus_create",
        {
            "dayName": "Kamis",
            "date": "2026-11-12",
            "weekLabel": "Minggu 46",
            "name": "Nasi Putih, Ayam Panggang & Bayam",
            "plannedPortions": 300,
            "caloriesKcal": 0,  # trigger auto-calculation via NutritionService
            "costEstimatePerPortion": 11500,
            "ingredients": [
                {"name": "Beras medium", "amountGr": 150, "role": "Karbohidrat"},
                {"name": "Daging ayam", "amountGr": 80, "role": "Protein"},
            ],
        },
    )
    assert created_menu["success"] is True
    menu_id = created_menu["data"]["id"]
    uuid.UUID(menu_id)
    assert created_menu["data"]["caloriesKcal"] > 500
    assert len(created_menu["data"]["ingredients"]) == 2

    submitted = _call("menus_submit_for_review", {"id": menu_id})
    assert submitted["success"] is True
    assert submitted["data"]["status"] == "Menunggu Persetujuan"

    reviewed = _call(
        "menus_review",
        {
            "id": menu_id,
            "decision": "Disetujui",
            "reviewNotes": "Memenuhi gizi",
            "reviewer": "Gizi Uji",
        },
    )
    assert reviewed["success"] is True
    assert reviewed["data"]["status"] == "Disetujui"

    listed_menus = _call("menus_list", {"weekLabel": "ALL"})
    all_ids = [m["id"] for m in listed_menus["data"]["items"]]
    reordered = _call("menus_reorder", {"orderedIds": list(reversed(all_ids))})
    assert reordered["success"] is True
    assert reordered["data"]["items"][0]["id"] == all_ids[-1]

    prod_created = _call(
        "production_create",
        {
            "date": "2026-11-13",
            "dayLabel": "Jumat",
            "batchCode": "BATCH-INT-01",
            "menuId": menu_id,
            "menuName": created_menu["data"]["name"],
            "plannedPortions": 300,
            "actualPortions": 295,
            "foodCostTotal": 3000000,
            "operationalCostTotal": 600000,
            "isEffectiveServiceDay": True,
            "status": "Sedang Berjalan",
        },
    )
    assert prod_created["success"] is True
    uuid.UUID(prod_created["data"]["id"])
    assert prod_created["data"]["discrepancyPortions"] == -5

    prod_updated = _call(
        "production_update",
        {"id": prod_created["data"]["id"], "status": "Selesai"},
    )
    assert prod_updated["success"] is True
    assert prod_updated["data"]["status"] == "Selesai"


def test_distribution_food_safety_and_reports_through_adapters(container):
    _login("sanitasi@example.test")

    dist_created = _call(
        "distributions_create",
        {
            "routeCode": "RT-INT-1",
            "date": "2026-11-12",
            "destinationName": "SDN Integrasi",
            "destinationType": "Sekolah Dasar",
            "driverName": "Pengemudi Uji",
            "dispatchedPortions": 150,
        },
    )
    assert dist_created["success"] is True
    dist_id = dist_created["data"]["id"]
    uuid.UUID(dist_id)

    dispatched = _call(
        "distributions_update",
        {"id": dist_id, "status": "Dalam Perjalanan"},
    )
    assert dispatched["success"] is True

    confirmed = _call(
        "distributions_confirm_receipt",
        {
            "id": dist_id,
            "receivedPortions": 148,
            "receivedTime": "07:45 WIB",
            "receiverName": "Kepsek Uji",
            "notes": "2 ompreng penyok",
        },
    )
    assert confirmed["success"] is True
    assert confirmed["data"]["status"] == "Diterima"
    assert confirmed["data"]["discrepancy"] == -2

    checklist = _call("hygiene_get_checklist", {})
    assert checklist["success"] is True
    assert checklist["data"]["checklist"]["scorePercent"] == 50.0
    assert len(checklist["data"]["slhsCertificates"]) == 1

    saved_chk = _call("hygiene_save_checklist", {"itemId": "HYG-02", "checked": True})
    assert saved_chk["success"] is True
    assert saved_chk["data"]["scorePercent"] == 100.0
    assert saved_chk["data"]["inspectorName"] == "Sanitasi Uji"

    slhs = _call("slhs_list", {})
    assert slhs["success"] is True
    assert len(slhs["data"]["items"]) == 1

    inc = _call(
        "incidents_create",
        {
            "title": "Suhu Chiller Naik",
            "location": "Chiller B-01",
            "severity": "Sedang",
            "actionTaken": "Dipindah ke Chiller B-02",
        },
    )
    assert inc["success"] is True
    assert inc["data"]["reportedBy"] == "Sanitasi Uji"

    waste = _call(
        "food_waste_create",
        {
            "date": "2026-11-12",
            "category": "Sisa Konsumsi Sekolah",
            "weightKg": 8.5,
            "notes": "Kulit buah",
        },
    )
    assert waste["success"] is True
    assert waste["data"]["weightKg"] == 8.5

    for r_type in ("production", "beneficiaries", "financial", "distribution", "food-safety"):
        rep = _call(
            "reports_generate",
            {"reportType": r_type, "startDate": "2026-11-01", "endDate": "2026-11-30"},
        )
        assert rep["success"] is True, r_type
        assert rep["data"]["reportType"] == r_type
        assert len(rep["data"]["rows"]) >= 1, r_type

    exported = _call(
        "reports_export",
        {"reportType": "distribution", "startDate": "2026-11-01", "endDate": "2026-11-30"},
    )
    assert exported["success"] is True
    assert exported["data"]["content"].startswith("\ufeff")


def test_rbac_blocks_cross_domain_writes(container):
    _login("keuangan@example.test")
    assert _call("beneficiaries_create", {"nik": "1234567890", "name": "X", "category": "Balita", "institution": "Y"})["success"] is False
    assert _call("menus_create", {"name": "Menu X", "date": "2026-11-12"})["success"] is False
    assert _call("distributions_create", {"destinationName": "SD", "date": "2026-11-12", "dispatchedPortions": 10})["success"] is False
    assert _call("hygiene_save_checklist", {"itemId": "HYG-01", "checked": True})["success"] is False
    assert _call("users_list", {})["success"] is False

    _login("sanitasi@example.test")
    assert _call("budget_update_parameters", {"standardFoodCostCeilingPerPortion": 9000})["success"] is False
    assert _call("beneficiaries_create", {"nik": "1234567890", "name": "X", "category": "Balita", "institution": "Y"})["success"] is False


def test_tkpi_priority_over_demo_seed_and_mode2_hygiene_cleanup(container, repository):
    repository.insert(
        "food_compositions",
        {
            "id": str(uuid.uuid4()),
            "food_name": "Beras giling medium",
            "source_reference": "DEMO-SEED",
            "edition": "Demo",
            "energy_kcal_per_100g": 10.0,
            "protein_g_per_100g": 1.0,
            "carbs_g_per_100g": 1.0,
            "fat_g_per_100g": 0.1,
        },
    )
    _login("gizi@example.test")
    calc = _call(
        "nutrition_calculate",
        {"ingredients": [{"name": "Beras giling medium", "amountGr": 100}], "portions": 1},
    )
    assert calc["success"] is True
    assert calc["data"]["breakdown"][0]["code"] == "TKPI-A001"
    assert calc["data"]["perPortion"]["caloriesKcal"] == 360.0

    _login("sanitasi@example.test")
    saved = _call(
        "hygiene_save_checklist",
        {
            "date": "2026-11-12",
            "inspectorName": "Sanitasi Uji",
            "items": [
                {"id": "HYG-01", "area": "A", "parameter": "P1", "checked": True, "notes": "OK"}
            ],
        },
    )
    assert saved["success"] is True
    fetched = _call("hygiene_get_checklist", {"date": "2026-11-12"})
    assert fetched["success"] is True
    assert [it["id"] for it in fetched["data"]["checklist"]["items"]] == ["HYG-01"]
