import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { escapeHtml, renderClubLogo } from '../state/store.js';
import { getClubLogoUrl } from '../utils/assetLoader.js';
import { normalizeAngleDeg } from '../three/StadiumBuilder.js';

const METERS_PER_DEG_LAT = 111320;

const STADIUM_SURROUNDINGS = {
  gs: {
    transit: {
      name: 'Seyrantepe Metro Çıkışı (M2)',
      desc: 'Stadyum tünel bağlantılı M2 Yenikapı–Hacıosman metro istasyonu çıkışı.',
      dx: -165,
      dz: 120,
    },
    store: {
      name: 'GS Store — Aslanlı Yol',
      desc: 'Resmi Galatasaray forma, atkı ve maç günü ürünleri mağazası.',
      dx: 62,
      dz: 118,
    },
    parking: {
      name: 'RAMS Park Güney Otopark',
      desc: 'Taraftar ve VIP araç giriş alanı (TEM bağlantılı).',
      dx: -92,
      dz: 145,
    },
  },
  fb: {
    transit: {
      name: 'Söğütlüçeşme / Yoğurtçu Yönü',
      desc: 'Marmaray, Metrobüs ve Kadıköy yürüyüş aksı bağlantısı.',
      dx: 165,
      dz: 95,
    },
    store: {
      name: 'Fenerium Maraton Mağazası',
      desc: 'Resmi Fenerbahçe lisanslı forma ve tribün ürünleri mağazası.',
      dx: 92,
      dz: 38,
    },
    parking: {
      name: 'Kızıltoprak / Stadyum Otoparkı',
      desc: 'Maç günü taraftar araç park ve servis noktası.',
      dx: -110,
      dz: 125,
    },
  },
  bjk: {
    transit: {
      name: 'Dolmabahçe / Kabataş Yönü',
      desc: 'T1 Kabataş Tramvay, F1 Füniküler ve vapur iskeleleri yürüyüş hattı.',
      dx: -145,
      dz: 130,
    },
    store: {
      name: 'Kartal Yuvası — Dolmabahçe',
      desc: 'Resmi Beşiktaş JK taraftar mağazası ve müze girişi.',
      dx: 76,
      dz: 105,
    },
    parking: {
      name: 'Dolmabahçe / Beşiktaş Otopark',
      desc: 'Stadyum çevresi araç park ve erişim alanı.',
      dx: 135,
      dz: -85,
    },
  },
  ts: {
    transit: {
      name: 'Akyazı Sahil Yolu Girişi',
      desc: 'Karadeniz Sahil Yolu toplu taşıma ve taraftar servis durağı.',
      dx: 145,
      dz: -125,
    },
    store: {
      name: 'TS Club — Papara Park',
      desc: 'Resmi Trabzonspor forma, bordo-mavi atkı ve maç ürünleri mağazası.',
      dx: -78,
      dz: 112,
    },
    parking: {
      name: 'Akyazı Spor Kompleksi Otoparkı',
      desc: 'Geniş kapasiteli stadyum açık otopark alanı.',
      dx: 118,
      dz: 120,
    },
  },
};

function localToLatLng(lat0, lng0, xMeters, zMeters) {
  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  const lat = lat0 + -zMeters / METERS_PER_DEG_LAT;
  const lng = lng0 + xMeters / (METERS_PER_DEG_LAT * cosLat);
  return [lat, lng];
}

function latLngToLocal(lat0, lng0, lat, lng) {
  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  const z = -(lat - lat0) * METERS_PER_DEG_LAT;
  const x = (lng - lng0) * METERS_PER_DEG_LAT * cosLat;
  return { x, z };
}

function buildTeleportButtonHtml(x, z, label = 'Seçilen Nokta') {
  return `
    <button
      type="button"
      class="ps-teleport-btn"
      data-teleport-x="${x.toFixed(1)}"
      data-teleport-z="${z.toFixed(1)}"
      data-teleport-label="${escapeHtml(label)}"
    >
      📍 Buraya Işınlan
    </button>
  `;
}

