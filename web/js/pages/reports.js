/**
 * DapurGizi — Module I: Reports & Export (js/pages/reports.js)
 * Implements:
 * - Report overview & 5 report categories (Production, Beneficiary, Financial, Distribution, Food Safety)
 * - Date range filters
 * - Live report preview table
 * - Export to CSV compatible with Microsoft Excel (UTF-8 BOM)
 * - Printable official report view with Save as PDF support (window.print + @media print)
 */

import { renderIcon } from '../components/icon.js';
import { callApi } from '../services/api.js';
import { store } from '../state.js';
import { showToast } from '../components/toast.js';
import { downloadCsvFile, escapeHtml, formatDateID } from '../utils/format.js';
import { animatePageEnter, bindInteractiveButtons } from '../utils/motion.js';

function getDefaultMonthPeriod() {
  const ref = (store.state.selectedOperationDate || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const [y, m] = ref.split('-').map(Number);
  const lastDay = y && m ? new Date(y, m, 0).getDate() : 30;
  return {
    startDate: `${ref}-01`,
    endDate: `${ref}-${String(lastDay).padStart(2, '0')}`
  };
}

const defaultPeriod = getDefaultMonthPeriod();
const reportState = {
  reportType: 'production',
  startDate: defaultPeriod.startDate,
  endDate: defaultPeriod.endDate
};

const REPORT_TYPES = [
  { id: 'production', label: 'Laporan Produksi Harian', icon: 'chef-hat' },
  { id: 'beneficiaries', label: 'Laporan Penerima Manfaat', icon: 'users' },
  { id: 'financial', label: 'Laporan Realisasi Keuangan', icon: 'wallet' },
  { id: 'distribution', label: 'Laporan Distribusi & Rute', icon: 'truck' },
  { id: 'food-safety', label: 'Laporan Keamanan Pangan & SLHS', icon: 'shield-check' }
];

export async function renderReportsPage(containerEl) {
  if (!containerEl) return;
  const [res, settingsRes] = await Promise.all([
    callApi('reports_generate', reportState),
    callApi('settings_get')
  ]);

  const unitSettings = settingsRes && settingsRes.success && settingsRes.data ? settingsRes.data.settings || {} : {};
  const unitName = unitSettings.unitName || store.state.unitName || store.state.session?.user?.unit || 'Satuan Pelayanan Pemenuhan Gizi (SPPG)';
  const headName = unitSettings.headName || store.state.session?.user?.name || 'Kepala SPPG';
  const city = unitSettings.city || 'Wilayah Operasional SPPG';
  const isDemo = store.state.backendMode === 'DEMO';

  if (!res.success) {
    containerEl.innerHTML = `
      <div class="page-header">
        <div class="page-header__title-group">
          <span class="page-header__eyebrow">${renderIcon('file-bar-chart', { size: 14 })} PUSAT PELAPORAN & DOKUMEN EKSPOR</span>
          <h1 class="page-header__title">Laporan Operasional & Ekspor Data SPPG</h1>
        </div>
      </div>
      <div class="dg-state-box">
        <p class="text-danger">${escapeHtml(res.error)}</p>
        <button type="button" class="btn btn-primary btn-sm mt-2" id="rep-error-reset-btn">Reset Periode & Muat Ulang</button>
      </div>
    `;
    containerEl.querySelector('#rep-error-reset-btn')?.addEventListener('click', () => {
      reportState.reportType = 'production';
      reportState.startDate = '2026-11-01';
      reportState.endDate = '2026-11-30';
      renderReportsPage(containerEl);
    });
    return;
  }

  const rep = res.data;

  containerEl.innerHTML = `
    <div class="page-header">
      <div class="page-header__title-group">
        <span class="page-header__eyebrow">${renderIcon('file-bar-chart', { size: 14 })} PUSAT PELAPORAN & DOKUMEN EKSPOR</span>
        <h1 class="page-header__title">Laporan Operasional & Ekspor Data SPPG</h1>
        <p class="page-header__subtitle">
          Pratinjau laporan lintas modul dengan filter periode tanggal, unduh CSV kompatibel Microsoft Excel, atau cetak ke dokumen PDF.
        </p>
      </div>
      <div class="page-header__actions">
        <button type="button" class="btn btn-secondary btn-liquid" id="rep-print-pdf-btn">
          ${renderIcon('printer', { size: 16 })}
          <span>Cetak / Simpan sebagai PDF</span>
        </button>
        <button type="button" class="btn btn-primary btn-liquid btn-magnetic" id="rep-export-csv-btn">
          ${renderIcon('download', { size: 16 })}
          <span>Ekspor CSV (Kompatibel Excel)</span>
        </button>
      </div>
    </div>

    <!-- Report Type Selector & Date Filter Bar -->
    <div class="glass-panel anim-section mb-4 no-print">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${REPORT_TYPES.map(
            (rt) => `
            <button
              type="button"
              class="btn ${reportState.reportType === rt.id ? 'btn-primary' : 'btn-secondary'} btn-sm btn-liquid rep-type-btn"
              data-type="${rt.id}"
            >
              ${renderIcon(rt.icon, { size: 14 })}
              <span>${escapeHtml(rt.label)}</span>
            </button>
          `
          ).join('')}
        </div>

        <div style="display:flex;align-items:center;gap:8px;">
          <label style="font-size:12px;font-weight:600;color:var(--text-secondary);">Periode:</label>
          <input type="date" id="rep-start-date" class="form-input" style="width:142px;height:34px;" value="${escapeHtml(reportState.startDate)}" />
          <span>s/d</span>
          <input type="date" id="rep-end-date" class="form-input" style="width:142px;height:34px;" value="${escapeHtml(reportState.endDate)}" />
          <button type="button" class="btn btn-secondary btn-sm btn-liquid" id="rep-apply-filter-btn">
            ${renderIcon('filter', { size: 14 })} Terapkan
          </button>
        </div>
      </div>
    </div>

    <!-- Printable Report Preview Document -->
    <div class="glass-panel anim-section" id="printable-report-area">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid var(--color-primary);padding-bottom:14px;margin-bottom:16px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="assets/images/logo-dapurgizi.svg" alt="DapurGizi" style="width:44px;height:44px;" />
          <div>
            <div style="font-size:11px;font-weight:800;color:var(--color-primary);letter-spacing:0.06em;">
              SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) — ${escapeHtml(unitName)}
            </div>
            <h2 style="font-size:18px;font-weight:800;color:var(--text-primary);">${escapeHtml(rep.title)}</h2>
            <div style="font-size:12px;color:var(--text-secondary);">Periode Laporan: <strong>${escapeHtml(rep.period)}</strong></div>
          </div>
        </div>
        <div style="text-align:right;font-size:11.5px;color:var(--text-secondary);">
          <div>Kode Dokumen: <strong>DOC-SPPG-${reportState.reportType.toUpperCase()}-2026</strong></div>
          <div>Jumlah Baris Data: <strong>${rep.rows.length} Rekor</strong></div>
        </div>
      </div>

      <div class="dg-table-wrapper">
        <table class="dg-table">
          <thead>
            <tr>
              ${rep.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${
              rep.rows.length === 0
                ? `<tr><td colspan="${rep.headers.length}" class="text-center">Tidak ada data pada rentang tanggal ini.</td></tr>`
                : rep.rows
                    .map(
                      (row) => `
                  <tr>
                    ${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}
                  </tr>
                `
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <div style="margin-top:20px;display:flex;justify-content:space-between;align-items:flex-end;font-size:12px;color:var(--text-secondary);">
        <div>
          Dicetak melalui Sistem Manajemen DapurGizi • ${isDemo ? 'Simulasi Operasional' : 'Data Operasional SPPG'}
        </div>
        <div style="text-align:center;min-width:200px;">
          <div>${escapeHtml(city)}, ${formatDateID(store.state.selectedOperationDate)}</div>
          <div style="margin-top:36px;font-weight:700;color:var(--text-primary);border-top:1px solid var(--border-strong);padding-top:4px;">
            ${escapeHtml(headName)} (Kepala SPPG)
          </div>
        </div>
      </div>
    </div>
  `;

  animatePageEnter(containerEl);
  bindInteractiveButtons(containerEl);

  containerEl.querySelectorAll('.rep-type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      reportState.reportType = btn.getAttribute('data-type');
      renderReportsPage(containerEl);
    });
  });

  containerEl.querySelector('#rep-apply-filter-btn')?.addEventListener('click', () => {
    const nextStart = containerEl.querySelector('#rep-start-date').value;
    const nextEnd = containerEl.querySelector('#rep-end-date').value;
    if (!nextStart || !nextEnd) {
      showToast({ title: 'Filter Tidak Lengkap', message: 'Tanggal awal dan akhir wajib diisi.', type: 'warning' });
      return;
    }
    if (nextStart > nextEnd) {
      showToast({ title: 'Rentang Tanggal Tidak Valid', message: 'Tanggal awal tidak boleh lebih besar dari tanggal akhir.', type: 'warning' });
      return;
    }
    reportState.startDate = nextStart;
    reportState.endDate = nextEnd;
    showToast({
      title: 'Filter Periode Diterapkan',
      message: `Menampilkan laporan periode ${reportState.startDate} s/d ${reportState.endDate}.`,
      type: 'info'
    });
    renderReportsPage(containerEl);
  });

  const exportBtn = containerEl.querySelector('#rep-export-csv-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', async () => {
      exportBtn.disabled = true;
      const expRes = await callApi('reports_export', reportState);
      exportBtn.disabled = false;
      if (!expRes.success) {
        showToast({ title: 'Gagal Mengekspor CSV', message: expRes.error, type: 'danger' });
        return;
      }
      const d = expRes.data || rep;
      if (typeof d.content === 'string') {
        const blob = new Blob([d.content], { type: d.mimeType || 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = d.filename || `DapurGizi_Laporan_${d.reportType}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        downloadCsvFile(
          `DapurGizi_Laporan_${d.reportType}_${reportState.startDate}_${reportState.endDate}.csv`,
          d.headers,
          d.rows
        );
      }
      showToast({
        title: 'File CSV Berhasil Diunduh',
        message: `${d.title} (${(d.rows || []).length} baris) telah diekspor dalam format UTF-8 CSV kompatibel Excel.`,
        type: 'success'
      });
    });
  }

  containerEl.querySelector('#rep-print-pdf-btn')?.addEventListener('click', () => {
    showToast({
      title: 'Membuka Dialog Cetak / Simpan PDF',
      message: 'Pilih destinasi "Save as PDF" pada dialog cetak untuk menyimpan laporan resmi.',
      type: 'info'
    });
    setTimeout(() => {
      window.print();
    }, 250);
  });
}
