export class MinimapHUD {
  constructor({ canvas, zoneTextEl, targetDistEl, stadium, targetBlock, seat, world }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.zoneTextEl = zoneTextEl;
    this.targetDistEl = targetDistEl;
    this.stadium = stadium;
    this.targetBlock = targetBlock;
    this.seat = seat;
    this.world = world;

    // Yüksek DPI netlik
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 176;
    this.size = size;
    this.canvas.width = size * dpr;
    this.canvas.height = size * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.routeHighlightUntil = 0;
  }

  highlightRoute(durationSec = 5.0) {
    this.routeHighlightUntil = performance.now() + durationSec * 1000;
  }

  setTarget(targetBlock, seat = null) {
    this.targetBlock = targetBlock;
    if (seat) this.seat = seat;
  }

  _worldToRadar(wx, wz, playerX, playerZ, headingRad, scale, cx, cy) {
    const dx = wx - playerX;
    const dz = wz - playerZ;
    // Oyuncunun baktığı yönü (camYaw) haritanın üstüne (-Y) döndür
    const cos = Math.cos(headingRad);
    const sin = Math.sin(headingRad);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    return {
      x: cx + rx * scale,
      y: cy + rz * scale,
    };
  }

  _computeZoneLabel(mode, pos) {
    if (mode === 'pov') {
      const seatLabel = this.seat
        ? `Sıra ${this.seat.row_label} / #${this.seat.seat_number}`
        : 'Koltuk Görüşü';
      return `${this.targetBlock.tribune_name} • Blok ${this.targetBlock.code} (${seatLabel})`;
    }

    if (mode === 'interior') {
      const distBlock = Math.hypot(
        pos.x - this.world.blockEntryPosition.x,
        pos.z - this.world.blockEntryPosition.z
      );
      if (distBlock < 10) {
        return `Blok ${this.targetBlock.code} • ${this.targetBlock.name}`;
      }
      return `${this.stadium.name} • İç Koridor (${this.targetBlock.tier} Kat)`;
    }

    // Dış meydan: en yakın kapı kontrolü
    for (const gate of this.world.gates) {
      const d = Math.hypot(pos.x - gate.triggerPos.x, pos.z - gate.triggerPos.z);
      if (d < 14) {
        return `${gate.tribuneName} Tribünü • ${gate.gateName}`;
      }
    }

    if (pos.z > 88 && Math.abs(pos.x) < 28) {
      return `${this.stadium.name} • Güney Taraftar Meydanı`;
    }
    if (pos.z < -84) {
      return `${this.stadium.name} • Kuzey Bulvarı`;
    }
    if (pos.x > 70) {
      return `${this.stadium.name} • Doğu Yürüyüş Yolu`;
    }
    if (pos.x < -70) {
      return `${this.stadium.name} • Batı Yürüyüş Yolu`;
    }
    return `${this.stadium.name} • Dış Meydan`;
  }

  update({ playerPos, headingRad, mode, time, trophies = [], vehiclePos = null, isDriving = false }) {
    const ctx = this.ctx;
    const size = this.size;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 3;
    const scale = mode === 'interior' ? 0.95 : 0.68;

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    // Dairesel maske
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Koyu GTA radar tabanı
    ctx.fillStyle = '#0c111b';
    ctx.fillRect(0, 0, size, size);

    // Harita içeriğini oyuncu merkezli ve bakış yönüne göre döndür
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(headingRad);
    ctx.scale(scale, scale);
    ctx.translate(-playerPos.x, -playerPos.z);

    // Dış taraftar meydanı halkası
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 22;
    ctx.stroke();

    // 4 ana yürüyüş bulvarı
    ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
    ctx.fillRect(-7.5, -130, 15, 56);
    ctx.fillRect(-7.5, 74, 15, 56);
    ctx.fillRect(64, -7.5, 62, 15);
    ctx.fillRect(-126, -7.5, 62, 15);

    // Stadyum dış çeperi
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 76, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1b2232';
    ctx.fill();
    ctx.strokeStyle = this.stadium.secondary_color || '#eab308';
    ctx.lineWidth = 3;
    ctx.stroke();

    // İç çim saha
    ctx.fillStyle = '#166534';
    ctx.fillRect(-26, -39, 52, 78);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-26, -39, 52, 78);
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();

