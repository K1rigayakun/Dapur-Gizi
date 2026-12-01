/**
 * DapurGizi — Modular View Router (js/router.js)
 * Coordinates navigation across all 12 application modules with RBAC enforcement.
 */

import { store } from './state.js';
import { canAccessModule } from './utils/permissions.js';
import { showToast } from './components/toast.js';

import { renderDashboardPage } from './pages/dashboard.js';
import { renderBeneficiariesPage } from './pages/beneficiaries.js';
import { renderMenusPage } from './pages/menus.js';
import { renderProductionPage } from './pages/production.js';
import { renderBudgetPage } from './pages/budget.js';
import { renderDistributionPage } from './pages/distribution.js';
import { renderFoodSafetyPage } from './pages/food-safety.js';
import { renderReportsPage } from './pages/reports.js';
import { renderUsersPage } from './pages/users.js';
import { renderNotificationsPage } from './pages/notifications.js';
import { renderSettingsPage } from './pages/settings.js';

export const ROUTE_RENDERERS = {
  dashboard: renderDashboardPage,
  beneficiaries: renderBeneficiariesPage,
  menus: renderMenusPage,
  production: renderProductionPage,
  budget: renderBudgetPage,
  distribution: renderDistributionPage,
  'food-safety': renderFoodSafetyPage,
  reports: renderReportsPage,
  users: renderUsersPage,
  notifications: renderNotificationsPage,
  settings: renderSettingsPage
};

const ROUTE_TITLES = {
  dashboard: 'Beranda Operasional',
  beneficiaries: 'Penerima Manfaat',
  menus: 'Menu & Standar Gizi',
  production: 'Produksi Harian',
  distribution: 'Distribusi & Rute',
  'food-safety': 'Keamanan Pangan & SLHS',
  budget: 'Anggaran & Insentif',
  reports: 'Laporan & Ekspor',
  users: 'Manajemen Pengguna',
  notifications: 'Pusat Notifikasi',
  settings: 'Pengaturan Sistem'
};

let latestNavToken = 0;

function renderRouteLoadingSkeleton(hostEl, routeId) {
  const title = ROUTE_TITLES[routeId] || 'Halaman';
  hostEl.innerHTML = `
    <div class="page-header">
      <div class="page-header__title-group">
        <span class="page-header__eyebrow">MEMUAT HALAMAN</span>
        <h1 class="page-header__title">${title}</h1>
      </div>
    </div>
    <div class="grid-12 mb-4">
      <div class="col-3 glass-panel"><div class="dg-skeleton" style="height:82px;"></div></div>
      <div class="col-3 glass-panel"><div class="dg-skeleton" style="height:82px;"></div></div>
      <div class="col-3 glass-panel"><div class="dg-skeleton" style="height:82px;"></div></div>
      <div class="col-3 glass-panel"><div class="dg-skeleton" style="height:82px;"></div></div>
    </div>
    <div class="glass-panel"><div class="dg-skeleton" style="height:220px;"></div></div>
  `;
}

export async function navigateTo(routeId, contentMountEl, onRouteChanged) {
  if (!contentMountEl) return;
  const userRole = store.state.session?.user?.role || '';

  if (!canAccessModule(userRole, routeId, store.state.roleMatrix)) {
    showToast({
      title: 'Akses Modul Dibatasi',
      message: `Peran "${userRole || 'Tidak Dikenal'}" tidak memiliki izin mengakses modul tersebut.`,
      type: 'warning'
    });
    routeId = 'dashboard';
  }

  const navToken = ++latestNavToken;
  const renderer = ROUTE_RENDERERS[routeId] || renderDashboardPage;
  store.setRoute(routeId);

  if (typeof onRouteChanged === 'function') {
    onRouteChanged(routeId);
  }

  const hostEl = document.createElement('div');
  hostEl.dataset.routeHost = routeId;
  // Mount host synchronously so animations & SVG measurements run against live DOM and stale clicks cannot bleed in
  contentMountEl.replaceChildren(hostEl);

  let rendered = false;
  // Show target skeleton after 25ms if live backend fetch is still in flight; instant cache hits skip skeleton flash
  const skelTimer = setTimeout(() => {
    if (!rendered && navToken === latestNavToken && hostEl.isConnected) {
      renderRouteLoadingSkeleton(hostEl, routeId);
    }
  }, 25);

  try {
    await renderer(hostEl, (nextRoute) => navigateTo(nextRoute, contentMountEl, onRouteChanged));
  } finally {
    rendered = true;
    clearTimeout(skelTimer);
  }
}
