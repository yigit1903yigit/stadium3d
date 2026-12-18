import { Router } from 'express';
import db from '../db.js';

const router = Router();

// GET /api/stadiums — Tüm stadyumlar ve güncel doluluk oranları
router.get('/stadiums', (req, res, next) => {
  try {
    const stadiums = db
      .prepare(`
        WITH seat_stats AS (
          SELECT
            b.stadium_id,
            COUNT(se.id) AS total_seats,
            SUM(CASE WHEN se.status = 'sold' THEN 1 ELSE 0 END) AS sold_seats,
            SUM(CASE WHEN se.status = 'available' THEN 1 ELSE 0 END) AS available_seats,
            MIN(b.price) AS min_price,
            MAX(b.price) AS max_price,
            COUNT(DISTINCT b.id) AS block_count
          FROM blocks b
          JOIN seats se ON se.block_id = b.id
          GROUP BY b.stadium_id
        ),
        match_stats AS (
          SELECT
            stadium_id,
            COUNT(*) AS upcoming_matches_count
          FROM matches
          WHERE status = 'upcoming'
          GROUP BY stadium_id
        )
        SELECT
          st.*,
          COALESCE(ss.total_seats, 0) AS total_seats,
          COALESCE(ss.sold_seats, 0) AS sold_seats,
          COALESCE(ss.available_seats, 0) AS available_seats,
          COALESCE(ss.block_count, 0) AS block_count,
          COALESCE(ss.min_price, 0) AS min_price,
          COALESCE(ss.max_price, 0) AS max_price,
          COALESCE(ms.upcoming_matches_count, 0) AS upcoming_matches_count,
          CASE
            WHEN COALESCE(ss.total_seats, 0) > 0
            THEN ROUND(100.0 * ss.sold_seats / ss.total_seats, 1)
            ELSE 0
          END AS occupancy_rate
        FROM stadiums st
        LEFT JOIN seat_stats ss ON ss.stadium_id = st.id
        LEFT JOIN match_stats ms ON ms.stadium_id = st.id
        ORDER BY st.id ASC
      `)
      .all();

    res.json({ stadiums });
  } catch (err) {
    next(err);
  }
});

// GET /api/stadiums/:code — Stadyum detayı, maçları ve blokları
router.get('/stadiums/:code', (req, res, next) => {
  try {
    const code = String(req.params.code || '').trim().toLowerCase();

    const stadium = db
      .prepare(`
        WITH seat_stats AS (
          SELECT
            b.stadium_id,
            COUNT(se.id) AS total_seats,
            SUM(CASE WHEN se.status = 'sold' THEN 1 ELSE 0 END) AS sold_seats,
            SUM(CASE WHEN se.status = 'available' THEN 1 ELSE 0 END) AS available_seats
          FROM blocks b
          JOIN seats se ON se.block_id = b.id
          GROUP BY b.stadium_id
        )
        SELECT
          st.*,
          COALESCE(ss.total_seats, 0) AS total_seats,
          COALESCE(ss.sold_seats, 0) AS sold_seats,
          COALESCE(ss.available_seats, 0) AS available_seats,
          CASE
            WHEN COALESCE(ss.total_seats, 0) > 0
            THEN ROUND(100.0 * ss.sold_seats / ss.total_seats, 1)
            ELSE 0
          END AS occupancy_rate
        FROM stadiums st
        LEFT JOIN seat_stats ss ON ss.stadium_id = st.id
        WHERE LOWER(st.code) = ?
      `)
      .get(code);

    if (!stadium) {
      return res.status(404).json({ error: 'Stadyum bulunamadı.' });
    }

    const matches = db
      .prepare(`
        SELECT id, stadium_id, home_team, away_team, match_date, league, status
        FROM matches
        WHERE stadium_id = ?
        ORDER BY match_date ASC
      `)
      .all(stadium.id);

    const blocks = db
      .prepare(`
        SELECT
          b.*,
          COUNT(se.id) AS total_seats,
          SUM(CASE WHEN se.status = 'available' THEN 1 ELSE 0 END) AS available_seats,
          SUM(CASE WHEN se.status = 'sold' THEN 1 ELSE 0 END) AS sold_seats,
          CASE
            WHEN COUNT(se.id) > 0
            THEN ROUND(100.0 * SUM(CASE WHEN se.status = 'sold' THEN 1 ELSE 0 END) / COUNT(se.id), 1)
            ELSE 0
          END AS occupancy_rate
        FROM blocks b
        LEFT JOIN seats se ON se.block_id = b.id
        WHERE b.stadium_id = ?
        GROUP BY b.id
        ORDER BY b.id ASC
      `)
      .all(stadium.id);

    res.json({ stadium, matches, blocks });
  } catch (err) {
    next(err);
  }
});

// GET /api/blocks/:blockId/seats — Bloğun tüm koltukları ve durumları
router.get('/blocks/:blockId/seats', (req, res, next) => {
  try {
    const blockId = Number(req.params.blockId);
    if (!Number.isInteger(blockId) || blockId <= 0) {
      return res.status(400).json({ error: 'Geçersiz blok kimliği.' });
    }

    const block = db
      .prepare(`
        SELECT
          b.*,
          st.code AS stadium_code,
          st.name AS stadium_name,
          st.club_name,
          st.city,
          st.lat,
          st.lng,
          st.primary_color,
          st.secondary_color,
          st.accent_color
        FROM blocks b
        JOIN stadiums st ON st.id = b.stadium_id
        WHERE b.id = ?
      `)
      .get(blockId);

    if (!block) {
      return res.status(404).json({ error: 'Blok bulunamadı.' });
    }

    const seats = db
      .prepare(`
        SELECT id, block_id, row_label, seat_number, status
        FROM seats
        WHERE block_id = ?
        ORDER BY row_label ASC, seat_number ASC
      `)
      .all(blockId);

    const availableCount = seats.filter((s) => s.status === 'available').length;
    const soldCount = seats.length - availableCount;

    res.json({
      block: {
        ...block,
        total_seats: seats.length,
        available_seats: availableCount,
        sold_seats: soldCount,
      },
      seats,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
