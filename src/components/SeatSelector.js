import { escapeHtml, formatCurrency } from '../state/store.js';

export function renderSeatSelector(state) {
  const block = state.selectedBlock;

  if (!block) {
    return `
      <aside class="seat-panel">
        <div class="panel-header" style="margin-bottom:14px;">
          <div>
            <h2 class="panel-title">Koltuk Seçimi</h2>
            <p class="panel-subtitle">Sol taraftaki stadyum krokisinden bir blok seçiniz.</p>
          </div>
        </div>
        <div class="empty-state" style="padding:40px 20px;">
          <p style="font-weight:800; color:#000000; margin-bottom:8px;">
            Tribün Bloğu Seçilmedi
          </p>
          <p style="font-size:0.86rem;">
            Krokideki herhangi bir bloğa tıkladığınızda koltuklar, kapı bilgisi ve 3D önizleme burada açılır.
          </p>
        </div>
      </aside>
    `;
  }

  if (state.loadingSeats) {
    return `
      <aside class="seat-panel">
        <div class="loading-box" style="border:none; background:transparent;">
          <div class="spinner"></div>
          <p>${escapeHtml(block.name)} koltukları yükleniyor...</p>
        </div>
      </aside>
    `;
  }

  const rowsMap = new Map();
  for (const seat of state.seats) {
    if (!rowsMap.has(seat.row_label)) {
      rowsMap.set(seat.row_label, []);
    }
    rowsMap.get(seat.row_label).push(seat);
  }

  const rowsHtml = Array.from(rowsMap.entries())
    .map(([rowLabel, rowSeats]) => {
      const seatsHtml = rowSeats
        .map((seat) => {
          const isSelected = state.selectedSeat?.id === seat.id;
          const isSold = seat.status === 'sold';
          const cls = isSold ? 'sold' : isSelected ? 'selected' : 'available';

          return `
            <button
              type="button"
              class="seat-btn ${cls}"
              data-action="select-seat"
              data-seat-id="${seat.id}"
              ${isSold ? 'disabled' : ''}
              title="Sıra ${escapeHtml(seat.row_label)} • Koltuk ${seat.seat_number} (${
            isSold ? 'Dolu' : isSelected ? 'Seçili' : 'Boş'
          })"
            >
              ${seat.seat_number}
            </button>
          `;
        })
        .join('');

      return `
        <div class="seat-row">
          <div class="seat-row-label">${escapeHtml(rowLabel)}</div>
          <div class="seat-row-grid">${seatsHtml}</div>
        </div>
      `;
    })
    .join('');

  return `
    <aside class="seat-panel">
      <div class="panel-header" style="margin-bottom:10px;">
        <div>
          <h2 class="panel-title">${escapeHtml(block.name)}</h2>
          <p class="panel-subtitle">${escapeHtml(block.tribune_name)} Tribünü • ${escapeHtml(
    block.tier
  )} Kat</p>
        </div>
        <span style="font-family:var(--font-mono); font-weight:800; font-size:1.15rem; color:var(--club-accent);">
          ${formatCurrency(block.price)}
        </span>
      </div>

      <div class="block-meta-strip">
        <div class="block-meta-pill">
          <span>Giriş Kapısı</span>
          <strong>${escapeHtml(block.gate_name)}</strong>
        </div>
        <div class="block-meta-pill">
          <span>Kategori</span>
          <strong>${escapeHtml(block.category)}</strong>
        </div>
      </div>

      <div class="pitch-direction">▼ SAHA YÖNÜ (Sıra A En Önde) ▼</div>

      <div class="seat-legend">
        <span class="legend-item">
          <span class="legend-swatch" style="background:rgba(22,163,74,0.35); border-color:#16a34a;"></span>
          Boş
        </span>
        <span class="legend-item">
          <span class="legend-swatch" style="background:rgba(148,163,184,0.18); border-color:#dc2626;"></span>
          Dolu
        </span>
        <span class="legend-item">
          <span class="legend-swatch" style="background:#eab308; border-color:#fef08a;"></span>
          Seçili
        </span>
      </div>

      <div class="seat-rows">${rowsHtml}</div>

      <div class="preview-mode-row" style="margin-bottom:16px;">
        <button
          type="button"
          class="btn btn-secondary"
          data-action="open-3d-direct"
          data-mode="gta"
          style="padding:10px 12px; font-size:0.8rem;"
        >
          3D Yürüyüş (GTA)
        </button>
        <button
          type="button"
          class="btn btn-3d"
          data-action="open-3d-direct"
          data-mode="aerial"
          style="padding:10px 12px; font-size:0.8rem;"
        >
          Kuş Bakışı (GSAP)
        </button>
      </div>

      ${
        state.selectedSeat
          ? `
        <div class="selected-seat-footer">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
            <div>
              <div style="font-size:0.74rem; color:#000000; font-weight:800; text-transform:uppercase;">
                Seçili Koltuk
              </div>
              <div style="font-size:1.06rem; font-weight:800; color:#000000; margin-top:2px;">
                ${escapeHtml(block.code)} • Sıra ${escapeHtml(
              state.selectedSeat.row_label
            )} • No #${state.selectedSeat.seat_number}
              </div>
            </div>
            <div style="font-family:var(--font-mono); font-weight:800; font-size:1.18rem; color:#000000;">
              ${formatCurrency(block.price)}
            </div>
          </div>

          ${
            state.purchaseError
              ? `<div class="form-error" role="alert" style="margin-bottom:0;">${escapeHtml(
                  state.purchaseError
                )}</div>`
              : ''
          }

          <form id="ticket-purchase-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="buyer-name">Ad Soyad</label>
              <input
                id="buyer-name"
                name="buyer_name"
                type="text"
                class="form-input"
                placeholder="Örn: Yiğit Yüce Kurt"
                value="${escapeHtml(state.authUser?.fullName || '')}"
                required
                minlength="3"
                autocomplete="name"
              />
            </div>

            <div class="form-group" style="margin-bottom:14px;">
              <label class="form-label" for="buyer-passolig">T.C. Kimlik / Passolig No</label>
              <input
                id="buyer-passolig"
                name="buyer_passolig_no"
                type="text"
                class="form-input"
                placeholder="11 haneli T.C. No veya Passolig Kart No"
                required
                minlength="6"
                maxlength="20"
                style="font-family:var(--font-mono);"
              />
            </div>

            <button
              type="submit"
              class="btn btn-primary"
              style="width:100%; padding:13px 18px; font-size:0.94rem;"
              ${state.purchasing ? 'disabled' : ''}
            >
              ${
                state.purchasing
                  ? 'Bilet Oluşturuluyor...'
                  : `Bileti Onayla &amp; Dijital Passolig Al (${formatCurrency(block.price)})`
              }
            </button>
          </form>
        </div>
      `
          : `
        <div style="text-align:center; font-size:0.86rem; font-weight:700; color:#000000; padding:14px; border-radius:6px; background:#ffffff; border:2.5px solid #000000; box-shadow:3px 3px 0 #000000;">
          Satın almak için yukarıdan yeşil renkli boş bir koltuk seçiniz.
        </div>
      `
      }
    </aside>
  `;
}
