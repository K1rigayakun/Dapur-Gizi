"""Unit tests for Distribution Domain Service (Module G)."""

from __future__ import annotations

import pytest

from backend.services.distribution import (
    DistributionService,
    InMemoryDistributionRepository,
)


@pytest.fixture
def repo() -> InMemoryDistributionRepository:
    return InMemoryDistributionRepository(
        batches={"batch-001": {"id": "batch-001", "portions": 500}},
        destinations={"dest-01": {"id": "dest-01", "name": "SDN 01 Test"}},
    )


@pytest.fixture
def service(repo: InMemoryDistributionRepository) -> DistributionService:
    return DistributionService(repo)


def test_list_empty_and_filtered(service: DistributionService) -> None:
    empty = service.list()
    assert empty == {"items": []}

    service.create(
        {
            "routeCode": "RT-01",
            "date": "2026-11-12",
            "destinationName": "SDN 01 Test",
            "dispatchedPortions": 200,
        }
    )
    service.create(
        {
            "routeCode": "RT-02",
            "date": "2026-11-13",
            "destinationName": "SMPN 01 Test",
            "dispatchedPortions": 300,
        }
    )

    all_res = service.list({"date": "ALL"})
    assert len(all_res["items"]) == 2
    day_res = service.list({"date": "2026-11-12"})
    assert len(day_res["items"]) == 1
    assert day_res["items"][0]["routeCode"] == "RT-01"


def test_create_validation_and_duplicate_route(service: DistributionService) -> None:
    with pytest.raises(ValueError, match="Tujuan"):
        service.create({"date": "2026-11-12", "destinationName": "", "dispatchedPortions": 10})

    with pytest.raises(ValueError, match="Format tanggal"):
        service.create({"date": "12-11-2026", "destinationName": "SDN 01", "dispatchedPortions": 10})

    with pytest.raises(ValueError, match="lebih dari 0"):
        service.create({"date": "2026-11-12", "destinationName": "SDN 01", "dispatchedPortions": 0})

    with pytest.raises(LookupError, match="Batch"):
        service.create(
            {
                "date": "2026-11-12",
                "destinationName": "SDN 01",
                "dispatchedPortions": 100,
                "batchId": "missing-batch",
            }
        )

    created = service.create(
        {
            "routeCode": "RT-A1",
            "date": "2026-11-12",
            "destinationName": "SDN 01",
            "dispatchedPortions": 150,
            "batchId": "batch-001",
        }
    )
    assert created["status"] == "Siap Kirim"
    assert created["receivedPortions"] == 0

    with pytest.raises(ValueError, match="sudah terdaftar"):
        service.create(
            {
                "routeCode": "rt-a1",
                "date": "2026-11-12",
                "destinationName": "SDN 02",
                "dispatchedPortions": 100,
            }
        )


def test_status_workflow_and_confirm_receipt_with_discrepancy(
    service: DistributionService,
) -> None:
    created = service.create(
        {
            "routeCode": "RT-10",
            "date": "2026-11-12",
            "destinationName": "Posyandu Melati",
            "dispatchedPortions": 250,
        }
    )

    # Cannot jump directly from Siap Kirim -> Diterima
    with pytest.raises(ValueError, match="Dalam Perjalanan"):
        service.update({"id": created["id"], "status": "Diterima"})

    with pytest.raises(ValueError, match="Dalam Perjalanan"):
        service.confirm_receipt(
            {
                "id": created["id"],
                "receivedPortions": 250,
                "receivedTime": "08:00 WIB",
                "receiverName": "Ibu Kader",
            }
        )

    # Dispatch: Siap Kirim -> Dalam Perjalanan
    in_transit = service.update({"id": created["id"], "status": "Dalam Perjalanan"})
    assert in_transit["status"] == "Dalam Perjalanan"

    # Reject received > dispatched or negative
    with pytest.raises(ValueError, match="negatif"):
        service.confirm_receipt(
            {
                "id": created["id"],
                "receivedPortions": -5,
                "receivedTime": "08:00 WIB",
                "receiverName": "Ibu Kader",
            }
        )
    with pytest.raises(ValueError, match="melebihi"):
        service.confirm_receipt(
            {
                "id": created["id"],
                "receivedPortions": 300,
                "receivedTime": "08:00 WIB",
                "receiverName": "Ibu Kader",
            }
        )

    # Confirm receipt with 5 portion discrepancy
    confirmed = service.confirm_receipt(
        {
            "id": created["id"],
            "receivedPortions": 245,
            "receivedTime": "08:10 WIB",
            "receiverName": "Ibu Kader",
            "notes": "5 ompreng segel longgar",
        }
    )
    assert confirmed["status"] == "Diterima"
    assert confirmed["receivedPortions"] == 245
    assert confirmed["discrepancy"] == -5
    assert "[Selisih Porsi: -5]" in confirmed["notes"]

    # Cannot modify status after Diterima
    with pytest.raises(ValueError, match="sudah diterima"):
        service.update({"id": created["id"], "status": "Dalam Perjalanan"})
