/**
 * DapurGizi — Module D: Menu & Nutrition Planner (js/pages/menus.js)
 * Implements:
 * - Weekly menu planner & navigation
 * - Daily menu cards with drag-and-drop reordering powered by Anime.js v4 (`createDraggable`)
 * - Menu detail drawer (ingredients, gramasi, portion configuration, nutritional summary)
 * - Create & Edit menu modals
 * - Approval submission, Approval/Rejection, and Revision request workflows
 * - Note: Nutritional figures are presented as per-menu dietitian calculations without inventing legal thresholds.
 */

import { renderIcon } from '../components/icon.js';
import { callApi } from '../services/api.js';
import { store } from '../state.js';
import { canPerformAction } from '../utils/permissions.js';
import { openModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';
import { extractFormData } from '../components/form.js';
import { formatNumber, formatRupiah, escapeHtml } from '../utils/format.js';
import { animatePageEnter, bindInteractiveButtons, createDraggable } from '../utils/motion.js';

let selectedWeek = 'ALL';

export async function renderMenusPage(containerEl) {
  if (!containerEl) return;
  const userRole = store.state.session?.user?.role || '';
  const canApprove = canPerformAction(userRole, 'canApproveMenu', store.state.roleMatrix);
  const canManage = canPerformAction(userRole, 'canManageMenus', store.state.roleMatrix);

  const [allRes, filteredRes] = await Promise.all([
    callApi('menus_list', { weekLabel: 'ALL' }),
    callApi('menus_list', { weekLabel: selectedWeek })
  ]);
  if (!filteredRes.success || !allRes.success) {
    const err = !filteredRes.success ? filteredRes.error : allRes.error;
    containerEl.innerHTML = `<div class="dg-state-box"><p class="text-danger">${escapeHtml(err)}</p></div>`;
    return;
  }
  const allMenus = allRes.data.items || [];
  const weekLabels = Array.from(new Set(allMenus.map((m) => m.weekLabel).filter(Boolean)));
  const menus = filteredRes.data.items || [];

  const avgCalories =
    menus.length > 0 ? Math.round(menus.reduce((s, m) => s + Number(m.caloriesKcal || 0), 0) / menus.length) : 0;
  const avgProtein =
    menus.length > 0
      ? (menus.reduce((s, m) => s + Number(m.proteinGram || 0), 0) / menus.length).toFixed(1)
      : '0.0';
  const approvedCount = menus.filter((m) => m.status === 'Disetujui').length;

  containerEl.innerHTML = `
    <div class="page-header">
      <div class="page-header__title-group">
        <span class="page-header__eyebrow">${renderIcon('utensils', { size: 14 })} SIKLUS MENU & KOMPOSISI GIZI</span>
        <h1 class="page-header__title">Perencanaan Menu Mingguan & Nutrisi</h1>
        <p class="page-header__subtitle">
          Susun komposisi bahan pangan, gramasi porsi, kalkulasi makronutrien (kalori, protein, karbohidrat, lemak), dan alur persetujuan menu.
        </p>
      </div>
      <div class="page-header__actions">
        <select id="menu-week-filter" class="form-select" style="width:auto;min-width:190px;" aria-label="Filter Siklus Minggu">
          <option value="ALL" ${selectedWeek === 'ALL' ? 'selected' : ''}>Semua Siklus Mingguan (${allMenus.length})</option>
          ${weekLabels
            .map((wl) => `<option value="${escapeHtml(wl)}" ${selectedWeek === wl ? 'selected' : ''}>${escapeHtml(wl)}</option>`)
            .join('')}
        </select>
        <button type="button" class="btn btn-secondary btn-liquid" id="menu-nutrition-calc-btn" title="Hitung makronutrien dari komposisi bahan TKPI 2019">
          ${renderIcon('calculator', { size: 15 })}
          <span>Kalkulator Gizi (TKPI)</span>
        </button>
        ${
          canManage
            ? `
          <button type="button" class="btn btn-secondary btn-liquid" id="menu-shuffle-order-btn" title="Tukar urutan hari layanan">
            ${renderIcon('arrow-up-down', { size: 15 })}
            <span>Urutkan Siklus</span>
          </button>
          <button type="button" class="btn btn-primary btn-liquid btn-magnetic" id="menu-create-btn">
            ${renderIcon('plus', { size: 16 })}
            <span>Buat Menu Harian</span>
          </button>
        `
            : ''
        }
      </div>
    </div>

    <!-- Nutritional Summary Banner -->
    <div class="grid-12 mb-4 anim-section">
      <div class="col-4 glass-panel" style="padding:16px 18px;">
        <div class="text-muted" style="font-size:12px;font-weight:600;">Rata-Rata Energi Siklus Mingguan</div>
        <div style="font-size:24px;font-weight:800;color:var(--color-primary);margin-top:4px;">
          ${formatNumber(avgCalories)} kkal <span style="font-size:12px;color:var(--text-secondary);font-weight:600;">/ porsi saji</span>
        </div>
        <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;">
          Dihitung dari komposisi gramasi bahan pangan pada setiap kartu menu.
        </div>
      </div>

      <div class="col-4 glass-panel" style="padding:16px 18px;">
        <div class="text-muted" style="font-size:12px;font-weight:600;">Rata-Rata Protein Hewani & Nabati</div>
        <div style="font-size:24px;font-weight:800;color:var(--text-primary);margin-top:4px;">
          ${avgProtein} gram <span style="font-size:12px;color:var(--text-secondary);font-weight:600;">/ porsi saji</span>
        </div>
        <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;">
          Kombinasi ayam, ikan tanpa duri, daging sapi, telur, tahu, dan tempe.
        </div>
      </div>

      <div class="col-4 glass-panel" style="padding:16px 18px;">
        <div class="text-muted" style="font-size:12px;font-weight:600;">Status Verifikasi Menu Mingguan</div>
        <div style="font-size:24px;font-weight:800;color:var(--text-primary);margin-top:4px;">
          ${approvedCount} / ${menus.length} <span style="font-size:12px;color:var(--color-success);font-weight:700;">Menu Disetujui</span>
        </div>
        <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;">
          Tarik kartu (drag) untuk simulasi penyesuaian urutan hari siklus.
        </div>
      </div>
    </div>

    <!-- Weekly Menu Cards Grid -->
    <div class="menu-week-grid anim-section" id="menu-cards-grid">
      ${menus
        .map((m) => {
          const badgeClass =
            m.status === 'Disetujui'
              ? 'badge-success'
              : m.status === 'Menunggu Persetujuan'
              ? 'badge-warning'
              : m.status === 'Perlu Revisi'
              ? 'badge-danger'
              : 'badge-neutral';
          return `
            <div class="menu-day-card" data-menu-id="${escapeHtml(m.id)}">
              <div class="menu-day-card__day">
                <span>${escapeHtml(m.dayName)} • ${escapeHtml(m.date)}</span>
                ${
                  canManage
                    ? `<span class="drag-handle" title="Geser kartu (Anime.js v4 Draggable)" style="color:var(--text-muted);">
                  ${renderIcon('grip-vertical', { size: 15 })}
                </span>`
                    : ''
                }
              </div>

              <div>
                <span class="badge ${badgeClass}">${escapeHtml(m.status)}</span>
              </div>

              <h3 class="menu-day-card__title">${escapeHtml(m.name)}</h3>

              <div class="menu-nutrition-pills">
                <div class="menu-nutrition-pill">
                  <div class="text-muted">Energi</div>
                  <strong>${m.caloriesKcal} kkal</strong>
                </div>
                <div class="menu-nutrition-pill">
                  <div class="text-muted">Protein</div>
                  <strong>${m.proteinGram} g</strong>
                </div>
                <div class="menu-nutrition-pill">
                  <div class="text-muted">Karbo / Lemak</div>
                  <strong>${m.carbsGram}g / ${m.fatGram}g</strong>
                </div>
                <div class="menu-nutrition-pill">
                  <div class="text-muted">Target Porsi</div>
                  <strong>${formatNumber(m.plannedPortions)}</strong>
                </div>
              </div>

              <div style="font-size:12px;color:var(--text-secondary);border-top:1px solid var(--border-subtle);padding-top:8px;">
                Estimasi Bahan: <strong>${formatRupiah(m.costEstimatePerPortion)} / porsi</strong>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:6px;">
                <button type="button" class="btn btn-secondary btn-sm menu-detail-btn" data-id="${escapeHtml(m.id)}" style="flex:1;">
                  ${renderIcon('eye', { size: 14 })} Detail & Bahan
                </button>
                ${
                  canManage
                    ? `
                  <button type="button" class="btn btn-secondary btn-sm menu-edit-btn" data-id="${escapeHtml(m.id)}" title="Ubah Menu">
                    ${renderIcon('edit', { size: 14 })}
                  </button>
                `
                    : ''
                }
                ${
                  canApprove && m.status !== 'Disetujui'
                    ? `
                  <button type="button" class="btn btn-primary btn-sm menu-review-btn" data-id="${escapeHtml(m.id)}" style="width:100%;">
                    ${renderIcon('check-circle', { size: 14 })} Tinjau & Setujui
                  </button>
                `
                    : ''
                }
                ${
                  canManage && (m.status === 'Draft' || m.status === 'Perlu Revisi')
                    ? `
                  <button type="button" class="btn btn-accent btn-sm menu-submit-btn" data-id="${escapeHtml(m.id)}" style="width:100%;">
                    ${renderIcon('send', { size: 14 })} Ajukan Persetujuan
                  </button>
                `
                    : ''
                }
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  animatePageEnter(containerEl);
  bindInteractiveButtons(containerEl);

  // Attach Anime.js v4 createDraggable to each menu card (only when permitted to reorder)
  if (canManage) {
    containerEl.querySelectorAll('.menu-day-card').forEach((card) => {
      createDraggable(card, {
        trigger: card.querySelector('.drag-handle') || card,
        onRelease(inst) {
          if (Math.abs(inst.deltaX) > 65) {
            const id = card.getAttribute('data-menu-id');
            const idx = menus.findIndex((m) => m.id === id);
            const swapIdx = inst.deltaX > 0 ? Math.min(menus.length - 1, idx + 1) : Math.max(0, idx - 1);
            if (swapIdx !== idx && menus[swapIdx]) {
              const orderedIds = menus.map((m) => m.id);
              const temp = orderedIds[idx];
              orderedIds[idx] = orderedIds[swapIdx];
              orderedIds[swapIdx] = temp;
              callApi('menus_reorder', { orderedIds }).then((resOrder) => {
                if (resOrder.success) {
                  showToast({
                    title: 'Urutan Siklus Menu Diperbarui',
                    message: `Urutan kartu menu telah disesuaikan.`,
                    type: 'info',
                    duration: 2200
                  });
                  renderMenusPage(containerEl);
                } else {
                  showToast({ title: 'Gagal Mengurutkan Menu', message: resOrder.error, type: 'danger' });
                  renderMenusPage(containerEl);
                }
              });
            }
          }
        }
      });
    });
  }

  // Week filter & Nutrition Calculator
  containerEl.querySelector('#menu-week-filter')?.addEventListener('change', (e) => {
    selectedWeek = e.target.value || 'ALL';
    renderMenusPage(containerEl);
  });

  const calcBtn = containerEl.querySelector('#menu-nutrition-calc-btn');
  if (calcBtn) {
    calcBtn.addEventListener('click', () => {
      openNutritionCalculatorModal(calcBtn);
    });
  }

  // Shuffle / Reverse cycle order button
  containerEl.querySelector('#menu-shuffle-order-btn')?.addEventListener('click', async () => {
    const reversedIds = [...menus].reverse().map((m) => m.id);
    const resOrder = await callApi('menus_reorder', { orderedIds: reversedIds });
    if (resOrder.success) {
      showToast({
        title: 'Siklus Menu Diurutkan Ulang',
        message: 'Urutan tampilan menu mingguan berhasil diperbarui.',
        type: 'info'
      });
      renderMenusPage(containerEl);
    } else {
      showToast({ title: 'Gagal Mengurutkan Menu', message: resOrder.error, type: 'danger' });
    }
  });

  // Create menu button
  const createBtn = containerEl.querySelector('#menu-create-btn');
  if (createBtn) {
    createBtn.addEventListener('click', () => {
      openMenuFormModal(null, createBtn, () => renderMenusPage(containerEl));
    });
  }

  // Edit menu buttons
  containerEl.querySelectorAll('.menu-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = menus.find((x) => x.id === btn.getAttribute('data-id'));
      if (m) openMenuFormModal(m, btn, () => renderMenusPage(containerEl));
    });
  });

  // Detail & Ingredient management drawer
  containerEl.querySelectorAll('.menu-detail-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = menus.find((x) => x.id === btn.getAttribute('data-id'));
      if (m) openMenuDetailDrawer(m, btn, () => renderMenusPage(containerEl));
    });
  });

  // Submit for review
  containerEl.querySelectorAll('.menu-submit-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const res = await callApi('menus_submit_for_review', { id });
      if (res.success) {
        showToast({
          title: 'Menu Diajukan',
          message: 'Menu telah dikirim untuk ditinjau oleh Kepala SPPG.',
          type: 'success'
        });
        renderMenusPage(containerEl);
      } else {
        showToast({ title: 'Gagal Mengajukan Menu', message: res.error, type: 'danger' });
      }
    });
  });

  // Review modal (Approve / Revision / Reject)
  containerEl.querySelectorAll('.menu-review-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = menus.find((x) => x.id === btn.getAttribute('data-id'));
      if (m) openMenuReviewModal(m, btn, () => renderMenusPage(containerEl));
    });
  });
}

