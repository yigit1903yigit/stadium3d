import { escapeHtml, formatCurrency, renderClubLogo } from '../state/store.js';

// Kategoriye göre dengeli koyu-sportif renk tonları
function getCategoryFill(category) {
  switch (category) {
    case 'VIP':
      return '#b45309';
    case 'Kategori 1':
      return '#0f766e';
    case 'Kategori 2':
      return '#1d4ed8';
    case 'Kategori 3':
      return '#4338ca';
    case 'Kale Arkası Alt':
      return '#334155';
    default:
      return '#1e293b';
  }
}

// Açı (0: Kuzey/Üst, 90: Doğu/Sağ, 180: Güney/Alt, 270: Batı/Sol) ve kat (Alt/Üst) bazlı SVG çokgen koordinatları
function getBlockGeometry(block) {
  const angle = Math.round(Number(block.angle_deg));
  const isLower = block.tier === 'Alt';

  if (angle === 0) {
    return isLower
      ? {
          points: '205,102 555,102 536,144 224,144',
          cx: 380,
          cy: 124,
        }
      : {
          points: '166,46 594,46 560,92 200,92',
          cx: 380,
          cy: 70,
        };
  }

  if (angle === 180) {
    return isLower
      ? {
          points: '224,376 536,376 555,418 205,418',
          cx: 380,
          cy: 398,
        }
      : {
          points: '200,428 560,428 594,474 166,474',
          cx: 380,
          cy: 452,
        };
  }

  if (angle === 270) {
    return isLower
      ? {
          points: '132,140 192,162 192,358 132,380',
          cx: 162,
          cy: 260,
        }
      : {
          points: '62,108 122,135 122,385 62,412',
          cx: 92,
          cy: 260,
        };
  }

  return isLower
    ? {
        points: '568,162 628,140 628,380 568,358',
        cx: 598,
        cy: 260,
      }
    : {
        points: '638,135 698,108 698,412 638,385',
        cx: 668,
        cy: 260,
      };
}

function getTribuneLabels(blocks) {
  const map = { 0: 'KUZEY', 90: 'DOĞU', 180: 'GÜNEY', 270: 'BATI' };
  for (const b of blocks) {
    const a = Math.round(Number(b.angle_deg));
    if (a in map) {
      map[a] = b.tribune_name.toUpperCase();
    }
  }
  return map;
}

