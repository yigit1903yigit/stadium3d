import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const DB_PATH = path.join(dataDir, 'passostad.db');

const db = new Database(DB_PATH);

// İlişkisel bütünlük ve yüksek eşzamanlılık için SQLite ayarları
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

export function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stadiums (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      club_name TEXT NOT NULL,
      city TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      primary_color TEXT NOT NULL,
      secondary_color TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stadium_id INTEGER NOT NULL,
      home_team TEXT NOT NULL,
      away_team TEXT NOT NULL,
      match_date TEXT NOT NULL,
      league TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'upcoming',
      FOREIGN KEY (stadium_id) REFERENCES stadiums(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stadium_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      tribune_name TEXT NOT NULL,
      gate_name TEXT NOT NULL,
      tier TEXT NOT NULL CHECK (tier IN ('Alt', 'Üst')),
      category TEXT NOT NULL,
      price INTEGER NOT NULL,
      angle_deg REAL NOT NULL,
      elevation_m REAL NOT NULL,
      distance_m REAL NOT NULL,
      FOREIGN KEY (stadium_id) REFERENCES stadiums(id) ON DELETE CASCADE,
      UNIQUE (stadium_id, code)
    );

    CREATE TABLE IF NOT EXISTS seats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      block_id INTEGER NOT NULL,
      row_label TEXT NOT NULL,
      seat_number INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold')),
      FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE CASCADE,
      UNIQUE (block_id, row_label, seat_number)
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT NOT NULL UNIQUE,
      match_id INTEGER NOT NULL,
      seat_id INTEGER NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_passolig_no TEXT NOT NULL,
      price_paid INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_matches_stadium ON matches(stadium_id);
    CREATE INDEX IF NOT EXISTS idx_blocks_stadium ON blocks(stadium_id);
    CREATE INDEX IF NOT EXISTS idx_seats_block_status ON seats(block_id, status);
    CREATE INDEX IF NOT EXISTS idx_tickets_match ON tickets(match_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_seat ON tickets(seat_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at);
  `);
}

initializeSchema();

export default db;
