"""Paket service domain DapurGizi.

Kepemilikan:
- ``budget``, ``dashboard``, ``identity`` : Gabriel (platform & integrasi).
- ``beneficiaries``, ``menus``, ``nutrition``, ``production`` : Wiliam.
- ``distribution``, ``food_safety``, ``reports`` : Visel.

Service milik Wiliam dan Visel dimuat secara lazy oleh
``backend.core.container.ServiceRegistry`` dan diekspor di sini untuk
kemudahan impor lintas modul serta unit testing.
"""

from backend.services.beneficiaries import (
    BENEFICIARY_CATEGORIES,
    VALID_STATUSES,
    BeneficiaryRepositoryProtocol,
    BeneficiaryService,
    InMemoryBeneficiaryRepository,
    detect_identifier_type,
)
from backend.services.budget import BudgetService
from backend.services.dashboard import DashboardService
from backend.services.distribution import (
    DistributionRepositoryProtocol,
    DistributionService,
    InMemoryDistributionRepository,
)
from backend.services.food_safety import (
    FoodSafetyRepositoryProtocol,
    FoodSafetyService,
    InMemoryFoodSafetyRepository,
)
from backend.services.identity import (
    NotificationsService,
    SettingsService,
    UsersService,
)
from backend.services.menus import (
    VALID_MENU_STATUSES,
    InMemoryMenuRepository,
    MenuRepositoryProtocol,
    MenuService,
)
from backend.services.nutrition import (
    FoodCompositionRepositoryProtocol,
    InMemoryFoodCompositionRepository,
    NutritionService,
    get_default_verified_tkpi_items,
)
from backend.services.production import (
    VALID_PRODUCTION_STATUSES,
    InMemoryProductionRepository,
    ProductionRepositoryProtocol,
    ProductionService,
    get_default_production_timeline,
)
from backend.services.reports import (
    InMemoryReportRepository,
    ReportRepositoryProtocol,
    ReportService,
)

__all__ = [
    "BENEFICIARY_CATEGORIES",
    "VALID_STATUSES",
    "BeneficiaryRepositoryProtocol",
    "BeneficiaryService",
    "InMemoryBeneficiaryRepository",
    "detect_identifier_type",
    "VALID_MENU_STATUSES",
    "MenuRepositoryProtocol",
    "MenuService",
    "InMemoryMenuRepository",
    "FoodCompositionRepositoryProtocol",
    "NutritionService",
    "InMemoryFoodCompositionRepository",
    "get_default_verified_tkpi_items",
    "VALID_PRODUCTION_STATUSES",
    "ProductionRepositoryProtocol",
    "ProductionService",
    "InMemoryProductionRepository",
    "get_default_production_timeline",
    "DistributionRepositoryProtocol",
    "DistributionService",
    "InMemoryDistributionRepository",
    "FoodSafetyRepositoryProtocol",
    "FoodSafetyService",
    "InMemoryFoodSafetyRepository",
    "ReportRepositoryProtocol",
    "ReportService",
    "InMemoryReportRepository",
    "BudgetService",
    "DashboardService",
    "UsersService",
    "NotificationsService",
    "SettingsService",
]