export function renderStadiumMap2D(state) {
  const { stadium, blocks } = state.stadiumDetail;
  const selectedBlockId = state.selectedBlock?.id;
  const tribuneLabels = getTribuneLabels(blocks);

  const blockPolygons = blocks
    .map((block) => {
      const geo = getBlockGeometry(block);
      const isSelected = block.id === selectedBlockId;
      const isSoldOut = block.available_seats <= 0;
      const fill = getCategoryFill(block.category);

      return `
        <g
          class="stadium-block ${isSelected ? 'selected' : ''} ${isSoldOut ? 'sold-out' : ''}"
          data-action="select-block"
          data-block-id="${block.id}"
          role="button"
          tabindex="0"
          aria-label="${escapeHtml(block.name)} - ${formatCurrency(block.price)} - ${
        block.available_seats
      } boş koltuk"
        >
          <polygon
            points="${geo.points}"
            fill="${fill}"
            fill-opacity="${isSelected ? '0.96' : '0.82'}"
            stroke="${isSelected ? '#eab308' : 'rgba(255,255,255,0.24)'}"
            stroke-width="${isSelected ? '3' : '1.4'}"
            stroke-linejoin="round"
          />
          <text x="${geo.cx}" y="${geo.cy - 4}" text-anchor="middle" class="block-svg-code">
            ${escapeHtml(block.code)}
          </text>
          <text x="${geo.cx}" y="${geo.cy + 11}" text-anchor="middle" class="block-svg-sub">
            ${escapeHtml(block.tier)} • ${block.available_seats}/${block.total_seats}
          </text>
        </g>
      `;
    })
    .join('');

  const quickChips = blocks
    .map(
      (b) => `
      <button
        type="button"
        class="block-chip ${b.id === selectedBlockId ? 'active' : ''}"
        data-action="select-block"
        data-block-id="${b.id}"
      >
        ${escapeHtml(b.code)} (${escapeHtml(b.tribune_name)} ${escapeHtml(b.tier)}) • ${formatCurrency(
        b.price
      )}
      </button>
    `
    )
    .join('');

  return `
    <div class="stadium-map-card">
      <div class="panel-header" style="margin-bottom:14px;">
        <div style="display:flex; align-items:center; gap:12px;">
          ${renderClubLogo(stadium.code, stadium.club_name, 'sm')}
          <div>
            <h2 class="panel-title">Tribün Krokisi — ${escapeHtml(stadium.name)}</h2>
            <p class="panel-subtitle">
              Blokların üzerine gelerek kapı ve fiyat bilgilerini inceleyin, koltuk seçmek için tıklayın.
            </p>
          </div>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" data-action="open-stadium-map" style="padding:9px 14px; font-size:0.83rem;">
            Konum Haritası
          </button>
          <button type="button" class="btn btn-secondary" data-action="back-to-step2" style="padding:9px 14px; font-size:0.83rem;">
            ← Maç Değiştir
          </button>
        </div>
      </div>

      <div class="stadium-svg-wrap" id="stadium-svg-wrap">
        <svg viewBox="0 0 760 520" class="stadium-svg" aria-label="${escapeHtml(
          stadium.name
        )} Tribün Planı">
          <defs>
            <linearGradient id="pitchGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#14532d" />
              <stop offset="50%" stop-color="#166534" />
              <stop offset="100%" stop-color="#14532d" />
            </linearGradient>
          </defs>

          <rect
            x="22"
            y="18"
            width="716"
            height="484"
            rx="110"
            ry="110"
            fill="rgba(19, 23, 34, 0.85)"
            stroke="rgba(255, 255, 255, 0.14)"
            stroke-width="1.5"
          />

          <text x="380" y="34" text-anchor="middle" class="tribune-svg-label">
            ${escapeHtml(tribuneLabels[0])} TRİBÜNÜ
          </text>
          <text x="380" y="497" text-anchor="middle" class="tribune-svg-label">
            ${escapeHtml(tribuneLabels[180])} TRİBÜNÜ
          </text>
          <text
            x="40"
            y="260"
            text-anchor="middle"
            transform="rotate(-90 40 260)"
            class="tribune-svg-label"
          >
            ${escapeHtml(tribuneLabels[270])}
          </text>
          <text
            x="720"
            y="260"
            text-anchor="middle"
            transform="rotate(90 720 260)"
            class="tribune-svg-label"
          >
            ${escapeHtml(tribuneLabels[90])}
          </text>

          <g aria-label="Futbol Sahası">
            <rect
              x="212"
              y="162"
              width="336"
              height="196"
              rx="6"
              fill="url(#pitchGrad)"
              stroke="rgba(255,255,255,0.72)"
              stroke-width="1.8"
            />
            <rect x="246" y="163" width="34" height="194" fill="rgba(255,255,255,0.045)" />
            <rect x="314" y="163" width="34" height="194" fill="rgba(255,255,255,0.045)" />
            <rect x="382" y="163" width="34" height="194" fill="rgba(255,255,255,0.045)" />
            <rect x="450" y="163" width="34" height="194" fill="rgba(255,255,255,0.045)" />
            <rect x="518" y="163" width="29" height="194" fill="rgba(255,255,255,0.045)" />

            <line x1="380" y1="162" x2="380" y2="358" stroke="rgba(255,255,255,0.68)" stroke-width="1.5" />
            <circle cx="380" cy="260" r="30" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.5" />
            <circle cx="380" cy="260" r="2.8" fill="#ffffff" />

            <rect x="212" y="206" width="52" height="108" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.4" />
            <rect x="212" y="232" width="18" height="56" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.4" />
            <rect x="204" y="244" width="8" height="32" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.85)" stroke-width="1.2" />

            <rect x="496" y="206" width="52" height="108" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.4" />
            <rect x="530" y="232" width="18" height="56" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.4" />
            <rect x="548" y="244" width="8" height="32" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.85)" stroke-width="1.2" />

            <text
              x="380"
              y="264"
              text-anchor="middle"
              fill="rgba(255,255,255,0.22)"
              font-size="13"
              font-weight="800"
              letter-spacing="3"
            >
              ${escapeHtml(stadium.name.toUpperCase())}
            </text>
          </g>

          ${blockPolygons}
        </svg>

        <div class="map-tooltip" id="stadium-map-tooltip" aria-hidden="true"></div>
      </div>

      <div class="map-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:#b45309"></span>VIP</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#0f766e"></span>Kategori 1</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#1d4ed8"></span>Kategori 2</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#4338ca"></span>Kategori 3</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#334155"></span>Kale Arkası</span>
      </div>
    </div>
  `;
}

export function bindStadiumMapTooltip(container, blocks) {
  const wrap = container.querySelector('#stadium-svg-wrap');
  const tooltip = container.querySelector('#stadium-map-tooltip');
  if (!wrap || !tooltip) return;

  const blockMap = new Map(blocks.map((b) => [String(b.id), b]));

  const positionTooltip = (event) => {
    const rect = wrap.getBoundingClientRect();
    const relX = event.clientX - rect.left;
    const relY = event.clientY - rect.top;

    const tipW = tooltip.offsetWidth || 240;
    const tipH = tooltip.offsetHeight || 120;

    let left = relX + 16;
    let top = relY - tipH - 12;

    if (left + tipW > rect.width - 10) {
      left = relX - tipW - 16;
    }
    if (left < 10) left = 10;
    if (top < 10) {
      top = relY + 16;
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };

  wrap.querySelectorAll('.stadium-block').forEach((el) => {
    el.addEventListener('mouseenter', (event) => {
      const block = blockMap.get(el.getAttribute('data-block-id'));
      if (!block) return;

      tooltip.innerHTML = `
        <div class="tooltip-head">
          <span class="tooltip-title">${escapeHtml(block.name)}</span>
          <span class="tooltip-price">${formatCurrency(block.price)}</span>
        </div>
        <div class="tooltip-grid">
          <div>Kapı: <strong>${escapeHtml(block.gate_name)}</strong></div>
          <div>Kategori: <strong>${escapeHtml(block.category)}</strong></div>
          <div>Boş Koltuk: <strong style="color:#4ade80">${block.available_seats} / ${
        block.total_seats
      }</strong></div>
          <div>Kat: <strong>${escapeHtml(block.tribune_name)} ${escapeHtml(
        block.tier
      )}</strong></div>
          <div>Görüş Açısı: <strong>${block.angle_deg}° / ${block.elevation_m}m</strong></div>
          <div>Sahaya Mesafe: <strong>${block.distance_m}m</strong></div>
        </div>
      `;
      tooltip.classList.add('visible');
      positionTooltip(event);
    });

    el.addEventListener('mousemove', positionTooltip);

    el.addEventListener('mouseleave', () => {
      tooltip.classList.remove('visible');
    });
  });
}
