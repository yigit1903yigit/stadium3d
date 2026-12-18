import {
  escapeHtml,
  formatCurrency,
  formatMatchDate,
  renderClubLogo,
  resolveClubCodeByName,
} from '../state/store.js';
import { renderDigitalPassoligCard } from './DigitalPassoligCard.js';

function renderTeamChip(name) {
  const code = resolveClubCodeByName(name);
  return `
    <span class="match-team-inline">
      ${code ? renderClubLogo(code, name, 'xs') : ''}
      <span>${escapeHtml(name)}</span>
    </span>
  `;
}

export function renderTicketCheckout(state) {
  if (state.purchasedTicket) {
    return `
      <section>
        <div
          style="
            max-width: 840px;
            margin: 0 auto 18px;
            padding: 14px 18px;
            border-radius: 10px;
            background: rgba(22, 163, 74, 0.12);
            border: 1px solid rgba(34, 197, 94, 0.4);
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            flex-wrap: wrap;
          "
        >
          <div>
            <strong style="color:#4ade80; font-size:0.94rem;">
              ✓ Biletiniz Onaylandı ve Dijital Passolig Kartınıza Tanımlandı
            </strong>
            <p style="font-size:0.83rem; color:var(--text-secondary); margin-top:2px;">
              Aşağıdaki butonla 3D stadyum deneyimine geçip kapınızı ve koltuk görüşünüzü inceleyebilirsiniz.
            </p>
          </div>
          <span style="font-family:var(--font-mono); font-size:0.8rem; color:#86efac;">
            ${escapeHtml(state.purchasedTicket.ticket_code)}
          </span>
        </div>

        ${renderDigitalPassoligCard(state.purchasedTicket, { showNewTicketBtn: true })}
      </section>
    `;
  }

  const stadium = state.stadiumDetail?.stadium;
  const match = state.selectedMatch;
  const block = state.selectedBlock;
  const seat = state.selectedSeat;

  if (!stadium || !match || !block || !seat) {
    return `
      <div class="empty-state">
        <p>Satın alma adımına geçmek için önce maç, blok ve koltuk seçiniz.</p>
        <button type="button" class="btn btn-primary" data-action="back-to-step2" style="margin-top:14px;">
          ← Stadyum Krokisine Dön
        </button>
      </div>
    `;
  }

  return `
    <section class="checkout-grid">
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Bilet &amp; Koltuk Özeti</h2>
            <p class="panel-subtitle">Onaylamadan önce tribün, kapı ve koltuk bilgilerinizi kontrol ediniz.</p>
          </div>
          <button type="button" class="btn btn-secondary" data-action="back-to-step2" style="padding:8px 13px; font-size:0.82rem;">
            ← Koltuk Değiştir
          </button>
        </div>

        <div style="padding:14px 16px; border-radius:10px; background:linear-gradient(110deg, var(--club-tint), #0d1119); border:1px solid var(--border-subtle); margin-bottom:14px;">
          <div style="font-size:0.72rem; font-weight:700; color:var(--club-accent); text-transform:uppercase; letter-spacing:0.05em;">
            ${escapeHtml(match.league)}
          </div>
          <div class="match-teams" style="font-size:1.12rem; margin-top:6px;">
            ${renderTeamChip(match.home_team)}
            <span class="match-vs">VS</span>
            ${renderTeamChip(match.away_team)}
          </div>
          <div style="font-size:0.83rem; color:var(--text-secondary); margin-top:6px;">
            ${escapeHtml(stadium.name)} (${escapeHtml(stadium.city)}) • ${escapeHtml(
    formatMatchDate(match.match_date)
  )}
          </div>
        </div>

        <div class="summary-list">
          <div class="summary-box">
            <div class="summary-box-label">Tribün &amp; Kat</div>
            <div class="summary-box-value">${escapeHtml(block.tribune_name)} • ${escapeHtml(
    block.tier
  )}</div>
          </div>
          <div class="summary-box">
            <div class="summary-box-label">Giriş Kapısı</div>
            <div class="summary-box-value">${escapeHtml(block.gate_name)}</div>
          </div>
          <div class="summary-box">
            <div class="summary-box-label">Blok &amp; Kategori</div>
            <div class="summary-box-value">${escapeHtml(block.code)} (${escapeHtml(
    block.category
  )})</div>
          </div>
          <div class="summary-box">
            <div class="summary-box-label">Sıra / Koltuk</div>
            <div class="summary-box-value" style="color:var(--seat-selected);">
              Sıra ${escapeHtml(seat.row_label)} • Koltuk #${seat.seat_number}
            </div>
          </div>
          <div class="summary-box">
            <div class="summary-box-label">Koltuk Görüş Verisi</div>
            <div class="summary-box-value" style="font-family:var(--font-mono); font-size:0.86rem;">
              ${block.angle_deg}° / ${block.elevation_m}m / ${block.distance_m}m
            </div>
          </div>
          <div class="summary-box">
            <div class="summary-box-label">Ödenecek Tutar</div>
            <div class="summary-box-value" style="font-family:var(--font-mono); color:var(--club-accent); font-size:1.12rem;">
              ${formatCurrency(block.price)}
            </div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Passolig Taraftar Bilgileri</h2>
            <p class="panel-subtitle">Biletiniz T.C. Kimlik veya Passolig kart numaranıza tanımlanacaktır.</p>
          </div>
        </div>

        ${
          state.purchaseError
            ? `<div class="form-error" role="alert">${escapeHtml(state.purchaseError)}</div>`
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
              placeholder="Örn: Mert Karahan"
              required
              minlength="3"
              autocomplete="name"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="buyer-passolig">T.C. Kimlik No / Passolig Kart No</label>
            <input
              id="buyer-passolig"
              name="buyer_passolig_no"
              type="text"
              class="form-input"
              placeholder="11 haneli T.C. No veya Passolig No (Örn: 24681012146)"
              required
              minlength="6"
              maxlength="20"
              style="font-family:var(--font-mono);"
            />
            <span class="form-hint">
              Seçili koltuğunuz anlık kilitleme güvencesiyle yalnızca sizin adınıza tescillenir.
            </span>
          </div>

          <button
            type="submit"
            class="btn btn-primary"
            style="width:100%; padding:13px 20px; font-size:0.94rem;"
            ${state.purchasing ? 'disabled' : ''}
          >
            ${
              state.purchasing
                ? 'İşlem Onaylanıyor...'
                : `Bileti Onayla &amp; Dijital Passolig Üret (${formatCurrency(block.price)})`
            }
          </button>
        </form>
      </div>
    </section>
  `;
}
