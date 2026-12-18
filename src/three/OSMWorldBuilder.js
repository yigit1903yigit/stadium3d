import * as THREE from 'three';
import {
  getApartmentFacadePBR,
  getHistoricStoneFacadePBR,
  getModernTowerPBR,
} from './PBRTextures.js';

// Canlı İstanbul & Trabzon mimarisi renk paleti (kiremit, krem, pastel sarı, terracotta, kayısı)
const RESIDENTIAL_TINTS = ['#c85a3a', '#f2e6d0', '#f0d68a', '#d97b54', '#e8b682', '#e4d5be'];

/**
 * public/assets/osm/{code}.json içindeki gerçek coğrafi bina ayak izlerini
 * Three.js ExtrudeGeometry + canlı renkli PBR cephe kaplamalarıyla 3D'ye yükseltir.
 */
export class OSMWorldBuilder {
  constructor({ scene, stadium, colliders, cityWindowMaterials = null }) {
    this.scene = scene;
    this.stadium = stadium;
    this.colliders = colliders || [];
    this.cityWindowMaterials = cityWindowMaterials;
    this.disposed = false;

    this.group = new THREE.Group();
    this.group.name = `OSMBuildings_${stadium.code}`;
    this.scene.add(this.group);

    this._loadAndBuild();
  }

  _buildMaterials() {
    const historicPBR = getHistoricStoneFacadePBR();
    const modernPBR = getModernTowerPBR();

    const roofMats = [
      new THREE.MeshStandardMaterial({ color: 0x8b3a2b, roughness: 0.85, metalness: 0.06 }), // Kiremit çatı
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88, metalness: 0.08 }), // Teras çatı
      new THREE.MeshStandardMaterial({ color: 0x9a4a33, roughness: 0.84, metalness: 0.06 }), // Sıcak kiremit
    ];

    const historicMat = new THREE.MeshStandardMaterial({
      map: historicPBR.map,
      bumpMap: historicPBR.bumpMap,
      bumpScale: 0.14,
      emissive: 0xffe08a,
      emissiveMap: historicPBR.emissiveMap,
      emissiveIntensity: 0.08,
      roughness: 0.72,
      metalness: 0.04,
    });

    const modernMat = new THREE.MeshStandardMaterial({
      map: modernPBR.map,
      bumpMap: modernPBR.bumpMap,
      bumpScale: 0.08,
      emissive: 0xffe49e,
      emissiveMap: modernPBR.emissiveMap,
      emissiveIntensity: 0.1,
      roughness: 0.22,
      metalness: 0.48,
    });

    const residentialMats = RESIDENTIAL_TINTS.map((hex) => {
      const pbr = getApartmentFacadePBR(hex);
      return new THREE.MeshStandardMaterial({
        map: pbr.map,
        bumpMap: pbr.bumpMap,
        bumpScale: 0.12,
        emissive: 0xffd97d,
        emissiveMap: pbr.emissiveMap,
        emissiveIntensity: 0.08,
        roughness: 0.74,
        metalness: 0.04,
      });
    });

    if (Array.isArray(this.cityWindowMaterials)) {
      this.cityWindowMaterials.push(historicMat, modernMat, ...residentialMats);
    }

    return { roofMats, historicMat, modernMat, residentialMats };
  }

  async _loadAndBuild() {
    const code = String(this.stadium.code || 'gs').toLowerCase();
    try {
      const base = import.meta.env.BASE_URL || './';
      const res = await fetch(`${base}assets/osm/${code}.json`, { cache: 'default' });
      if (!res.ok || this.disposed) return;
      const data = await res.json();
      if (this.disposed || !Array.isArray(data?.buildings)) return;

      const mats = this._buildMaterials();
      let idx = 0;

      for (const b of data.buildings) {
        if (!Array.isArray(b.polygon) || b.polygon.length < 3) continue;

        const shape = new THREE.Shape();
        let sx = 0;
        let sz = 0;
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;

        b.polygon.forEach(([px, pz], i) => {
          // ExtrudeGeometry rotateX(-PI/2) sonrası (x, y) -> (x, 0, -y) olduğundan y = -pz
          if (i === 0) shape.moveTo(px, -pz);
          else shape.lineTo(px, -pz);
          sx += px;
          sz += pz;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (pz < minZ) minZ = pz;
          if (pz > maxZ) maxZ = pz;
        });
        shape.closePath();

        const height = Math.max(6, Math.min(88, Number(b.height) || 16));
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: height,
          bevelEnabled: false,
          curveSegments: 1,
        });
        geo.rotateX(-Math.PI / 2);

        // Yan cephe UV'lerini gerçek kat yüksekliğine (~18m / tekrar) ölçekle
        const uvAttr = geo.attributes.uv;
        if (uvAttr) {
          for (let k = 0; k < uvAttr.count; k += 1) {
            uvAttr.setXY(k, uvAttr.getX(k) * 0.042, uvAttr.getY(k) * 0.048);
          }
          uvAttr.needsUpdate = true;
        }

        let wallMat = mats.residentialMats[idx % mats.residentialMats.length];
        if (b.style === 'historic') wallMat = mats.historicMat;
        else if (b.style === 'modern') wallMat = mats.modernMat;

        // ExtrudeGeometry material groups: 0 = top/bottom caps, 1 = extruded walls (60 FPS için castShadow kapalı)
        const roofMat = b.style === 'modern' ? mats.roofMats[1] : mats.roofMats[idx % mats.roofMats.length];
        const mesh = new THREE.Mesh(geo, [roofMat, wallMat]);
        mesh.receiveShadow = true;
        this.group.add(mesh);

        // Çarpışma çemberi ekle (yürürken veya araç sürerken binaların içine girmeyi önler)
        const cx = sx / b.polygon.length;
        const cz = sz / b.polygon.length;
        const radius = Math.min(24, Math.max(4.5, Math.hypot(maxX - minX, maxZ - minZ) * 0.42));
        this.colliders.push({ x: cx, z: cz, r: radius });

        idx += 1;
      }
    } catch {
      // OSM dosyası yüklenemezse sahne sorunsuz çalışmaya devam eder
    }
  }

  dispose() {
    this.disposed = true;
    if (this.group) {
      this.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      if (this.group.parent) {
        this.group.parent.remove(this.group);
      }
    }
  }
}
