import crypto from 'node:crypto';
import { Router } from 'express';
import db from '../db.js';

const router = Router();

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function formatSqlDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

const getEnrichedTicketStmt = db.prepare(`
  SELECT
    t.id,
    t.ticket_code,
    t.match_id,
    t.seat_id,
    t.buyer_name,
    t.buyer_passolig_no,
    t.price_paid,
    t.created_at,
    m.home_team,
    m.away_team,
    m.match_date,
    m.league,
    se.row_label,
    se.seat_number,
    b.id AS block_id,
    b.code AS block_code,
    b.name AS block_name,
    b.tribune_name,
    b.gate_name,
    b.tier,
    b.category,
    b.angle_deg,
    b.elevation_m,
    b.distance_m,
    st.id AS stadium_id,
    st.code AS stadium_code,
    st.name AS stadium_name,
    st.club_name,
    st.city,
    st.lat,
    st.lng,
    st.primary_color,
    st.secondary_color,
    st.accent_color
  FROM tickets t
  JOIN matches m ON m.id = t.match_id
  JOIN seats se ON se.id = t.seat_id
  JOIN blocks b ON b.id = se.block_id
  JOIN stadiums st ON st.id = b.stadium_id
  WHERE t.id = ?
`);

const purchaseTicketTx = db.transaction(({ matchId, seatId, buyerName, buyerPassoligNo }) => {
  const seatContext = db
    .prepare(`
      SELECT
        se.id AS seat_id,
        se.status,
        se.row_label,
        se.seat_number,
        b.id AS block_id,
        b.stadium_id,
        b.code AS block_code,
        b.price,
        st.code AS stadium_code
      FROM seats se
      JOIN blocks b ON b.id = se.block_id
      JOIN stadiums st ON st.id = b.stadium_id
      WHERE se.id = ?
    `)
    .get(seatId);

  if (!seatContext) {
    throw new ApiError(404, 'Seçilen koltuk bulunamadı.');
  }

  const match = db.prepare('SELECT id, stadium_id FROM matches WHERE id = ?').get(matchId);
  if (!match) {
    throw new ApiError(404, 'Seçilen maç bulunamadı.');
  }

  if (match.stadium_id !== seatContext.stadium_id) {
    throw new ApiError(400, 'Seçilen koltuk bu maçın oynanacağı stadyuma ait değil.');
  }

  if (seatContext.status !== 'available') {
    throw new ApiError(409, 'Bu koltuk zaten satılmış. Lütfen başka bir boş koltuk seçiniz.');
  }

  const updated = db
    .prepare("UPDATE seats SET status = 'sold' WHERE id = ? AND status = 'available'")
    .run(seatId);

  if (updated.changes !== 1) {
    throw new ApiError(409, 'Koltuk az önce başka bir kullanıcı tarafından satın alındı.');
  }

  const cleanBlockCode = seatContext.block_code.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const ticketCode = `PS-${seatContext.stadium_code.toUpperCase()}-${cleanBlockCode}-${randomSuffix}`;
  const createdAt = formatSqlDate(new Date());

  const inserted = db
    .prepare(`
      INSERT INTO tickets (
        ticket_code, match_id, seat_id, buyer_name, buyer_passolig_no, price_paid, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(ticketCode, matchId, seatId, buyerName, buyerPassoligNo, seatContext.price, createdAt);

  return getEnrichedTicketStmt.get(inserted.lastInsertRowid);
});

// POST /api/tickets — Transaction içinde koltuk doğrulama, satma ve bilet oluşturma
router.post('/', (req, res, next) => {
  try {
    const matchId = Number(req.body?.match_id);
    const seatId = Number(req.body?.seat_id);
    const buyerName = String(req.body?.buyer_name || '').trim();
    const buyerPassoligNo = String(req.body?.buyer_passolig_no || '').trim();

    if (!Number.isInteger(matchId) || matchId <= 0) {
      return res.status(400).json({ error: 'Geçerli bir maç seçilmelidir.' });
    }
    if (!Number.isInteger(seatId) || seatId <= 0) {
      return res.status(400).json({ error: 'Geçerli bir koltuk seçilmelidir.' });
    }
    if (buyerName.length < 3) {
      return res.status(400).json({ error: 'Lütfen geçerli bir Ad Soyad giriniz (en az 3 karakter).' });
    }
    if (!/^[0-9]{11}$/.test(buyerPassoligNo) && !/^[A-Za-z0-9-]{6,20}$/.test(buyerPassoligNo)) {
      return res
        .status(400)
        .json({ error: 'Lütfen 11 haneli T.C. Kimlik No veya geçerli Passolig Kart No giriniz.' });
    }

    const ticket = purchaseTicketTx({ matchId, seatId, buyerName, buyerPassoligNo });
    return res.status(201).json({
      message: 'Biletiniz başarıyla oluşturuldu.',
      ticket,
    });
  } catch (err) {
    if (err instanceof ApiError) {
      return res.status(err.status).json({ error: err.message });
    }
    return next(err);
  }
});

// GET /api/tickets — Alınan biletler listesi
router.get('/', (req, res, next) => {
  try {
    const stadiumCode = req.query.stadium ? String(req.query.stadium).trim().toLowerCase() : null;
    const search = req.query.search ? String(req.query.search).trim() : null;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 60));

    const whereClauses = [];
    const params = [];

    if (stadiumCode && stadiumCode !== 'all') {
      whereClauses.push('LOWER(st.code) = ?');
      params.push(stadiumCode);
    }

    if (search) {
      whereClauses.push(
        '(t.ticket_code LIKE ? OR t.buyer_name LIKE ? OR t.buyer_passolig_no LIKE ?)'
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const tickets = db
      .prepare(`
        SELECT
          t.id,
          t.ticket_code,
          t.match_id,
          t.seat_id,
          t.buyer_name,
          t.buyer_passolig_no,
          t.price_paid,
          t.created_at,
          m.home_team,
          m.away_team,
          m.match_date,
          m.league,
          se.row_label,
          se.seat_number,
          b.id AS block_id,
          b.code AS block_code,
          b.name AS block_name,
          b.tribune_name,
          b.gate_name,
          b.tier,
          b.category,
          b.angle_deg,
          b.elevation_m,
          b.distance_m,
          st.id AS stadium_id,
          st.code AS stadium_code,
          st.name AS stadium_name,
          st.club_name,
          st.city,
          st.lat,
          st.lng,
          st.primary_color,
          st.secondary_color,
          st.accent_color
        FROM tickets t
        JOIN matches m ON m.id = t.match_id
        JOIN seats se ON se.id = t.seat_id
        JOIN blocks b ON b.id = se.block_id
        JOIN stadiums st ON st.id = b.stadium_id
        ${whereSql}
        ORDER BY t.created_at DESC, t.id DESC
        LIMIT ?
      `)
      .all(...params, limit);

    res.json({ tickets, count: tickets.length });
  } catch (err) {
    next(err);
  }
});

export default router;