function haversineMeters(a, b) {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function headingRadToCompassDeg(headingRad) {
  const east = Math.sin(headingRad);
  const north = -Math.cos(headingRad);
  return (Math.atan2(east, north) * (180 / Math.PI) + 360) % 360;
}

function getCardinalGateLocalPos(dir) {
  if (dir === 0) return { x: 0, z: -80 };
  if (dir === 90) return { x: 68, z: 0 };
  if (dir === 180) return { x: 0, z: 80 };
  return { x: -68, z: 0 };
}

function buildPerimeterWalkPoints(lat0, lng0, playerLocal, targetGateLocal) {
  const startAngle = Math.atan2(playerLocal.x, -playerLocal.z);
  const targetAngle = Math.atan2(targetGateLocal.x, -targetGateLocal.z);
  let delta = ((targetAngle - startAngle + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;

  const directDist = Math.hypot(
    targetGateLocal.x - playerLocal.x,
    targetGateLocal.z - playerLocal.z
  );

  // Yakınsa veya stadyumun içindeyse doğrudan çiz
  const points = [localToLatLng(lat0, lng0, playerLocal.x, playerLocal.z)];
  const playerDistFromCenter = Math.hypot(playerLocal.x, playerLocal.z);

  if (playerDistFromCenter > 62 && Math.abs(delta) > 0.55 && directDist > 45) {
    const steps = Math.max(2, Math.ceil(Math.abs(delta) / 0.45));
    const orbitRx = 76;
    const orbitRz = 88;
    for (let i = 1; i < steps; i += 1) {
      const a = startAngle + (delta * i) / steps;
      points.push(localToLatLng(lat0, lng0, Math.sin(a) * orbitRx, -Math.cos(a) * orbitRz));
    }
  }

  points.push(localToLatLng(lat0, lng0, targetGateLocal.x, targetGateLocal.z));
  return points;
}

export class StadiumLeafletMap {
  constructor({
    stadium,
    blocks = [],
    targetBlock = null,
    playerPosition = { x: 0, z: 108 },
    playerHeadingRad = Math.PI,
    mode = 'exterior',
    onClose = () => {},
    onTeleport = null,
  }) {
    this.stadium = stadium;
    this.blocks = blocks;
    this.targetBlock = targetBlock || blocks[0] || null;
    this.playerPosition = { x: Number(playerPosition?.x || 0), z: Number(playerPosition?.z || 108) };
    this.playerHeadingRad = Number.isFinite(playerHeadingRad) ? playerHeadingRad : Math.PI;
    this.mode = mode;
    this.onClose = onClose;
    this.onTeleport = onTeleport;

    this.map = null;
    this.disposed = false;

    this._createDOM();
    this._initLeaflet();
    this._bindEvents();
  }

  _createDOM() {
    const targetGateName = this.targetBlock?.gate_name || 'Ana Giriş Kapısı';

    this.backdropEl = document.createElement('div');
    this.backdropEl.className = 'map-modal-backdrop';
    this.backdropEl.setAttribute('role', 'dialog');
    this.backdropEl.setAttribute('aria-modal', 'true');
    this.backdropEl.setAttribute('aria-label', `${this.stadium.name} Canlı Konum Haritası`);

    this.backdropEl.innerHTML = `
      <div class="map-modal-shell">
        <div class="map-modal-header">
          <div class="map-header-brand">
            ${renderClubLogo(this.stadium.code, this.stadium.club_name, 'sm')}
            <div>
              <div class="map-header-title">${escapeHtml(this.stadium.name)} — Canlı Konum &amp; Çevre Haritası</div>
              <div class="map-header-sub">
                ${escapeHtml(this.stadium.club_name)} • ${escapeHtml(this.stadium.city)} • GPS: ${this.stadium.lat.toFixed(
      4
    )}, ${this.stadium.lng.toFixed(4)}
              </div>
            </div>
          </div>

          <div class="map-header-actions">
            <button type="button" class="btn btn-secondary" data-map-action="focus-user" style="padding:7px 12px; font-size:0.78rem;">
              Konumuma Odaklan
            </button>
            <button type="button" class="btn btn-secondary" data-map-action="focus-stadium" style="padding:7px 12px; font-size:0.78rem;">
              Stadyumu Göster
            </button>
            <button type="button" class="btn btn-primary" data-map-action="close-map" style="padding:7px 14px; font-size:0.78rem;">
              ✕ Kapat (M / ESC)
            </button>
          </div>
        </div>

        <div class="map-stage">
          <div class="map-canvas" data-role="leaflet-canvas"></div>

          <aside class="map-route-card">
            <div class="map-route-eyebrow">Canlı Yürüyüş Rotası</div>
            <div class="map-route-gate" data-role="route-gate-name">${escapeHtml(targetGateName)}</div>
            <div class="map-route-metrics">
              <div class="map-route-metric">
                <span>Yürüme Mesafesi</span>
                <strong data-role="route-distance">- m</strong>
              </div>
              <div class="map-route-metric">
                <span>Tahmini Süre</span>
                <strong data-role="route-duration">- dk</strong>
              </div>
            </div>
            <div class="map-route-coords" data-role="user-gps">Konum senkronize ediliyor...</div>
          </aside>
        </div>

        <div class="map-legend-bar">
          <div class="map-legend-items">
            <span class="map-legend-chip">
              <span class="map-dot" style="background:#38bdf8;"></span>
              Şu An Buradasınız
            </span>
            <span class="map-legend-chip">
              <span class="map-dot" style="background:#eab308;"></span>
              Hedef Giriş Kapısı
            </span>
            <span class="map-legend-chip">
              <span class="map-dot" style="background:#64748b;"></span>
              Diğer Kapılar
            </span>
            <span class="map-legend-chip">
              <span class="map-dot" style="background:#a855f7;"></span>
              Kulüp Store
            </span>
            <span class="map-legend-chip">
              <span class="map-dot" style="background:#38bdf8; border:1px solid #fff;"></span>
              Ulaşım &amp; Otopark
            </span>
          </div>
          <span style="font-family:var(--font-mono); font-size:0.72rem;">
            OpenStreetMap Canlı Katman
          </span>
        </div>
      </div>
    `;

    document.body.appendChild(this.backdropEl);

    this.mapCanvasEl = this.backdropEl.querySelector('[data-role="leaflet-canvas"]');
    this.routeDistEl = this.backdropEl.querySelector('[data-role="route-distance"]');
    this.routeDurEl = this.backdropEl.querySelector('[data-role="route-duration"]');
    this.userGpsEl = this.backdropEl.querySelector('[data-role="user-gps"]');
  }

  _initLeaflet() {
    const lat0 = Number(this.stadium.lat);
    const lng0 = Number(this.stadium.lng);
    const logoUrl = getClubLogoUrl(this.stadium.code);

    this.map = L.map(this.mapCanvasEl, {
      center: [lat0, lng0],
      zoom: 17,
      minZoom: 14,
      maxZoom: 19,
      zoomControl: true,
      attributionControl: true,
    });

    // OpenStreetMap tile katmanı — atıf satırı zorunlu olarak korunur
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap katkıda bulunanlar</a>',
    }).addTo(this.map);

    // 1. Stadyum dış çeper halkası (gerçek ölçek referansı)
    const stadiumFootprint = [];
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      stadiumFootprint.push(localToLatLng(lat0, lng0, Math.sin(a) * 64, -Math.cos(a) * 76));
    }
    L.polygon(stadiumFootprint, {
      color: this.stadium.secondary_color || '#eab308',
      weight: 2,
      fillColor: this.stadium.primary_color || '#1e293b',
      fillOpacity: 0.2,
    }).addTo(this.map);

    // 2. Stadyum Merkez Arma İşaretçisi
    const stadiumCrestIcon = L.divIcon({
      className: 'ps-marker-wrap',
      iconSize: [0, 0],
      html: `
        <div class="ps-stadium-crest-pin" title="${escapeHtml(this.stadium.name)}">
          <img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(this.stadium.club_name)}" />
        </div>
      `,
    });
    L.marker([lat0, lng0], { icon: stadiumCrestIcon, zIndexOffset: 200 })
      .addTo(this.map)
      .bindPopup(`
        <div class="ps-popup">
          <div class="ps-popup-head">
            ${renderClubLogo(this.stadium.code, this.stadium.club_name, 'xs')}
            <div class="ps-popup-title">${escapeHtml(this.stadium.name)}</div>
          </div>
          <div class="ps-popup-desc">${escapeHtml(this.stadium.club_name)} • ${escapeHtml(
        this.stadium.city
      )}</div>
          <div class="ps-popup-meta">Kapasite: ${Number(this.stadium.capacity || 0).toLocaleString(
            'tr-TR'
          )}</div>
        </div>
      `);

    // 3. 4 Ana Tribün Giriş Kapısı (Hedef Kapı özel vurgulu!)
    const targetDir = this.targetBlock ? normalizeAngleDeg(this.targetBlock.angle_deg) : 270;
    const cardinalDirs = [0, 90, 180, 270];
    let targetGateLocal = getCardinalGateLocalPos(targetDir);
    let targetGateLatLng = localToLatLng(lat0, lng0, targetGateLocal.x, targetGateLocal.z);

    for (const dir of cardinalDirs) {
      const dirBlocks = this.blocks.filter((b) => normalizeAngleDeg(b.angle_deg) === dir);
      const isTarget = dir === targetDir;
      const refBlock = isTarget ? this.targetBlock : dirBlocks[0];
      const gateName = refBlock?.gate_name || `Kapı ${dir}`;
      const tribuneName = refBlock?.tribune_name || 'Tribün';
      const localPos = getCardinalGateLocalPos(dir);
      const ll = localToLatLng(lat0, lng0, localPos.x, localPos.z);

      if (isTarget) {
        targetGateLocal = localPos;
        targetGateLatLng = ll;
      }

      const gateIcon = L.divIcon({
        className: 'ps-marker-wrap',
        iconSize: [0, 0],
        html: `
          <div class="ps-poi-pin ${isTarget ? 'target-gate' : ''}">
            <span>${isTarget ? '★' : '●'}</span>
            <span>${escapeHtml(gateName)}</span>
          </div>
        `,
      });

      L.marker(ll, { icon: gateIcon, zIndexOffset: isTarget ? 450 : 250 })
        .addTo(this.map)
        .bindPopup(`
          <div class="ps-popup">
            <div class="ps-popup-head">
              ${renderClubLogo(this.stadium.code, this.stadium.club_name, 'xs')}
              <div class="ps-popup-title">${escapeHtml(gateName)}</div>
            </div>
            <div class="ps-popup-desc">
              ${escapeHtml(tribuneName)} Tribünü Turnike Girişi
              ${isTarget ? '<br/><strong style="color:#eab308;">Biletinizin Hedef Kapısı</strong>' : ''}
            </div>
            ${
              refBlock
                ? `<div class="ps-popup-meta">Blok ${escapeHtml(refBlock.code)} • ${escapeHtml(
                    refBlock.tier
                  )} Kat</div>`
                : ''
            }
            ${buildTeleportButtonHtml(localPos.x * 1.08, localPos.z * 1.08, gateName)}
          </div>
        `);
    }

    // 4. Gerçekçi Çevre İşaretçileri: Ulaşım, Kulüp Store, Tribün Pub, Park & Otopark
    const env = STADIUM_SURROUNDINGS[this.stadium.code] || STADIUM_SURROUNDINGS.gs;
    const isTs = String(this.stadium.code || 'gs').toLowerCase() === 'ts';
    const poiList = [
      { type: 'transit', icon: 'M', label: env.transit.name, desc: env.transit.desc, dx: env.transit.dx, dz: env.transit.dz },
      { type: 'store', icon: '★', label: env.store.name, desc: env.store.desc, dx: isTs ? -44 : 44, dz: 103 },
      { type: 'pub', icon: '🍺', label: 'Tribün Pub & Kafe', desc: 'Maç önü içecek terası ve dev ekranlı canlı pub iç mekânı.', dx: isTs ? 49 : -49, dz: 125 },
      { type: 'park', icon: '⚽', label: 'Mini Penaltı & Yeşil Park', desc: 'Maç öncesi mini penaltı şut köşesi ve taraftar buluşma parkı.', dx: isTs ? -82 : 82, dz: 102 },
      { type: 'parking', icon: 'P', label: env.parking.name, desc: env.parking.desc, dx: env.parking.dx, dz: env.parking.dz },
    ];

    for (const poi of poiList) {
      const ll = localToLatLng(lat0, lng0, poi.dx, poi.dz);
      const pinIcon = L.divIcon({
        className: 'ps-marker-wrap',
        iconSize: [0, 0],
        html: `
          <div class="ps-poi-pin ${poi.type}">
            <span style="font-family:var(--font-mono); font-weight:800;">${poi.icon}</span>
            <span>${escapeHtml(poi.label)}</span>
          </div>
        `,
      });

      L.marker(ll, { icon: pinIcon, zIndexOffset: 220 })
        .addTo(this.map)
        .bindPopup(`
          <div class="ps-popup">
            <div class="ps-popup-title">${escapeHtml(poi.label)}</div>
            <div class="ps-popup-desc" style="margin-top:4px;">${escapeHtml(poi.desc)}</div>
            ${buildTeleportButtonHtml(poi.dx, poi.dz, poi.label)}
          </div>
        `);
    }

    // Harita üzerinde herhangi bir noktaya tıklandığında "📍 Buraya Işınlan" popup'ı aç
    this.map.on('click', (ev) => {
      const local = latLngToLocal(lat0, lng0, ev.latlng.lat, ev.latlng.lng);
      L.popup({ closeButton: true, offset: [0, -6] })
        .setLatLng(ev.latlng)
        .setContent(`
          <div class="ps-popup">
            <div class="ps-popup-title">📍 Harita Noktası</div>
            <div class="ps-popup-desc" style="margin-top:3px;">
              3D Koordinat: <strong>X ${Math.round(local.x)}m, Z ${Math.round(local.z)}m</strong>
            </div>
            ${buildTeleportButtonHtml(local.x, local.z, 'Seçilen Harita Noktası')}
          </div>
        `)
        .openOn(this.map);
    });

    // 5. Canlı 3D Karakter Konumu ("Şu An Buradasınız" nabız atan işaretçi + yön oku)
    const userLatLng = localToLatLng(lat0, lng0, this.playerPosition.x, this.playerPosition.z);
    this.userLatLng = userLatLng;
    this.stadiumLatLng = [lat0, lng0];

    const compassDeg = Math.round(headingRadToCompassDeg(this.playerHeadingRad));
    const userIcon = L.divIcon({
      className: 'ps-marker-wrap',
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      html: `
        <div class="ps-user-marker" title="Şu An Buradasınız">
          <div class="ps-user-pulse"></div>
          <div class="ps-user-arrow" style="transform: rotate(${compassDeg}deg);">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L19 20L12 16L5 20L12 2Z" fill="#38bdf8" stroke="#ffffff" stroke-width="1.6"/>
            </svg>
          </div>
        </div>
      `,
    });

    const modeLabel =
      this.mode === 'pov'
        ? 'Koltuk Görüşü (İnsan Gözü)'
        : this.mode === 'interior'
        ? 'Stadyum İçi Koridor'
        : 'Stadyum Dış Meydan';

    this.userMarker = L.marker(userLatLng, { icon: userIcon, zIndexOffset: 600 })
      .addTo(this.map)
      .bindPopup(`
        <div class="ps-popup">
          <div class="ps-popup-title" style="color:#38bdf8;">Şu An Buradasınız</div>
          <div class="ps-popup-desc" style="margin-top:4px;">
            Bölge: <strong>${escapeHtml(modeLabel)}</strong><br/>
            3D Konum: X ${Math.round(this.playerPosition.x)}m, Z ${Math.round(this.playerPosition.z)}m
          </div>
          <div class="ps-popup-meta">${userLatLng[0].toFixed(5)}, ${userLatLng[1].toFixed(5)}</div>
        </div>
      `);

    // 6. Kullanıcıdan Hedef Kapıya Kesikli Yürüyüş Rotası (L.polyline)
    const routePoints = buildPerimeterWalkPoints(
      lat0,
      lng0,
      this.playerPosition,
      targetGateLocal
    );

    L.polyline(routePoints, {
      color: '#eab308',
      weight: 4,
      opacity: 0.92,
      dashArray: '9, 9',
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(this.map);

    let totalMeters = 0;
    for (let i = 1; i < routePoints.length; i += 1) {
      totalMeters += haversineMeters(routePoints[i - 1], routePoints[i]);
    }
    const roundedMeters = Math.max(0, Math.round(totalMeters));
    const walkMinutes = roundedMeters <= 8 ? 0 : Math.max(1, Math.ceil(roundedMeters / 76));

    if (this.routeDistEl) {
      this.routeDistEl.textContent = `${roundedMeters} m`;
    }
    if (this.routeDurEl) {
      this.routeDurEl.textContent = walkMinutes === 0 ? 'Kapıdasınız' : `~${walkMinutes} dk`;
    }
    if (this.userGpsEl) {
      this.userGpsEl.textContent = `Canlı Konum: ${userLatLng[0].toFixed(5)}, ${userLatLng[1].toFixed(5)}`;
    }

    // Haritayı kullanıcı + hedef kapı + stadyumu rahat gösterecek şekilde sığdır
    const bounds = L.latLngBounds([userLatLng, targetGateLatLng, [lat0, lng0]]);
    this.map.fitBounds(bounds.pad(0.45), { maxZoom: 17 });

    // Modal DOM yerleştikten hemen sonra Leaflet boyutunu tazele
    requestAnimationFrame(() => {
      if (this.map && !this.disposed) {
        this.map.invalidateSize();
      }
    });
  }

  _bindEvents() {
    this._onClick = (e) => {
      if (e.target === this.backdropEl) {
        this.close();
        return;
      }

      const teleportBtn = e.target.closest('[data-teleport-x][data-teleport-z]');
      if (teleportBtn) {
        const tx = Number(teleportBtn.getAttribute('data-teleport-x'));
        const tz = Number(teleportBtn.getAttribute('data-teleport-z'));
        const label = teleportBtn.getAttribute('data-teleport-label') || 'Seçilen Nokta';
        this.close();
        if (typeof this.onTeleport === 'function' && Number.isFinite(tx) && Number.isFinite(tz)) {
          this.onTeleport({ x: tx, z: tz, label });
        }
        return;
      }

      const btn = e.target.closest('[data-map-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-map-action');

      if (act === 'close-map') {
        this.close();
      } else if (act === 'focus-user' && this.map && this.userLatLng) {
        this.map.setView(this.userLatLng, 18, { animate: true });
        this.userMarker?.openPopup();
      } else if (act === 'focus-stadium' && this.map && this.stadiumLatLng) {
        this.map.setView(this.stadiumLatLng, 17, { animate: true });
      }
    };

    this._onKeyDown = (e) => {
      if (e.code === 'Escape' || e.code === 'KeyM') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    };

    this.backdropEl.addEventListener('click', this._onClick);
    window.addEventListener('keydown', this._onKeyDown, true);
  }

  close() {
    if (this.disposed) return;
    this.dispose();
    this.onClose();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('keydown', this._onKeyDown, true);
    if (this.backdropEl) {
      this.backdropEl.removeEventListener('click', this._onClick);
    }
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
    if (this.backdropEl) {
      this.backdropEl.remove();
    }
  }
}
