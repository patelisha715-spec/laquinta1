import { db } from './db.js';

const latestRateEntryStmt = db.prepare(`
  SELECT stay_date, our_rate, occupancy, created_at
  FROM rate_entries re
  WHERE stay_date BETWEEN ? AND ?
    AND created_at = (
      SELECT MAX(created_at) FROM rate_entries re2 WHERE re2.stay_date = re.stay_date
    )
`);

const latestCompetitorRatesStmt = db.prepare(`
  SELECT stay_date, competitor_id, rate, created_at
  FROM competitor_rates cr
  WHERE stay_date BETWEEN ? AND ?
    AND created_at = (
      SELECT MAX(created_at) FROM competitor_rates cr2
      WHERE cr2.stay_date = cr.stay_date AND cr2.competitor_id = cr.competitor_id
    )
`);

const notesInRangeStmt = db.prepare(`
  SELECT stay_date, note FROM date_notes WHERE stay_date BETWEEN ? AND ?
`);

const activeCompetitorsStmt = db.prepare(`
  SELECT id, slot, name FROM competitors WHERE active = 1 ORDER BY slot
`);

// Builds { [stay_date]: { our_rate, occupancy, competitor_rates: { [competitor_id]: rate }, note } }
// for every date in [start, end], using the latest recorded value per date.
export function getLatestSnapshotRange(start, end) {
  const snapshot = {};

  for (const row of latestRateEntryStmt.all(start, end)) {
    snapshot[row.stay_date] = {
      stay_date: row.stay_date,
      our_rate: row.our_rate,
      occupancy: row.occupancy,
      updated_at: row.created_at,
      competitor_rates: {},
      note: null,
    };
  }

  for (const row of latestCompetitorRatesStmt.all(start, end)) {
    if (!snapshot[row.stay_date]) {
      snapshot[row.stay_date] = {
        stay_date: row.stay_date,
        our_rate: null,
        occupancy: null,
        updated_at: null,
        competitor_rates: {},
        note: null,
      };
    }
    snapshot[row.stay_date].competitor_rates[row.competitor_id] = row.rate;
  }

  for (const row of notesInRangeStmt.all(start, end)) {
    if (!snapshot[row.stay_date]) {
      snapshot[row.stay_date] = {
        stay_date: row.stay_date,
        our_rate: null,
        occupancy: null,
        updated_at: null,
        competitor_rates: {},
        note: null,
      };
    }
    snapshot[row.stay_date].note = row.note;
  }

  return snapshot;
}

const UNDERPRICED_THRESHOLD = -0.1;
const OVERPRICED_THRESHOLD = 0.1;

// Computes comp avg/min/max, a pricing status flag, and a plain-English
// recommendation for a single date's snapshot. Returns null fields when
// there isn't enough data (no rate entered yet, or no competitor rates).
export function computeAnalysis(ourRate, competitorRates) {
  const rates = Object.values(competitorRates).filter((r) => r != null && !Number.isNaN(r));

  if (rates.length === 0) {
    return {
      comp_avg: null,
      comp_min: null,
      comp_max: null,
      status: null,
      recommendation: 'Enter competitor rates for this date to see a recommendation.',
    };
  }

  const compAvg = rates.reduce((sum, r) => sum + r, 0) / rates.length;
  const compMin = Math.min(...rates);
  const compMax = Math.max(...rates);

  if (ourRate == null || Number.isNaN(ourRate)) {
    return {
      comp_avg: round2(compAvg),
      comp_min: round2(compMin),
      comp_max: round2(compMax),
      status: null,
      recommendation: `Comp avg is $${round2(compAvg)}. Enter our rate for this date to compare.`,
    };
  }

  const diffRatio = (ourRate - compAvg) / compAvg;
  let status;
  let recommendation;

  if (diffRatio < UNDERPRICED_THRESHOLD) {
    status = 'Underpriced';
    const target = Math.round(compAvg * 0.97);
    recommendation = `Comp avg is $${round2(compAvg)}, you're at $${round2(ourRate)} — consider raising toward $${target}.`;
  } else if (diffRatio > OVERPRICED_THRESHOLD) {
    status = 'Overpriced';
    const target = Math.round(compAvg * 1.03);
    recommendation = `Comp avg is $${round2(compAvg)}, you're at $${round2(ourRate)} — consider lowering toward $${target}.`;
  } else {
    status = 'In line';
    recommendation = `Comp avg is $${round2(compAvg)}, you're at $${round2(ourRate)} — priced in line with the market.`;
  }

  return {
    comp_avg: round2(compAvg),
    comp_min: round2(compMin),
    comp_max: round2(compMax),
    status,
    recommendation,
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function getActiveCompetitors() {
  return activeCompetitorsStmt.all();
}
