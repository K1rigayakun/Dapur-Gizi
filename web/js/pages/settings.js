/**
 * DapurGizi — Module L: System Settings & Eel Integration Control (js/pages/settings.js)
 * Implements:
 * - Light mode & Dark mode with localStorage persistence
 * - Explicit Backend Mode Switch (DEMO MODE vs PYTHON EEL PRODUCTION MODE) + Eel Bridge Diagnostic
 * - General SPPG unit preferences & Notification settings
 * - Operational & Budget parameter settings
 * - Reset Demo Data utility
 */

import { renderIcon } from '../components/icon.js';
import { callApi, isEelAvailable } from '../services/api.js';
import { resetDemoDatabase } from '../services/mock-api.js';
import { store } from '../state.js';
import { canPerformAction } from '../utils/permissions.js';
import { showToast } from '../components/toast.js';
import { extractFormData } from '../components/form.js';
import { escapeHtml } from '../utils/format.js';
import { animatePageEnter, bindInteractiveButtons } from '../utils/motion.js';

export async function renderSettingsPage(containerEl) {
  if (!containerEl) return;
  const eelDetected = isEelAvailable();
  store.setEelConnected(eelDetected);

  const userRole = store.state.session?.user?.role || '';
  const canManageSettings = canPerformAction(userRole, 'canManageSettings', store.state.roleMatrix);
  const canConfigureBudget = canPerformAction(userRole, 'canConfigureBudget', store.state.roleMatrix);
  const canSaveAny = canManageSettings || canConfigureBudget;

  const res = await callApi('settings_get');
  const settingsData = res.success && res.data?.settings ? res.data.settings : null;
  const budgetParams = res.success && res.data?.budgetParameters ? res.data.budgetParameters : null;
  if (settingsData?.unitName) {
    store.setUnitName(settingsData.unitName);
  }

  const { theme, backendMode, productionLocked } = store.state;
  const isDemo = !productionLocked && backendMode === 'DEMO';

  containerEl.innerHTML = `
    <div class="page-header">
      <div class="page-header__title-group">
        <span class="page-header__eyebrow">${renderIcon('settings', { size: 14 })} KONFIGURASI SISTEM &amp; UNIT SPPG</span>
        <h1 class="page-header__title">Pengaturan Aplikasi, Tema &amp; Operasional</h1>
        <p class="page-header__subtitle">
          Atur tema antarmuka (Terang/Gelap), identitas unit SPPG, serta parameter batas anggaran.
        </p>
      </div>
      <div class="page-header__actions">
        ${
          isDemo
            ? `
          <button type="button" class="btn btn-secondary btn-liquid" id="set-reset-demo-btn">
            ${renderIcon('refresh-cw', { size: 16 })}
            <span>Reset Data Simulasi Demo</span>
          </button>
        `
            : ''
        }
      </div>
    </div>

    <div class="grid-12 mb-4 anim-section">
      <!-- Theme & Appearance Card -->
      <div class="col-6 glass-panel">
        <div class="glass-panel__header">
          <div>
            <h2 class="glass-panel__title">${renderIcon('sun', { size: 18 })} Tema Visual (Fresh Nusantara Glass)</h2>
            <p class="glass-panel__subtitle">Preferensi disimpan otomatis pada penyimpanan lokal perangkat</p>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <button
            type="button"
            class="glass-panel theme-choice-btn"
            data-theme-val="light"
            style="cursor:pointer;text-align:left;border-color:${theme === 'light' ? 'var(--color-primary)' : 'var(--border-subtle)'};"
          >
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <strong>Mode Terang (Light)</strong>
              ${renderIcon('sun', { size: 18 })}
            </div>
            <p style="font-size:12px;color:var(--text-secondary);margin-top:6px;">
              Latar #F5FBF8 bersih dengan aksen Hijau Nusantara #12805C.
            </p>
          </button>

          <button
            type="button"
            class="glass-panel theme-choice-btn"
            data-theme-val="dark"
            style="cursor:pointer;text-align:left;border-color:${theme === 'dark' ? 'var(--color-primary)' : 'var(--border-subtle)'};"
          >
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <strong>Mode Gelap (Dark)</strong>
              ${renderIcon('moon', { size: 18 })}
            </div>
            <p style="font-size:12px;color:var(--text-secondary);margin-top:6px;">
              Latar #0A1F1A nyaman untuk pemantauan dapur shift dini hari (03:00 WIB).
            </p>
          </button>
        </div>
      </div>

      <!-- Session Security & Service Status Card -->
      <div class="col-6 glass-panel">
        <div class="glass-panel__header">
          <div>
            <h2 class="glass-panel__title">${renderIcon('shield-check', { size: 18 })} Keamanan &amp; Layanan Operasional</h2>
            <p class="glass-panel__subtitle">Status koneksi layanan dan perlindungan akses unit SPPG</p>
          </div>
          <span class="badge ${eelDetected ? 'badge-success' : 'badge-warning'}">
            ${eelDetected ? 'Layanan Terhubung' : 'Layanan Belum Siap'}
          </span>
        </div>

        <div style="display:flex;gap:10px;margin-bottom:12px;">
          ${
            productionLocked
              ? `
            <div class="btn btn-primary" style="flex:1;cursor:default;">
              ${renderIcon('shield-check', { size: 16 })} Terhubung ke Basis Data SPPG Aktif
            </div>
          `
              : `
            <button
              type="button"
              class="btn ${backendMode === 'DEMO' ? 'btn-primary' : 'btn-secondary'} btn-liquid"
              id="mode-switch-demo"
              style="flex:1;"
            >
              ${renderIcon('database', { size: 16 })} Simulasi Lokal
            </button>
            <button
              type="button"
              class="btn ${backendMode === 'PRODUCTION' ? 'btn-primary' : 'btn-secondary'} btn-liquid"
              id="mode-switch-prod"
              style="flex:1;"
            >
              ${renderIcon('shield-check', { size: 16 })} Layanan Utama
            </button>
          `
          }
        </div>

        <p style="font-size:12px;color:var(--text-secondary);">
          <strong>Perlindungan Akses:</strong> Sesi dan hak akses diverifikasi berdasarkan peran pengguna aktif pada server. Data sensitif tidak disimpan secara terbuka di antarmuka perangkat.
        </p>
      </div>
    </div>

    <!-- Operational & Financial Configuration Form -->
    <div class="glass-panel anim-section">
      <div class="glass-panel__header">
        <h2 class="glass-panel__title">${renderIcon('building', { size: 18 })} Konfigurasi Identitas Unit SPPG & Parameter Anggaran</h2>
      </div>

      ${
        !res.success
          ? `
        <div class="dg-state-box" style="border-color:rgba(239,68,68,0.45);background:rgba(239,68,68,0.06);">
          <div style="color:var(--color-danger);">${renderIcon('alert-circle', { size: 28 })}</div>
          <strong>Gagal Memuat Konfigurasi Backend</strong>
          <p class="text-danger" style="font-size:13px;">${escapeHtml(res.error)}</p>
        </div>
      `
          : `
        <form id="settings-master-form" class="form-grid" novalidate>
          <div class="form-group">
            <label class="form-label">Nama Unit Operasional SPPG</label>
            <input type="text" name="unitName" class="form-input" value="${escapeHtml(settingsData.unitName)}" ${canManageSettings ? 'required' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Kode Registrasi Unit SPPG</label>
            <input type="text" name="unitCode" class="form-input font-mono" value="${escapeHtml(settingsData.unitCode)}" ${canManageSettings ? 'required' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Nama Kepala SPPG Penanggung Jawab</label>
            <input type="text" name="headName" class="form-input" value="${escapeHtml(settingsData.headName || '')}" ${canManageSettings ? '' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Kota / Wilayah Layanan</label>
            <input type="text" name="city" class="form-input" value="${escapeHtml(settingsData.city || '')}" ${canManageSettings ? '' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Jam Mulai Shift Masak Dini Hari</label>
            <input type="text" name="defaultShiftStart" class="form-input" value="${escapeHtml(settingsData.defaultShiftStart || '03:00 WIB')}" ${canManageSettings ? '' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Interval Refresh Otomatis (5–3600 dtk)</label>
            <input type="number" name="autoRefreshIntervalSec" class="form-input" min="5" max="3600" value="${Number(settingsData.autoRefreshIntervalSec ?? 60)}" ${canManageSettings ? '' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Pagu Bahan Pangan / Porsi (Rp)${budgetParams.isDemoConfig ? ' [DEMO]' : ''}</label>
            <input type="number" name="standardFoodCostCeilingPerPortion" class="form-input" min="0" value="${Number(budgetParams.standardFoodCostCeilingPerPortion ?? 0)}" ${canConfigureBudget ? 'required' : 'disabled'} />
          </div>
          <div class="form-group">
            <label class="form-label">Pagu Biaya Operasional / Porsi (Rp)${budgetParams.isDemoConfig ? ' [DEMO]' : ''}</label>
            <input type="number" name="standardOperationalCostCeilingPerPortion" class="form-input" min="0" value="${Number(budgetParams.standardOperationalCostCeilingPerPortion ?? 0)}" ${canConfigureBudget ? 'required' : 'disabled'} />
          </div>
          <div class="form-group form-group--full" style="display:flex;gap:20px;flex-wrap:wrap;">
            <label style="display:inline-flex;align-items:center;gap:8px;cursor:${canManageSettings ? 'pointer' : 'not-allowed'};font-weight:600;">
              <input type="checkbox" name="enableDesktopToast" ${settingsData.enableDesktopToast ? 'checked' : ''} ${canManageSettings ? '' : 'disabled'} />
              <span>Aktifkan Notifikasi Pop-up (Toast) Real-Time</span>
            </label>
            <label style="display:inline-flex;align-items:center;gap:8px;cursor:${canManageSettings ? 'pointer' : 'not-allowed'};font-weight:600;">
              <input type="checkbox" name="enableSoundAlerts" ${settingsData.enableSoundAlerts ? 'checked' : ''} ${canManageSettings ? '' : 'disabled'} />
              <span>Aktifkan Peringatan Suara Dapur</span>
            </label>
          </div>
          ${
            canSaveAny
              ? `
            <div class="form-group form-group--full" style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary btn-liquid btn-magnetic">
                ${renderIcon('check', { size: 16 })} Simpan Pengaturan yang Diizinkan
              </button>
            </div>
          `
              : `<div class="form-group form-group--full" style="font-size:12px;color:var(--text-secondary);">Peran <strong>${escapeHtml(userRole)}</strong> hanya memiliki akses baca terhadap konfigurasi unit dan anggaran.</div>`
          }
        </form>
      `
      }
    </div>
  `;

  animatePageEnter(containerEl);
  bindInteractiveButtons(containerEl);

  containerEl.querySelectorAll('.theme-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-theme-val');
      store.setTheme(val);
      renderSettingsPage(containerEl);
    });
  });

  containerEl.querySelector('#mode-switch-demo')?.addEventListener('click', () => {
    store.setBackendMode('DEMO');
    showToast({
      title: 'Mode Demo Aktif',
      message: 'Aplikasi menggunakan simulasi data lokal (mock-api.js).',
      type: 'info'
    });
    renderSettingsPage(containerEl);
  });

  containerEl.querySelector('#mode-switch-prod')?.addEventListener('click', () => {
    store.setBackendMode('PRODUCTION');
    showToast({
      title: 'Layanan Operasional Aktif',
      message: eelDetected
        ? 'Terhubung ke layanan utama aplikasi.'
        : 'Peringatan: Layanan utama belum merespons.',
      type: eelDetected ? 'success' : 'warning'
    });
    renderSettingsPage(containerEl);
  });

  containerEl.querySelector('#set-reset-demo-btn')?.addEventListener('click', () => {
    resetDemoDatabase();
    showToast({
      title: 'Data Simulasi Demo Direset',
      message: 'Seluruh data contoh SPPG telah dikembalikan ke kondisi awal.',
      type: 'success'
    });
    renderSettingsPage(containerEl);
  });

  const formEl = containerEl.querySelector('#settings-master-form');
  if (formEl && canSaveAny) {
    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!formEl.reportValidity()) return;
      const raw = extractFormData(formEl);
      const payload = {};

      if (canManageSettings) {
        const interval = Number(raw.autoRefreshIntervalSec);
        if (raw.autoRefreshIntervalSec === '' || Number.isNaN(interval) || interval < 5 || interval > 3600) {
          showToast({ title: 'Validasi Pengaturan', message: 'Interval refresh harus antara 5 dan 3600 detik.', type: 'warning' });
          return;
        }
        payload.settings = {
          unitName: raw.unitName,
          unitCode: raw.unitCode,
          headName: raw.headName,
          city: raw.city,
          defaultShiftStart: raw.defaultShiftStart,
          autoRefreshIntervalSec: Math.round(interval),
          enableSoundAlerts: Boolean(raw.enableSoundAlerts),
          enableDesktopToast: Boolean(raw.enableDesktopToast)
        };
      }

      if (canConfigureBudget) {
        const foodCeiling = Number(raw.standardFoodCostCeilingPerPortion);
        const opCeiling = Number(raw.standardOperationalCostCeilingPerPortion);
        if (
          raw.standardFoodCostCeilingPerPortion === '' || Number.isNaN(foodCeiling) || foodCeiling < 0 ||
          raw.standardOperationalCostCeilingPerPortion === '' || Number.isNaN(opCeiling) || opCeiling < 0
        ) {
          showToast({ title: 'Validasi Parameter Anggaran', message: 'Nilai pagu bahan pangan & operasional wajib angka >= 0.', type: 'warning' });
          return;
        }
        payload.budgetParameters = {
          standardFoodCostCeilingPerPortion: foodCeiling,
          standardOperationalCostCeilingPerPortion: opCeiling
        };
      }

      const upd = await callApi('settings_update', payload);
      if (upd.success) {
        if (upd.data?.settings?.unitName) {
          store.setUnitName(upd.data.settings.unitName);
        }
        showToast({
          title: 'Pengaturan Disimpan',
          message: 'Konfigurasi unit SPPG dan parameter anggaran berhasil diperbarui.',
          type: 'success'
        });
        renderSettingsPage(containerEl);
      } else {
        showToast({ title: 'Gagal Menyimpan Pengaturan', message: upd.error, type: 'danger' });
      }
    });
  }
}
