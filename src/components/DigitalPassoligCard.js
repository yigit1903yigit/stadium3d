import QRCode from 'qrcode';
import {
  escapeHtml,
  formatCurrency,
  formatMatchDate,
  maskPassolig,
  renderClubLogo,
  resolveClubCodeByName,
} from '../state/store.js';

function renderTeamWithLogo(teamName) {
  const code = resolveClubCodeByName(teamName);
  return `
    <span class="match-team-inline">
      ${code ? renderClubLogo(code, teamName, 'sm') : ''}
      <span>${escapeHtml(teamName)}</span>
    </span>
  `;
}

export function renderDigitalPassoligCard(ticket, { showNewTicketBtn = true } = {}) {
  const qrImgId = `qr-img-${ticket.ticket_code.replace(/[^A-Za-z0-9_-]/g, '')}`;

  return `
    <div class="passolig-wrapper">
      <article
        class="passolig-card"
        style="--ticket-primary:${escapeHtml(ticket.primary_color)}; --ticket-secondary:${escapeHtml(
    ticket.secondary_color
  )};"
      >
        <div class="passolig-stamp" aria-hidden="true">ONAYLANDI • MAÇ GÜNÜ</div>

        <div class="passolig-header">
          <div class="passolig-brand">
            ${renderClubLogo(ticket.stadium_code, ticket.club_name, 'sm')}
            <span>DİJİTAL PASSOLİG MAÇ BİLETİ</span>
          </div>
          <span class="passolig-chip">${escapeHtml(ticket.ticket_code)}</span>
        </div>

        <div class="passolig-body">
          <div class="passolig-details">
            <div>
              <div style="display:inline-block; padding:2px 8px; background:#ff5c8a; border:2px solid #000; font-size:0.74rem; color:#000000; font-weight:800; text-transform:uppercase; letter-spacing:0.06em;">
                ${escapeHtml(ticket.league || 'Trendyol Süper Lig')}
              </div>
              <div class="passolig-match" style="margin-top:6px;">
                ${renderTeamWithLogo(ticket.home_team)}
                <span class="match-vs">VS</span>
                ${renderTeamWithLogo(ticket.away_team)}
              </div>
              <div style="font-size:0.84rem; color:var(--text-secondary); margin-top:6px;">
                ${escapeHtml(ticket.stadium_name)} (${escapeHtml(ticket.city)}) • ${escapeHtml(
    formatMatchDate(ticket.match_date)
  )}
              </div>
            </div>

            <div class="passolig-specs">
              <div class="passolig-spec">
                <div class="passolig-spec-label">Tribün / Kat</div>
                <div class="passolig-spec-val">${escapeHtml(ticket.tribune_name)} • ${escapeHtml(
    ticket.tier
  )}</div>
              </div>
              <div class="passolig-spec">
                <div class="passolig-spec-label">Giriş Kapısı</div>
                <div class="passolig-spec-val">${escapeHtml(ticket.gate_name)}</div>
              </div>
              <div class="passolig-spec">
                <div class="passolig-spec-label">Blok</div>
                <div class="passolig-spec-val">${escapeHtml(ticket.block_code)}</div>
              </div>
              <div class="passolig-spec">
                <div class="passolig-spec-label">Sıra</div>
                <div class="passolig-spec-val">${escapeHtml(ticket.row_label)}</div>
              </div>
              <div class="passolig-spec" style="background:#ffe600;">
                <div class="passolig-spec-label">Koltuk No</div>
                <div class="passolig-spec-val" style="color:#000000;">#${
                  ticket.seat_number
                }</div>
              </div>
              <div class="passolig-spec">
                <div class="passolig-spec-label">Ödenen Tutar</div>
                <div class="passolig-spec-val" style="font-family:var(--font-mono);">${formatCurrency(
                  ticket.price_paid
                )}</div>
              </div>
            </div>

            <div class="passolig-holder">
              <div>
                <span style="color:var(--text-muted); font-size:0.72rem; display:block;">BİLET SAHİBİ</span>
                <strong>${escapeHtml(ticket.buyer_name)}</strong>
              </div>
              <div>
                <span style="color:var(--text-muted); font-size:0.72rem; display:block;">PASSOLİG / T.C. NO</span>
                <strong style="font-family:var(--font-mono);">${escapeHtml(
                  maskPassolig(ticket.buyer_passolig_no)
                )}</strong>
              </div>
              <div>
                <span style="color:var(--text-muted); font-size:0.72rem; display:block; font-weight:700;">DURUM</span>
                <strong style="color:#15803d;">● ONAYLANDI</strong>
              </div>
            </div>
          </div>

          <div class="passolig-qr-pane">
            <div class="qr-frame">
              <img
                id="${qrImgId}"
                alt="Bilet QR Kodu (${escapeHtml(ticket.ticket_code)})"
                width="152"
                height="152"
              />
            </div>
            <div class="ticket-code-mono">${escapeHtml(ticket.ticket_code)}</div>
            <div style="font-size:0.72rem; color:var(--text-muted); text-align:center;">
              Turnikeden hızlı geçiş için QR kodu okutunuz.
            </div>
          </div>
        </div>
      </article>

      <div class="passolig-actions">
        <button
          type="button"
          class="btn btn-3d"
          data-action="open-3d-ticket"
          data-ticket-code="${escapeHtml(ticket.ticket_code)}"
          style="flex:1; min-width:280px;"
        >
          <span>3D Stadyuma Git &amp; Koltuğunu Gör</span>
          <span aria-hidden="true">→</span>
        </button>

        ${
          showNewTicketBtn
            ? `
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" data-action="switch-tab" data-tab="tickets">
              Biletlerime Git
            </button>
            <button type="button" class="btn btn-secondary" data-action="start-new-purchase">
              + Yeni Bilet Al
            </button>
          </div>
        `
            : ''
        }
      </div>
    </div>
  `;
}

export async function hydratePassoligQrCode(container, ticket) {
  if (!ticket) return;
  const qrImgId = `qr-img-${ticket.ticket_code.replace(/[^A-Za-z0-9_-]/g, '')}`;
  const imgEl = container.querySelector(`#${qrImgId}`);
  if (!imgEl) return;

  const qrPayload = JSON.stringify({
    app: 'PassoStad3D',
    code: ticket.ticket_code,
    stadium: ticket.stadium_code,
    gate: ticket.gate_name,
    block: ticket.block_code,
    seat: `${ticket.row_label}-${ticket.seat_number}`,
    holder: ticket.buyer_name,
  });

  try {
    const dataUrl = await QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
      color: {
        dark: '#090f1a',
        light: '#ffffff',
      },
    });
    imgEl.src = dataUrl;
  } catch (err) {
    console.error('QR Kod oluşturulamadı:', err);
  }
}
