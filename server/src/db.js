import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'pricing.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS competitors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  );

  -- Every save inserts a new row so past rate decisions are never overwritten.
  -- The "current" value for a date is the row with the latest created_at.
  CREATE TABLE IF NOT EXISTS rate_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stay_date TEXT NOT NULL,
    our_rate REAL,
    occupancy REAL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS idx_rate_entries_date ON rate_entries (stay_date);

  CREATE TABLE IF NOT EXISTS competitor_rates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stay_date TEXT NOT NULL,
    competitor_id INTEGER NOT NULL REFERENCES competitors(id),
    rate REAL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS idx_competitor_rates_date ON competitor_rates (stay_date, competitor_id);

  CREATE TABLE IF NOT EXISTS date_notes (
    stay_date TEXT PRIMARY KEY,
    note TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
`);

const DEFAULT_COMPETITORS = [
  'Hampton Inn Smyrna',
  'Holiday Inn Express Smyrna',
  'Comfort Inn Smyrna',
  'Fairfield Inn Smyrna',
  'Competitor 5',
  'Competitor 6',
];

const competitorCount = db.prepare('SELECT COUNT(*) AS n FROM competitors').get().n;
if (competitorCount === 0) {
  const insert = db.prepare('INSERT INTO competitors (slot, name, active) VALUES (?, ?, ?)');
  const seed = db.transaction((names) => {
    names.forEach((name, i) => {
      const slot = i + 1;
      const active = slot <= 4 ? 1 : 0; // the two custom slots start inactive until named
      insert.run(slot, name, active);
    });
  });
  seed(DEFAULT_COMPETITORS);
}

export default db;