function openMenuDetailDrawer(menu, triggerEl, onUpdated) {
  openModal({
    title: `Detail Menu & Komposisi Gizi • ${menu.dayName}`,
    size: 'drawer',
    triggerEl,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div style="padding:14px;border-radius:12px;background:var(--bg-surface-muted);border:1px solid var(--border-subtle);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="badge badge-info">${escapeHtml(menu.date)}</span>
            <span class="badge ${menu.status === 'Disetujui' ? 'badge-success' : 'badge-warning'}">${escapeHtml(menu.status)}</span>
          </div>
          <h3 style="font-size:16.5px;font-weight:800;margin-top:8px;">${escapeHtml(menu.name)}</h3>
          <p style="font-size:12px;color:var(--text-secondary);margin-top:4px;">Sasaran: ${escapeHtml(menu.targetCategory)} • Target: ${formatNumber(menu.plannedPortions)} porsi</p>
        </div>

        <div class="glass-panel" style="padding:14px;">
          <h4 style="font-size:13px;font-weight:700;margin-bottom:10px;">Ringkasan Kandungan Gizi per Porsi</h4>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center;">
            <div style="padding:8px;border-radius:8px;background:var(--bg-surface-muted);">
              <div class="text-muted" style="font-size:11px;">Kalori</div>
              <strong>${menu.caloriesKcal} kkal</strong>
            </div>
            <div style="padding:8px;border-radius:8px;background:var(--bg-surface-muted);">
              <div class="text-muted" style="font-size:11px;">Protein</div>
              <strong>${menu.proteinGram} g</strong>
            </div>
            <div style="padding:8px;border-radius:8px;background:var(--bg-surface-muted);">
              <div class="text-muted" style="font-size:11px;">Karbohidrat</div>
              <strong>${menu.carbsGram} g</strong>
            </div>
            <div style="padding:8px;border-radius:8px;background:var(--bg-surface-muted);">
              <div class="text-muted" style="font-size:11px;">Lemak</div>
              <strong>${menu.fatGram} g</strong>
            </div>
          </div>
        </div>

        <div class="glass-panel" style="padding:14px;">
          <h4 style="font-size:13px;font-weight:700;margin-bottom:10px;">Daftar Bahan Pangan & Gramasi</h4>
          <table class="dg-table">
            <thead>
              <tr>
                <th>Bahan Pangan</th>
                <th>Peran Gizi</th>
                <th class="text-right">Gramasi/Porsi</th>
              </tr>
            </thead>
            <tbody>
              ${(menu.ingredients || [])
                .map(
                  (ing) => `
                <tr>
                  <td class="font-semibold">${escapeHtml(ing.name)}</td>
                  <td>${escapeHtml(ing.role)}</td>
                  <td class="text-right font-mono">${ing.amountGr} gr</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>

        <div style="padding:12px;border-radius:10px;background:var(--bg-surface-muted);font-size:12.5px;">
          <strong>Catatan Peninjau (${escapeHtml(menu.reviewedBy)}):</strong>
          <p style="color:var(--text-secondary);margin-top:4px;">${escapeHtml(menu.reviewNotes)}</p>
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn btn-primary btn-liquid" data-modal-close>Tutup Detail</button>`
  });
}

function buildIngredientRowHtml(ing = {}) {
  const unitVal = ing.unit || 'gr';
  return `
    <div class="menu-ing-row" style="display:grid;grid-template-columns:2fr 95px 80px 1.2fr 36px;gap:8px;align-items:center;">
      <input type="text" class="form-input ing-name" value="${escapeHtml(ing.name || '')}" placeholder="Nama bahan (mis. Beras medium)" />
      <input type="number" step="0.1" min="0" class="form-input ing-amount" value="${ing.amountGr ?? 100}" />
      <select class="form-select ing-unit">
        <option value="gr" ${unitVal === 'gr' || unitVal === 'gram' ? 'selected' : ''}>gr</option>
        <option value="kg" ${unitVal === 'kg' ? 'selected' : ''}>kg</option>
        <option value="ons" ${unitVal === 'ons' ? 'selected' : ''}>ons</option>
      </select>
      <input type="text" class="form-input ing-role" value="${escapeHtml(ing.role || 'Komponen Pangan')}" placeholder="Peran gizi" />
      <button type="button" class="btn btn-ghost btn-sm ing-remove-btn" title="Hapus Bahan" style="padding:0;height:36px;">
        ${renderIcon('x', { size: 15 })}
      </button>
    </div>
  `;
}

function collectIngredientsFromContainer(listEl) {
  if (!listEl) return [];
  const rows = [];
  listEl.querySelectorAll('.menu-ing-row').forEach((row) => {
    const name = row.querySelector('.ing-name')?.value?.trim() || '';
    const rawAmount = row.querySelector('.ing-amount')?.value;
    const unit = row.querySelector('.ing-unit')?.value || 'gr';
    const role = row.querySelector('.ing-role')?.value?.trim() || 'Komponen Pangan';
    if (!name && (rawAmount === '' || rawAmount === undefined)) return;
    rows.push({
      name,
      amountGr: rawAmount === '' ? 0 : Number(rawAmount),
      unit,
      role
    });
  });
  return rows;
}

function openNutritionCalculatorModal(triggerEl) {
  const defaultIngs = [
    { name: 'Beras medium', amountGr: 150, unit: 'gr', role: 'Karbohidrat Utama' },
    { name: 'Daging ayam', amountGr: 80, unit: 'gr', role: 'Protein Hewani' },
    { name: 'Bayam segar', amountGr: 80, unit: 'gr', role: 'Sayuran' }
  ];
  openModal({
    title: 'Kalkulator Gizi Menu (TKPI Kemenkes 2019)',
    size: 'lg',
    triggerEl,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <p style="font-size:12.5px;color:var(--text-secondary);">
          Hitung kandungan energi dan makronutrien berdasarkan referensi TKPI 2019 dan faktor BDD (Bagian Dapat Dimakan). Bahan tanpa referensi resmi ditampilkan sebagai <em>Tidak Terverifikasi</em> (tidak dikarang).
        </p>
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="form-group" style="width:160px;">
            <label class="form-label">Jumlah Porsi Batch</label>
            <input type="number" id="tkpi-portions-input" class="form-input" value="1" min="1" />
          </div>
          <label style="display:inline-flex;align-items:center;gap:8px;margin-top:18px;font-size:12.5px;cursor:pointer;">
            <input type="checkbox" id="tkpi-bdd-check" checked />
            <span>Terapkan faktor BDD (Bagian Dapat Dimakan)</span>
          </label>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:13px;">Komposisi Bahan Pangan</strong>
            <button type="button" class="btn btn-secondary btn-sm" id="tkpi-add-ing-btn">
              ${renderIcon('plus', { size: 14 })} Tambah Bahan
            </button>
          </div>
          <div id="tkpi-ing-list" style="display:flex;flex-direction:column;gap:8px;">
            ${defaultIngs.map((ing) => buildIngredientRowHtml(ing)).join('')}
          </div>
        </div>
        <div id="tkpi-calc-result" style="padding:12px;border-radius:10px;background:var(--bg-surface-muted);font-size:12.5px;"></div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary btn-liquid" data-modal-close>Tutup</button>
      <button type="button" class="btn btn-primary btn-liquid btn-magnetic" id="tkpi-run-calc-btn">
        ${renderIcon('calculator', { size: 15 })} Hitung Kandungan Gizi
      </button>
    `,
    onMount(dialog) {
      const listEl = dialog.querySelector('#tkpi-ing-list');
      const resultEl = dialog.querySelector('#tkpi-calc-result');
      const bindRemove = (scope) => {
        scope.querySelectorAll('.ing-remove-btn').forEach((b) => {
          b.addEventListener('click', () => b.closest('.menu-ing-row')?.remove());
        });
      };
      bindRemove(listEl);

      dialog.querySelector('#tkpi-add-ing-btn').addEventListener('click', () => {
        listEl.insertAdjacentHTML('beforeend', buildIngredientRowHtml());
        bindRemove(listEl.lastElementChild);
      });

      const runCalc = async () => {
        const ingredients = collectIngredientsFromContainer(listEl);
        const portions = Number(dialog.querySelector('#tkpi-portions-input').value || 1);
        const applyEdiblePortion = Boolean(dialog.querySelector('#tkpi-bdd-check').checked);
        const res = await callApi('nutrition_calculate', { ingredients, portions, applyEdiblePortion });
        if (!res.success) {
          resultEl.innerHTML = `<div class="text-danger">${escapeHtml(res.error)}</div>`;
          return;
        }
        const d = res.data;
        resultEl.innerHTML = `
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center;margin-bottom:10px;">
            <div><span class="text-muted">Energi / Porsi</span><br/><strong>${d.perPortion.caloriesKcal} kkal</strong></div>
            <div><span class="text-muted">Protein</span><br/><strong>${d.perPortion.proteinGram} g</strong></div>
            <div><span class="text-muted">Karbohidrat</span><br/><strong>${d.perPortion.carbsGram} g</strong></div>
            <div><span class="text-muted">Lemak</span><br/><strong>${d.perPortion.fatGram} g</strong></div>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);">
            Total Batch (${d.batchTotal.portions} porsi): <strong>${formatNumber(d.batchTotal.caloriesKcal)} kkal</strong> • Berat Kotor: <strong>${d.perPortion.grossWeightGram} g</strong> (BDD: ${d.perPortion.edibleWeightGram} g)
            ${d.unverifiedIngredients?.length ? `<div class="text-warning mt-1">Belum terverifikasi TKPI: ${escapeHtml(d.unverifiedIngredients.join(', '))}</div>` : ''}
          </div>
        `;
      };
      dialog.querySelector('#tkpi-run-calc-btn').addEventListener('click', runCalc);
      runCalc();
    }
  });
}

function openMenuFormModal(editingMenu, triggerEl, onSuccess) {
  const isEdit = Boolean(editingMenu);
  const m = editingMenu || {
    weekLabel: selectedWeek !== 'ALL' ? selectedWeek : '',
    dayName: 'Senin',
    date: store.state.selectedOperationDate || new Date().toISOString().slice(0, 10),
    name: '',
    plannedPortions: 0,
    caloriesKcal: 0,
    proteinGram: 0,
    carbsGram: 0,
    fatGram: 0,
    costEstimatePerPortion: 0,
    status: 'Draft',
    ingredients: []
  };

  const initialIngredients = Array.isArray(m.ingredients) && m.ingredients.length ? m.ingredients : [];

  openModal({
    title: isEdit ? `Ubah Menu Harian • ${m.dayName}` : 'Buat Menu Harian Baru',
    size: 'lg',
    triggerEl,
    bodyHtml: `
      <form id="menu-crud-form" class="form-grid" novalidate>
        <div class="form-group">
          <label class="form-label">Siklus Minggu</label>
          <input type="text" name="weekLabel" class="form-input" value="${escapeHtml(m.weekLabel || 'Minggu Berjalan')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Hari Layanan *</label>
          <select name="dayName" class="form-select">
            ${['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu (Khusus)']
              .map((d) => `<option value="${d}" ${m.dayName === d ? 'selected' : ''}>${d}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Tanggal Layanan *</label>
          <input type="date" name="date" class="form-input" value="${escapeHtml(m.date)}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Konfigurasi Target Porsi *</label>
          <input type="number" name="plannedPortions" class="form-input" value="${m.plannedPortions}" min="0" required />
        </div>
        <div class="form-group form-group--full">
          <label class="form-label">Nama Lengkap Menu (Karbohidrat, Lauk Hewani, Lauk Nabati, Sayur & Buah) *</label>
          <input type="text" name="name" class="form-input" value="${escapeHtml(m.name)}" placeholder="Contoh: Nasi Putih, Ayam Bumbu Rujak, Tahu Kukus, Sayur Sop & Pisang" required />
        </div>
        <div class="form-group">
          <label class="form-label">Estimasi Biaya Bahan / Porsi (Rp) *</label>
          <input type="number" name="costEstimatePerPortion" class="form-input" value="${m.costEstimatePerPortion}" min="0" required />
        </div>
        <div class="form-group">
          <label class="form-label">Energi (kkal / porsi) *</label>
          <input type="number" step="0.1" min="0" name="caloriesKcal" class="form-input" value="${m.caloriesKcal}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Protein (gram / porsi) *</label>
          <input type="number" step="0.1" min="0" name="proteinGram" class="form-input" value="${m.proteinGram}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Karbohidrat (gram / porsi)</label>
          <input type="number" step="0.1" min="0" name="carbsGram" class="form-input" value="${m.carbsGram}" />
        </div>
        <div class="form-group">
          <label class="form-label">Lemak (gram / porsi)</label>
          <input type="number" step="0.1" min="0" name="fatGram" class="form-input" value="${m.fatGram}" />
        </div>
        <div class="form-group form-group--full" style="border-top:1px solid var(--border-subtle);padding-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
            <label class="form-label" style="margin:0;">Komposisi Bahan Pangan & Gramasi / Porsi</label>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" id="menu-auto-nutrition-btn">
                ${renderIcon('calculator', { size: 14 })} Hitung Gizi (TKPI 2019)
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="menu-add-ing-btn">
                ${renderIcon('plus', { size: 14 })} Tambah Bahan
              </button>
            </div>
          </div>
          <div id="menu-ingredients-list" style="display:flex;flex-direction:column;gap:8px;">
            ${initialIngredients.map((ing) => buildIngredientRowHtml(ing)).join('')}
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary btn-liquid" data-modal-close>Batal</button>
      <button type="button" class="btn btn-primary btn-liquid btn-magnetic" id="menu-save-btn">
        ${renderIcon('check', { size: 16 })} Simpan Menu
      </button>
    `,
    onMount(dialog, close) {
      const formEl = dialog.querySelector('#menu-crud-form');
      const saveBtn = dialog.querySelector('#menu-save-btn');
      const ingListEl = dialog.querySelector('#menu-ingredients-list');

      const bindRemove = (scope) => {
        scope.querySelectorAll('.ing-remove-btn').forEach((btn) => {
          btn.addEventListener('click', () => btn.closest('.menu-ing-row')?.remove());
        });
      };
      bindRemove(ingListEl);

      dialog.querySelector('#menu-add-ing-btn')?.addEventListener('click', () => {
        ingListEl.insertAdjacentHTML('beforeend', buildIngredientRowHtml());
        bindRemove(ingListEl.lastElementChild);
      });

      dialog.querySelector('#menu-auto-nutrition-btn')?.addEventListener('click', async () => {
        const ingredients = collectIngredientsFromContainer(ingListEl);
        if (!ingredients.length) {
          showToast({ title: 'Daftar Bahan Kosong', message: 'Tambahkan minimal satu bahan pangan terlebih dahulu.', type: 'warning' });
          return;
        }
        const calcRes = await callApi('nutrition_calculate', { ingredients, portions: 1 });
        if (!calcRes.success) {
          showToast({ title: 'Gagal Menghitung Gizi', message: calcRes.error, type: 'danger' });
          return;
        }
        const p = calcRes.data.perPortion;
        formEl.querySelector('[name="caloriesKcal"]').value = p.caloriesKcal;
        formEl.querySelector('[name="proteinGram"]').value = p.proteinGram;
        formEl.querySelector('[name="carbsGram"]').value = p.carbsGram;
        formEl.querySelector('[name="fatGram"]').value = p.fatGram;
        showToast({
          title: 'Kalkulasi Gizi TKPI Selesai',
          message: `Energi: ${p.caloriesKcal} kkal • Protein: ${p.proteinGram}g`,
          type: calcRes.data.unverifiedIngredients?.length ? 'warning' : 'success'
        });
      });

      saveBtn.addEventListener('click', async () => {
        const data = extractFormData(formEl);
        if (!data.name || data.name.length < 5) {
          showToast({ title: 'Validasi Menu', message: 'Nama lengkap menu wajib diisi (min. 5 karakter).', type: 'warning' });
          return;
        }
        if (!data.date) {
          showToast({ title: 'Validasi Menu', message: 'Tanggal layanan wajib diisi.', type: 'warning' });
          return;
        }
        const planned = Number(data.plannedPortions);
        if (data.plannedPortions === '' || !Number.isInteger(planned) || planned < 0) {
          showToast({ title: 'Validasi Menu', message: 'Target porsi wajib berupa bilangan bulat >= 0.', type: 'warning' });
          return;
        }
        const ingredients = collectIngredientsFromContainer(ingListEl);
        for (const ing of ingredients) {
          if (!ing.name) {
            showToast({ title: 'Validasi Bahan', message: 'Setiap baris bahan wajib memiliki nama.', type: 'warning' });
            return;
          }
          if (Number.isNaN(ing.amountGr) || ing.amountGr < 0) {
            showToast({ title: 'Validasi Bahan', message: `Gramasi bahan "${ing.name}" tidak valid.`, type: 'warning' });
            return;
          }
        }

        const payload = {
          ...data,
          plannedPortions: planned,
          caloriesKcal: data.caloriesKcal === '' ? 0 : Number(data.caloriesKcal),
          proteinGram: data.proteinGram === '' ? 0 : Number(data.proteinGram),
          carbsGram: data.carbsGram === '' ? 0 : Number(data.carbsGram),
          fatGram: data.fatGram === '' ? 0 : Number(data.fatGram),
          costEstimatePerPortion: data.costEstimatePerPortion === '' ? 0 : Number(data.costEstimatePerPortion),
          ingredients
        };
        if (isEdit) payload.id = editingMenu.id;

        saveBtn.disabled = true;
        const fn = isEdit ? 'menus_update' : 'menus_create';
        const res = await callApi(fn, payload);
        saveBtn.disabled = false;
        if (res.success) {
          showToast({
            title: isEdit ? 'Menu Diperbarui' : 'Menu Baru Dibuat',
            message: `${data.dayName}: ${data.name} berhasil disimpan.`,
            type: 'success'
          });
          close();
          if (typeof onSuccess === 'function') onSuccess();
        } else {
          showToast({ title: 'Gagal Menyimpan Menu', message: res.error, type: 'danger' });
        }
      });
    }
  });
}

function openMenuReviewModal(menu, triggerEl, onSuccess) {
  openModal({
    title: `Keputusan Peninjauan Menu • ${menu.dayName}`,
    triggerEl,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="padding:12px;border-radius:10px;background:var(--bg-surface-muted);">
          <strong>${escapeHtml(menu.name)}</strong>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">
            Energi: ${menu.caloriesKcal} kkal • Protein: ${menu.proteinGram}g • Target: ${formatNumber(menu.plannedPortions)} porsi
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="review-decision">Keputusan Peninjauan</label>
          <select id="review-decision" class="form-select">
            <option value="Disetujui">Setujui Menu untuk Produksi</option>
            <option value="Perlu Revisi">Minta Revisi Komposisi / Gramasi</option>
            <option value="Ditolak">Tolak Menu</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="review-notes">Catatan Verifikasi Gizi / Kepala SPPG</label>
          <textarea id="review-notes" class="form-textarea">Komposisi gizi dan ketersediaan bahan baku lokal telah diverifikasi serta disetujui.</textarea>
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary btn-liquid" data-modal-close>Batal</button>
      <button type="button" class="btn btn-primary btn-liquid btn-magnetic" id="confirm-review-btn">
        ${renderIcon('check-circle', { size: 16 })} Simpan Keputusan
      </button>
    `,
    onMount(dialog, close) {
      const btn = dialog.querySelector('#confirm-review-btn');
      btn.addEventListener('click', async () => {
        const decision = dialog.querySelector('#review-decision').value;
        const reviewNotes = dialog.querySelector('#review-notes').value;
        const reviewer = store.state.session?.user?.name || '';
        if (!reviewer) {
          showToast({ title: 'Sesi Tidak Valid', message: 'Identitas peninjau tidak ditemukan pada sesi.', type: 'danger' });
          return;
        }
        btn.disabled = true;
        const res = await callApi('menus_review', { id: menu.id, decision, reviewNotes, reviewer });
        btn.disabled = false;
        if (res.success) {
          showToast({
            title: `Status Menu: ${decision}`,
            message: `Keputusan peninjauan untuk menu ${menu.dayName} telah disimpan.`,
            type: decision === 'Disetujui' ? 'success' : 'warning'
          });
          close();
          if (typeof onSuccess === 'function') onSuccess();
        } else {
          showToast({ title: 'Gagal Menyimpan Keputusan', message: res.error, type: 'danger' });
        }
      });
    }
  });
}
