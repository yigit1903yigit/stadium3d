import { Router } from 'express';
import db from '../db.js';

const router = Router();

// GET /api/analytics — SQL JOIN ve GROUP BY ile YBS Analitik Paneli verileri
router.get('/', (req, res, next) => {
  try {
    // 1. Stadyum bazlı doluluk oranı ve toplam bilet geliri (JOIN + GROUP BY)
    const stadiumStats = db
      .prepare(`
        WITH seat_agg AS (
          SELECT
            b.stadium_id,
            COUNT(se.id) AS total_seats,
            SUM(CASE WHEN se.status = 'sold' THEN 1 ELSE 0 END) AS sold_seats,
            SUM(CASE WHEN se.status = 'available' THEN 1 ELSE 0 END) AS available_seats
          FROM blocks b
          JOIN seats se ON se.block_id = b.id
          GROUP BY b.stadium_id
        ),
        ticket_agg AS (
          SELECT
            b.stadium_id,
            COUNT(t.id) AS tickets_sold,
            COALESCE(SUM(t.price_paid), 0) AS total_revenue
          FROM tickets t
          JOIN seats se ON se.id = t.seat_id
          JOIN blocks b ON b.id = se.block_id
          GROUP BY b.stadium_id
        )
        SELECT
          st.id,
          st.code,
          st.name,
          st.club_name,
          st.city,
          st.capacity,
          st.primary_color,
          st.secondary_color,
          st.accent_color,
          COALESCE(sa.total_seats, 0) AS total_seats,
          COALESCE(sa.sold_seats, 0) AS sold_seats,
          COALESCE(sa.available_seats, 0) AS available_seats,
          CASE
            WHEN COALESCE(sa.total_seats, 0) > 0
            THEN ROUND(100.0 * sa.sold_seats / sa.total_seats, 1)
            ELSE 0
          END AS occupancy_rate,
          COALESCE(ta.tickets_sold, 0) AS tickets_sold,
          COALESCE(ta.total_revenue, 0) AS total_revenue
        FROM stadiums st
        LEFT JOIN seat_agg sa ON sa.stadium_id = st.id
        LEFT JOIN ticket_agg ta ON ta.stadium_id = st.id
        ORDER BY occupancy_rate DESC, total_revenue DESC
      `)
      .all();

    // 2. En çok tercih edilen bloklar (JOIN + GROUP BY)
    const popularBlocks = db
      .prepare(`
        WITH block_revenue AS (
          SELECT
            se.block_id,
            COUNT(t.id) AS ticket_count,
            COALESCE(SUM(t.price_paid), 0) AS total_revenue
          FROM tickets t
          JOIN seats se ON se.id = t.seat_id
          GROUP BY se.block_id
        )
        SELECT
          b.id,
          b.code,
          b.name,
          b.tribune_name,
          b.gate_name,
          b.tier,
          b.category,
          b.price,
          st.code AS stadium_code,
          st.name AS stadium_name,
          st.club_name,
          st.primary_color,
          st.secondary_color,
          COUNT(se.id) AS total_seats,
          SUM(CASE WHEN se.status = 'sold' THEN 1 ELSE 0 END) AS sold_seats,
          ROUND(
            100.0 * SUM(CASE WHEN se.status = 'sold' THEN 1 ELSE 0 END) / COUNT(se.id),
            1
          ) AS occupancy_rate,
          COALESCE(br.total_revenue, 0) AS total_revenue
        FROM blocks b
        JOIN stadiums st ON st.id = b.stadium_id
        JOIN seats se ON se.block_id = b.id
        LEFT JOIN block_revenue br ON br.block_id = b.id
        GROUP BY b.id
        ORDER BY sold_seats DESC, total_revenue DESC
        LIMIT 8
      `)
      .all();

    // 3. Son 10 bilet satışı (JOIN)
    const recentSales = db
      .prepare(`
        SELECT
          t.id,
          t.ticket_code,
          t.buyer_name,
          t.buyer_passolig_no,
          t.price_paid,
          t.created_at,
          m.home_team,
          m.away_team,
          m.match_date,
          st.code AS stadium_code,
          st.name AS stadium_name,
          st.club_name,
          st.primary_color,
          st.secondary_color,
          b.code AS block_code,
          b.name AS block_name,
          b.tribune_name,
          b.gate_name,
          b.tier,
          se.row_label,
          se.seat_number
        FROM tickets t
        JOIN matches m ON m.id = t.match_id
        JOIN seats se ON se.id = t.seat_id
        JOIN blocks b ON b.id = se.block_id
        JOIN stadiums st ON st.id = b.stadium_id
        ORDER BY t.created_at DESC, t.id DESC
        LIMIT 10
      `)
      .all();

    // Genel YBS KPI özeti
    const totals = stadiumStats.reduce(
      (acc, st) => {
        acc.total_revenue += st.total_revenue;
        acc.total_tickets += st.tickets_sold;
        acc.total_seats += st.total_seats;
        acc.sold_seats += st.sold_seats;
        return acc;
      },
      { total_revenue: 0, total_tickets: 0, total_seats: 0, sold_seats: 0 }
    );

    const averageOccupancy =
      totals.total_seats > 0
        ? Number(((totals.sold_seats / totals.total_seats) * 100).toFixed(1))
        : 0;

    const topStadium = stadiumStats[0] || null;

    res.json({
      summary: {
        total_revenue: totals.total_revenue,
        total_tickets: totals.total_tickets,
        total_seats: totals.total_seats,
        sold_seats: totals.sold_seats,
        available_seats: totals.total_seats - totals.sold_seats,
        average_occupancy_rate: averageOccupancy,
        active_stadiums: stadiumStats.length,
        top_stadium: topStadium
          ? {
              code: topStadium.code,
              name: topStadium.name,
              club_name: topStadium.club_name,
              occupancy_rate: topStadium.occupancy_rate,
            }
          : null,
      },
      stadiums: stadiumStats,
      popular_blocks: popularBlocks,
      recent_sales: recentSales,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