    // 4 Giriş Kapısı noktaları
    for (const gate of this.world.gates) {
      ctx.beginPath();
      ctx.arc(gate.triggerPos.x, gate.triggerPos.z, gate.isTarget ? 5.2 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = gate.isTarget ? '#eab308' : '#64748b';
      ctx.fill();
    }

    // Dışarıdayken toplanmamış altın kupalar ve taraftar arabası işaretleri
    if (mode === 'exterior') {
      for (const tr of trophies) {
        ctx.beginPath();
        ctx.arc(tr.x, tr.z, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      if (vehiclePos && !isDriving) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(vehiclePos.x - 3.6, vehiclePos.z - 3.6, 7.2, 7.2);
        ctx.strokeStyle = '#0b0e14';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(vehiclePos.x - 3.6, vehiclePos.z - 3.6, 7.2, 7.2);
      }
    }

    // Aktif hedef konumu (Dışarıdayken hedef kapı, içerideyken hedef blok)
    const activeTarget =
      mode === 'exterior' ? this.world.targetGate.triggerPos : this.world.blockEntryPosition;

    // GPS kesikli rota çizgisi (NPC tarif verdiğinde 5sn boyunca ekstra parlak yanar)
    const isRouteHighlighted = performance.now() < this.routeHighlightUntil;
    ctx.beginPath();
    ctx.setLineDash(isRouteHighlighted ? [7, 4] : [5, 5]);
    ctx.lineDashOffset = isRouteHighlighted ? -(time * 24) : 0;
    ctx.moveTo(playerPos.x, playerPos.z);
    ctx.lineTo(activeTarget.x, activeTarget.z);
    ctx.strokeStyle = isRouteHighlighted
      ? Math.sin(time * 10) > 0
        ? '#38bdf8'
        : '#FFE600'
      : 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = isRouteHighlighted ? 4.6 : 2.4;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    ctx.restore();

    // Parlayan Sarı Hedef Noktası (ekran dışıysa radar kenarına sabitlenir)
    const activeTargetWorld =
      mode === 'exterior' ? this.world.targetGate.triggerPos : this.world.blockEntryPosition;
    const tScreen = this._worldToRadar(
      activeTargetWorld.x,
      activeTargetWorld.z,
      playerPos.x,
      playerPos.z,
      headingRad,
      scale,
      cx,
      cy
    );
    const tdx = tScreen.x - cx;
    const tdy = tScreen.y - cy;
    const tDistPx = Math.hypot(tdx, tdy);
    const maxBlipR = radius - 11;
    let bx = tScreen.x;
    let by = tScreen.y;
    if (tDistPx > maxBlipR) {
      bx = cx + (tdx / tDistPx) * maxBlipR;
      by = cy + (tdy / tDistPx) * maxBlipR;
    }

    const pulse = 5.5 + Math.sin(time * 5.2) * 2.2;
    ctx.beginPath();
    ctx.arc(bx, by, pulse + 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Merkez Oyuncu Yön Oku (GTA tarzı beyaz ok)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6.2, 6.5);
    ctx.lineTo(0, 3.2);
    ctx.lineTo(-6.2, 6.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#0b0e14';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Dairesel radar kenar çizgisi
    ctx.restore();

    // Kuzey (K) Göstergesi (radar kenarında döner)
    const northAngle = headingRad - Math.PI / 2;
    const nx = cx + Math.cos(northAngle) * (radius - 10);
    const ny = cy + Math.sin(northAngle) * (radius - 10);
    ctx.beginPath();
    ctx.arc(nx, ny, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0e14';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('K', nx, ny + 0.5);

    // Sağ Alt Konum Etiketi & Hedef Mesafesi
    if (this.zoneTextEl) {
      this.zoneTextEl.textContent = this._computeZoneLabel(mode, playerPos);
    }

    if (this.targetDistEl) {
      if (mode === 'pov') {
        this.targetDistEl.textContent = `İnsan Gözü Görüşü • ${this.targetBlock.elevation_m}m / ${this.targetBlock.distance_m}m`;
      } else {
        const distM = Math.max(
          0,
          Math.round(Math.hypot(activeTargetWorld.x - playerPos.x, activeTargetWorld.z - playerPos.z))
        );
        const label =
          mode === 'exterior'
            ? `Hedef Kapı: ${this.world.targetGate.gateName}`
            : `Hedef Blok: ${this.targetBlock.code}`;
        this.targetDistEl.textContent = `${label} (${distM} m)`;
      }
    }
  }
}
