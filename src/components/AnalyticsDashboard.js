import {
  escapeHtml,
  formatCurrency,
  formatNumber,
  formatShortDateTime,
  renderClubLogo,
} from '../state/store.js';

export function renderAnalyticsDashboard(state) {
  if (state.loadingAnalytics && !state.analytics) {
    return `
      <div class="loading-box">
        <div class="spinner"></div>
        <p>Stadyum doluluk ve gelir verileri hesaplanıyor...</p>
      </div>
    `;
  }

  const data = state.analytics;
  if (!data) {
    return `
      <div class="empty-state">
        <p>Analitik verileri henüz yüklenemedi.</p>
        <button type="button" class="btn btn-primary" data-action="refresh-analytics" style="margin-top:12px;">
          Tekrar Dene
        </button>
      </div>
    `;
  }

  const { summary, stadiums, popular_blocks: popularBlocks, recent_sales: recentSales } = data;

  const stadiumBarsHtml = stadiums
    .map((st) => {
      const barColor =
        st.code === 'bjk'
          ? 'linear-gradient(90deg, #52525b, #ffffff)'
          : `linear-gradient(90deg, ${st.primary_color}, ${st.secondary_color})`;

      return `
        <div class="occupancy-row">
          <div class="occupancy-top">
            <div class="occupancy-club">
              ${renderClubLogo(st.code, st.club_name, 'sm')}
              <div>
                <div class="occupancy-name">${escapeHtml(st.club_name)}</div>
                <div class="occupancy-stadium-sub">${escapeHtml(st.name)} • ${escapeHtml(
        st.city
      )}</div>
              </div>
            </div>
            <div class="occupancy-metrics">
              <div class="occupancy-percent">%${st.occupancy_rate}</div>
              <div class="occupancy-revenue">${formatCurrency(st.total_revenue)}</div>
            </div>
          </div>
          <div class="progress-track">
            <div
              class="progress-fill"
              style="width:${Math.min(100, st.occupancy_rate)}%; background:${barColor};"
            ></div>
          </div>
          <div class="occupancy-foot">
            <span>Satılan: ${st.sold_seats} / ${st.total_seats} koltuk</span>
            <span>Boş: ${st.available_seats} koltuk • Kapasite: ${formatNumber(st.capacity)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  const popularBlocksHtml = popularBlocks
    .map((b, idx) => {
      return `
        <div class="popular-block-item">
          <div class="rank-badge">#${idx + 1}</div>
          <div>
            <div class="popular-block-title">
              ${renderClubLogo(b.stadium_code, b.stadium_name, 'xs')}
              <span>${escapeHtml(b.name)}</span>
            </div>
            <div class="popular-block-sub">
              ${escapeHtml(b.stadium_name)} • ${escapeHtml(b.gate_name)} • ${escapeHtml(b.category)}
            </div>
          </div>
          <div class="popular-block-stats">
            <div style="font-weight:800; font-size:0.9rem;">%${b.occupancy_rate} (${b.sold_seats}/${
        b.total_seats
      })</div>
            <div style="font-size:0.75rem; color:var(--text-secondary);">${formatCurrency(
              b.total_revenue
            )}</div>
          </div>
        </div>
      `;
    })
    .join('');

  const recentSalesRows = recentSales
    .map(
      (sale) => `
      <tr>
        <td class="mono-cell" style="color:var(--club-accent);">${escapeHtml(sale.ticket_code)}</td>
        <td><strong>${escapeHtml(sale.buyer_name)}</strong></td>
        <td>
          <div><strong>${escapeHtml(sale.stadium_name)}</strong></div>
          <div style="font-size:0.76rem; color:var(--text-secondary);">
            ${escapeHtml(sale.home_team)} vs ${escapeHtml(sale.away_team)}
          </div>
        </td>
        <td>
          <span>${escapeHtml(sale.block_code)}</span>
          <span style="color:var(--text-secondary); font-size:0.78rem;">
            (${escapeHtml(sale.tribune_name)} • Sıra ${escapeHtml(sale.row_label)} / #${
        sale.seat_number
      })
          </span>
        </td>
        <td class="mono-cell" style="font-weight:700; color:#4ade80;">
          ${formatCurrency(sale.price_paid)}
        </td>
        <td style="font-size:0.78rem; color:var(--text-secondary); white-space:nowrap;">
          ${escapeHtml(formatShortDateTime(sale.created_at))}
        </td>
      </tr>
    `
    )
    .join('');

  return `
    <section>
      <div class="section-hero">
        <div>
          <div class="hero-eyebrow">Yönetim &amp; Karar Destek Raporlaması</div>
          <h1 class="hero-title">Stadyum Doluluk &amp; Gelir Analitiği</h1>
          <p class="hero-desc">
            Dört büyük stadyumun anlık doluluk oranları, blok talep sıralamaları ve canlı bilet satış akışı.
          </p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button
            type="button"
            class="btn btn-secondary"
            data-action="refresh-analytics"
            ${state.loadingAnalytics ? 'disabled' : ''}
          >
            ${state.loadingAnalytics ? 'Güncelleniyor...' : '↻ Verileri Yenile'}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            data-action="reset-demo"
            style="border-color:rgba(239,68,68,0.45); color:#fca5a5;"
          >
            Demo Verilerini Sıfırla
          </button>
        </div>
      </div>

      <div class="kpi-grid">
        <article class="kpi-card">
          <div class="kpi-label">Toplam Bilet Cirosu</div>
          <div class="kpi-value" style="color:#4ade80;">${formatCurrency(summary.total_revenue)}</div>
          <div class="kpi-sub">4 büyük stadyum toplam geliri</div>
        </article>

        <article class="kpi-card">
          <div class="kpi-label">Satılan Bilet Sayısı</div>
          <div class="kpi-value">${formatNumber(summary.total_tickets)}</div>
          <div class="kpi-sub">Toplam ${formatNumber(summary.total_seats)} sistem koltuğu içinde</div>
        </article>

        <article class="kpi-card">
          <div class="kpi-label">Ortalama Stadyum Doluluğu</div>
          <div class="kpi-value" style="color:var(--club-accent);">%${
            summary.average_occupancy_rate
          }</div>
          <div class="kpi-sub">${formatNumber(summary.available_seats)} adet satışa açık koltuk</div>
        </article>

        <article class="kpi-card">
          <div class="kpi-label">En Yüksek Talep</div>
          <div class="kpi-value" style="font-size:1.25rem; padding-top:4px; display:flex; align-items:center; gap:9px;">
            ${
              summary.top_stadium
                ? `${renderClubLogo(summary.top_stadium.code, summary.top_stadium.club_name, 'sm')}<span>${escapeHtml(
                    summary.top_stadium.club_name
                  )}</span>`
                : '-'
            }
          </div>
          <div class="kpi-sub">
            ${
              summary.top_stadium
                ? `${escapeHtml(summary.top_stadium.name)} (%${
                    summary.top_stadium.occupancy_rate
                  } doluluk)`
                : ''
            }
          </div>
        </article>
      </div>

      <div class="analytics-grid">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Stadyum Bazlı Doluluk &amp; Gelir Performansı</h2>
              <p class="panel-subtitle">4 büyük kulübün anlık tribün doluluk oranları</p>
            </div>
          </div>
          <div class="occupancy-list">${stadiumBarsHtml}</div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">En Çok Tercih Edilen Bloklar</h2>
              <p class="panel-subtitle">Satış adedi ve ciroya göre ilk 8 tribün bloğu</p>
            </div>
          </div>
          <div class="popular-blocks-list">${popularBlocksHtml}</div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Son 10 Bilet Satışı</h2>
            <p class="panel-subtitle">Gerçek zamanlı işlem akışı (en yeniden eskiye)</p>
          </div>
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bilet Kodu</th>
                <th>Taraftar</th>
                <th>Stadyum &amp; Maç</th>
                <th>Blok &amp; Koltuk</th>
                <th>Tutar</th>
                <th>Tarih</th>
              </tr>
            </thead>
            <tbody>
              ${recentSalesRows}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  `;
}
