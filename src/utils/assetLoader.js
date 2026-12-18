import * as THREE from 'three';

const BASE = import.meta.env.BASE_URL || './';

export function resolvePublicAsset(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return `${BASE}${clean}`;
}

const DEFAULT_MANIFEST = {
  backgrounds: {
    default: resolvePublicAsset('assets/backgrounds/default-stadium.jpg'),
    hero: resolvePublicAsset('assets/backgrounds/default-stadium.jpg'),
    gs: resolvePublicAsset('assets/backgrounds/gs-bg.jpg'),
    fb: resolvePublicAsset('assets/backgrounds/fb-bg.jpg'),
    bjk: resolvePublicAsset('assets/backgrounds/bjk-bg.jpg'),
    ts: resolvePublicAsset('assets/backgrounds/ts-bg.jpg'),
  },
  logos: {
    gs: resolvePublicAsset('assets/logos/gs.png'),
    fb: resolvePublicAsset('assets/logos/fb.png'),
    bjk: resolvePublicAsset('assets/logos/bjk.png'),
    ts: resolvePublicAsset('assets/logos/ts.png'),
  },
  references: {
    gs: { exterior: null, gate: null, all: [] },
    fb: { exterior: null, gate: null, all: [] },
    bjk: { exterior: null, gate: null, all: [] },
    ts: { exterior: null, gate: null, all: [] },
  },
};

let manifest = structuredClone(DEFAULT_MANIFEST);
let manifestLoaded = false;
let manifestPromise = null;

const logoImageCache = new Map();
const textureCache = new Map();
const preloadedBgSet = new Set();
const textureLoader = new THREE.TextureLoader();

let activeBgLayerId = 'bg-layer-a';
let currentBgUrl = null;

/**
 * Sunucudan mevcut yerel görsellerin manifestini alır.
 * Var olmayan dosyalar için hiçbir zaman 404 isteği üretmez.
 */
export async function initAssetManifest() {
  if (manifestLoaded) return manifest;
  if (manifestPromise) return manifestPromise;

  const isStaticHost =
    typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

  const preloadBackgrounds = () => {
    Object.values(manifest.backgrounds || {}).forEach((url) => {
      if (url && !preloadedBgSet.has(url)) {
        preloadedBgSet.add(url);
        const img = new Image();
        img.src = url;
      }
    });
  };

  if (isStaticHost) {
    manifestLoaded = true;
    preloadBackgrounds();
    return manifest;
  }

  manifestPromise = fetch('/api/assets/manifest', { cache: 'no-store' })
    .then((res) => {
      const ct = res.headers.get('content-type') || '';
      return res.ok && ct.includes('application/json') ? res.json() : null;
    })
    .then((data) => {
      if (data && data.backgrounds && data.logos && data.references) {
        manifest = data;
      }
      manifestLoaded = true;
      preloadBackgrounds();
      return manifest;
    })
    .catch(() => {
      manifestLoaded = true;
      preloadBackgrounds();
      return manifest;
    });

  return manifestPromise;
}

export function getAssetManifest() {
  return manifest;
}

export function getClubLogoUrl(code) {
  const c = String(code || '').toLowerCase();
  if (!c) return null;
  return manifest.logos?.[c] || resolvePublicAsset(`assets/logos/${c}.png`);
}

export function loadLogoImage(code) {
  const c = String(code || '').toLowerCase();
  if (!c) return Promise.resolve(null);
  if (logoImageCache.has(c)) return logoImageCache.get(c);

  const primaryUrl = getClubLogoUrl(c);
  const fallbackUrl = resolvePublicAsset(`assets/logos/${c}.svg`);

  const loadOne = (url) =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });

  const promise = loadOne(primaryUrl).then((img) => {
    if (img) return img;
    if (fallbackUrl !== primaryUrl) return loadOne(fallbackUrl);
    return null;
  });

  logoImageCache.set(c, promise);
  return promise;
}

/**
 * Tam ekran sabit stadyum fotoğrafı katmanında 0.8 saniyelik
 * yumuşak crossfade (opaklık + hafif zoom) geçişi uygular.
 */
export function applyClubBackground(code) {
  const c = String(code || '').toLowerCase();
  const clubBg = c ? manifest.backgrounds?.[c] : null;
  const defaultBg = manifest.backgrounds?.default || manifest.backgrounds?.hero || null;
  const nextUrl = clubBg || defaultBg;

  if (!nextUrl || nextUrl === currentBgUrl) return;

  const layerA = document.getElementById('bg-layer-a');
  const layerB = document.getElementById('bg-layer-b');
  if (!layerA || !layerB) return;

  const performSwap = () => {
    // İlk açılışta doğrudan aktif katmana yerleştir
    if (!currentBgUrl) {
      currentBgUrl = nextUrl;
      layerA.style.backgroundImage = `url("${nextUrl}")`;
      layerA.classList.add('is-active');
      layerB.classList.remove('is-active');
      activeBgLayerId = 'bg-layer-a';
      return;
    }

    currentBgUrl = nextUrl;
    const incoming = activeBgLayerId === 'bg-layer-a' ? layerB : layerA;
    const outgoing = activeBgLayerId === 'bg-layer-a' ? layerA : layerB;

    incoming.style.backgroundImage = `url("${nextUrl}")`;
    incoming.classList.remove('is-active');
    // Reflow tetikle ki zoom + opacity 0.8s animasyonu temiz başlasın
    void incoming.offsetWidth;

    incoming.classList.add('is-active');
    outgoing.classList.remove('is-active');
    activeBgLayerId = incoming.id;
  };

  if (preloadedBgSet.has(nextUrl)) {
    performSwap();
  } else {
    const img = new Image();
    img.onload = () => {
      preloadedBgSet.add(nextUrl);
      performSwap();
    };
    img.onerror = () => {};
    img.src = nextUrl;
  }
}

export function getClubReferenceImages(code) {
  const c = String(code || '').toLowerCase();
  return manifest.references?.[c] || { exterior: null, gate: null, all: [] };
}

export function loadReferenceTexture(url) {
  if (!url) return Promise.resolve(null);
  if (textureCache.has(url)) return textureCache.get(url);

  const promise = new Promise((resolve) => {
    textureLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });

  textureCache.set(url, promise);
  return promise;
}
