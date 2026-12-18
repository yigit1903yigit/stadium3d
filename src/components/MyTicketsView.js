import QRCode from 'qrcode';
import {
  escapeHtml,
  formatCurrency,
  formatMatchDate,
  formatShortDateTime,
  maskPassolig,
  renderClubLogo,
} from '../state/store.js';

export function renderMyTicketsView(state) {
  const filters = [
    { code: 'all', label: 'Tümü' },
    { code: 'gs', label: 'Galatasaray' },
    { code: 'fb', label: 'Fenerbahçe' },
    { code: 'bjk', label: 'Beşiktaş' },
    { code: 'ts', label: 'Trabzonspor' },
  ];

  const mySet = new Set(state.myTicketCodes);

  const sortedTickets = [...state.tickets].sort((a, b) => {
    const aMine = mySet.has(a.ticket_code) ? 1 : 0;
    const bMine = mySet.has(b.ticket_code) ? 1 : 0;
    if (aMine !== bMine) return bMine - aMine;
    return 0;
  });

  const filterPills = filters
    .map(
      (f) => `
      <button
        type="button"
        class="filter-pill ${state.ticketFilterStadium === f.code ? 'active' : ''}"
        data-action="filter-tickets-stadium"
        data-code="${f.code}"
      >
        ${f.code !== 'all' ? renderClubLogo(f.code, f.label, 'xs') : ''}
        <span>${f.label}</span>
      </button>
    `
    )
    .join('');

  let bodyHtml = '';
  if (state.loadingTickets) {
    bodyHtml = `
      <div class="loading-box">
        <div class="spinner"></div>
        <p>Bilet kayıtları yükleniyor...</p>
      </div>
    `;
  } else if (!sortedTickets.length) {
    bodyHtml = `
      <div class="empty-state">
        <p style="font-weight:700; color:var(--text-primary); margin-bottom:6px;">
          Kriterlere uygun bilet bulunamadı
        </p>
        <p style="font-size:0.86rem;">
          Yeni bir maç bileti satın alabilir veya arama filtresini temizleyebilirsiniz.
        </p>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="tickets-grid">
        ${sortedTickets
          .map((t) => {
            const isMine = mySet.has(t.ticket_code);
            const miniQrId = `mini-qr-${t.ticket_code.replace(/[^A-Za-z0-9_-]/g, '')}`;
            return `
              <article
                class="ticket-list-card"
                style="--ticket-accent:${escapeHtml(t.secondary_color || t.primary_color)};"
              >
                <div class="ticket-mini-stamp" aria-hidden="true">ONAYLANDI • MAÇ GÜNÜ</div>
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
                  <div style="display:flex; align-items:flex-start; gap:12px; min-width:0;">
                    <div style="padding-top:2px;">
                      ${renderClubLogo(t.stadium_code, t.club_name, 'sm')}
                    </div>
                    <div style="min-width:0;">
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span style="font-family:var(--font-mono); font-size:0.76rem; color:var(--text-secondary);">
                          ${escapeHtml(t.ticket_code)}
                        </span>
                        ${isMine ? '<span class="ticket-mine-badge">YENİ BİLETİNİZ</span>' : ''}
                      </div>
                      <h3 style="font-size:1.01rem; font-weight:800; margin-top:4px;">
                        ${escapeHtml(t.home_team)} vs ${escapeHtml(t.away_team)}
                      </h3>
                      <div style="font-size:0.8rem; color:var(--text-secondary);">
                        ${escapeHtml(t.stadium_name)} • ${escapeHtml(formatMatchDate(t.match_date))}
                      </div>
                    </div>
                  </div>

                  <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;">
                    <div style="font-family:var(--font-mono); font-weight:800; font-size:0.95rem; color:var(--club-accent);">
                      ${formatCurrency(t.price_paid)}
                    </div>
                    <button
                      type="button"
                      data-action="inspect-ticket"
                      data-ticket-code="${escapeHtml(t.ticket_code)}"
                      title="Büyük QR Passolig Kartını Aç"
                      style="background:#ffffff; padding:3px; border-radius:6px; border:1px solid rgba(255,255,255,0.22); line-height:0;"
                    >
                      <img
                        id="${miniQrId}"
                        data-ticket-qr="${escapeHtml(t.ticket_code)}"
                        alt="QR ${escapeHtml(t.ticket_code)}"
                        width="48"
                        height="48"
                        style="display:block;"
                      />
                    </button>
                  </div>
                </div>

                <div style="display:flex; flex-wrap:wrap; gap:6px; font-size:0.75rem; font-weight:700; color:#000000;">
                  <span style="padding:4px 8px; border-radius:4px; background:#7dd3fc; border:2px solid #000000;">
                    ${escapeHtml(t.tribune_name)} (${escapeHtml(t.tier)})
                  </span>
                  <span style="padding:4px 8px; border-radius:4px; background:#ffe600; border:2px solid #000000;">
                    Kapı: ${escapeHtml(t.gate_name)}
                  </span>
                  <span style="padding:4px 8px; border-radius:4px; background:#ffffff; border:2px solid #000000;">
                    Blok ${escapeHtml(t.block_code)} • Sıra ${escapeHtml(t.row_label)} / #${
              t.seat_number
            }
                  </span>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:10px; border-top:1px solid var(--border-subtle); font-size:0.79rem; color:var(--text-secondary); flex-wrap:wrap;">
                  <div>
                    <strong style="color:var(--text-primary);">${escapeHtml(t.buyer_name)}</strong>
                    <span style="margin-left:6px; font-family:var(--font-mono); color:var(--text-muted);">
                      (${escapeHtml(maskPassolig(t.buyer_passolig_no))})
                    </span>
                    <div style="font-size:0.71rem; color:var(--text-muted);">
                      Satın alma: ${escapeHtml(formatShortDateTime(t.created_at))}
                    </div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-secondary"
                    data-action="inspect-ticket"
                    data-ticket-code="${escapeHtml(t.ticket_code)}"
                    style="padding:6px 11px; font-size:0.76rem;"
                  >
                    QR Kartı Gör
                  </button>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                  <button
                    type="button"
                    class="btn btn-primary"
                    data-action="open-3d-ticket-mode"
                    data-mode="gta"
                    data-ticket-code="${escapeHtml(t.ticket_code)}"
                    style="padding:8px 10px; font-size:0.76rem;"
                  >
                    3D Yürüyüşe Başla (GTA)
                  </button>
                  <button
                    type="button"
                    class="btn btn-3d"
                    data-action="open-3d-ticket-mode"
                    data-mode="aerial"
                    data-ticket-code="${escapeHtml(t.ticket_code)}"
                    style="padding:8px 10px; font-size:0.76rem;"
                  >
                    Kuş Bakışından Yaklaş (GSAP)
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  return `
    <section>
      <div class="section-hero">
        <div>
          <div class="hero-eyebrow">Dijital Passolig Arşivi</div>
          <h1 class="hero-title">Biletlerim &amp; Maç Kayıtları</h1>
          <p class="hero-desc">
            Satın aldığınız dijital Passolig QR biletlerini görüntüleyin, kulübe göre filtreleyin ve tek tıkla 3D yürüyüş veya GSAP kuş bakışı deneyimine geçin.
          </p>
        </div>
        <button type="button" class="btn btn-primary" data-action="switch-tab" data-tab="buy">
          + Yeni Bilet Satın Al
        </button>
      </div>

      <div class="panel">
        <div class="tickets-toolbar">
          <div class="filter-pills">${filterPills}</div>
          <form id="tickets-search-form" style="display:flex; gap:8px; flex:1; max-width:340px;">
            <input
              type="search"
              name="search"
              class="form-input"
              style="padding:9px 12px; font-size:0.85rem;"
              placeholder="Bilet kodu, ad soyad veya Passolig..."
              value="${escapeHtml(state.ticketSearch)}"
            />
            <button type="submit" class="btn btn-secondary" style="padding:9px 14px; font-size:0.84rem;">
              Ara
            </button>
          </form>
        </div>
        ${bodyHtml}
      </div>
    </section>
  `;
}

export async function hydrateTicketListQrCodes(container, tickets) {
  if (!container || !tickets?.length) return;
  for (const t of tickets) {
    const miniQrId = `mini-qr-${t.ticket_code.replace(/[^A-Za-z0-9_-]/g, '')}`;
    const imgEl = container.querySelector(`#${miniQrId}`);
    if (!imgEl) continue;

    const payload = JSON.stringify({
      app: 'PassoStad3D',
      code: t.ticket_code,
      stadium: t.stadium_code,
      gate: t.gate_name,
      block: t.block_code,
      seat: `${t.row_label}-${t.seat_number}`,
    });

    try {
      const dataUrl = await QRCode.toDataURL(payload, {
        width: 96,
        margin: 1,
        color: { dark: '#0b0e14', light: '#ffffff' },
      });
      imgEl.src = dataUrl;
    } catch {
      // QR oluşturulamazsa sessizce geç
    }
  }
}
