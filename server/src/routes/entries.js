import { Router } from 'express';
import { db } from '../db.js';
import { getLatestSnapshotRange } from '../pricing.js';

const router = Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validRange(start, end) {
  return typeof start === 'string' && typeof end === 'string' && DATE_RE.test(start) && DATE_RE.test(end);
}

// GET /api/entries?start=YYYY-MM-DD&end=YYYY-MM-DD
// Returns the latest known state for each date in range, keyed by stay_date.
router.get('/', (req, res) => {
  const { start, end } = req.query;
  if (!validRange(start, end)) {
    return res.status(400).json({ error: 'start and end query params (YYYY-MM-DD) are required' });
  }
  res.json(getLatestSnapshotRange(start, end));
});

const insertRateEntry = db.prepare(
  'INSERT INTO rate_entries (stay_date, our_rate, occupancy) VALUES (?, ?, ?)'
);
const insertCompetitorRate = db.prepare(
  'INSERT INTO competitor_rates (stay_date, competitor_id, rate) VALUES (?, ?, ?)'
);
const upsertNote = db.prepare(`
  INSERT INTO date_notes (stay_date, note, updated_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ON CONFLICT(stay_date) DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at
`);
const deleteNote = db.prepare('DELETE FROM date_notes WHERE stay_date = ?');

// POST /api/entries/bulk
// body: { entries: [ { stay_date, our_rate?, occupancy?, competitor_rates?: {id: rate}, note? } ] }
// Only fields present on an entry are written. Rate/occupancy writes always
// append a new history row; notes are upserted (only the latest matters).
const saveBulk = db.transaction((entries) => {
  for (const entry of entries) {
    const { stay_date } = entry;
    if (!DATE_RE.test(stay_date)) continue;

    const hasOurRate = Object.prototype.hasOwnProperty.call(entry, 'our_rate');
    const hasOccupancy = Object.prototype.hasOwnProperty.call(entry, 'occupancy');
    if (hasOurRate || hasOccupancy) {
      insertRateEntry.run(
        stay_date,
        hasOurRate ? toNumOrNull(entry.our_rate) : null,
        hasOccupancy ? toNumOrNull(entry.occupancy) : null
      );
    }

    if (entry.competitor_rates && typeof entry.competitor_rates === 'object') {
      for (const [competitorId, rate] of Object.entries(entry.competitor_rates)) {
        insertCompetitorRate.run(stay_date, Number(competitorId), toNumOrNull(rate));
      }
    }

    if (Object.prototype.hasOwnProperty.call(entry, 'note')) {
      const note = typeof entry.note === 'string' ? entry.note.trim() : '';
      if (note) upsertNote.run(stay_date, note);
      else deleteNote.run(stay_date);
    }
  }
});

function toNumOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

router.post('/bulk', (req, res) => {
  const { entries } = req.body;
  if (!Array.isArray(entries)) {
    return res.status(400).json({ error: 'entries must be an array' });
  }
  saveBulk(entries);
  res.json({ saved: entries.length });
});

export default router;
