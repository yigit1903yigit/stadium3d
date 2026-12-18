import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../../public');

const CLUB_CODES = ['gs', 'fb', 'bjk', 'ts'];
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const LOGO_EXTS = ['.png', '.svg', '.webp', '.jpg'];

function findFirstExisting(relDir, baseName, exts = IMAGE_EXTS) {
  const absDir = path.join(PUBLIC_DIR, relDir);
  if (!fs.existsSync(absDir)) return null;

  for (const ext of exts) {
    const fileName = `${baseName}${ext}`;
    const fullPath = path.join(absDir, fileName);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      const webDir = relDir.replace(/\\/g, '/');
      return `/${webDir}/${fileName}`;
    }
  }
  return null;
}

function listImagesInDir(relDir) {
  const absDir = path.join(PUBLIC_DIR, relDir);
  if (!fs.existsSync(absDir)) return [];

  const webDir = relDir.replace(/\\/g, '/');
  return fs
    .readdirSync(absDir)
    .filter((f) => IMAGE_EXTS.includes(path.extname(f).toLowerCase()))
    .sort()
    .map((f) => `/${webDir}/${f}`);
}

// GET /api/assets/manifest — Yerel görselleri 404 üretmeden keşfeder
router.get('/manifest', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const backgrounds = {
    default:
      findFirstExisting('assets/backgrounds', 'default-stadium') ||
      findFirstExisting('assets/backgrounds', 'hero-bg'),
    hero:
      findFirstExisting('assets/backgrounds', 'default-stadium') ||
      findFirstExisting('assets/backgrounds', 'hero-bg'),
  };
  const logos = {};
  const references = {};

  for (const code of CLUB_CODES) {
    backgrounds[code] = findFirstExisting('assets/backgrounds', `${code}-bg`);
    logos[code] = findFirstExisting('assets/logos', code, LOGO_EXTS);

    const refDir = `references/${code}`;
    const allRefs = listImagesInDir(refDir);
    const exterior =
      findFirstExisting(refDir, 'exterior') ||
      allRefs.find((u) => /exterior|dis|cephe|stadyum/i.test(u)) ||
      allRefs[0] ||
      null;
    const gate =
      findFirstExisting(refDir, 'gate') ||
      allRefs.find((u) => /gate|kapi|turnike/i.test(u)) ||
      allRefs[1] ||
      null;

    references[code] = {
      exterior,
      gate,
      all: allRefs,
    };
  }

  res.json({
    backgrounds,
    logos,
    references,
    scanned_at: new Date().toISOString(),
  });
});

export default router;
