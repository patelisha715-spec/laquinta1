import { Router } from 'express';
import { getLatestSnapshotRange, computeAnalysis, getActiveCompetitors } from '../pricing.js';

const router = Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/trend?start=YYYY-MM-DD&end=YYYY-MM-DD
// Lightweight series for the trend chart: our rate vs. comp avg per date.
router.get('/', (req, res) => {
  const { start, end } = req.query;
  if (!DATE_RE.test(start || '') || !DATE_RE.test(end || '')) {
    return res.status(400).json({ error: 'start and end query params (YYYY-MM-DD) are required' });
  }

  const competitors = getActiveCompetitors();
  const snapshot = getLatestSnapshotRange(start, end);

  const points = [];
  for (const date of dateRange(start, end)) {
    const entry = snapshot[date];
    if (!entry) continue;

    const activeRates = {};
    for (const c of competitors) {
      const rate = entry.competitor_rates[c.id];
      if (rate != null) activeRates[c.id] = rate;
    }
    const { comp_avg } = computeAnalysis(entry.our_rate, activeRates);

    if (entry.our_rate == null && comp_avg == null) continue;
    points.push({ stay_date: date, our_rate: entry.our_rate, comp_avg });
  }

  res.json(points);
});

function* dateRange(start, end) {
  const cur = new Date(start + 'T00:00:00Z');
  const last = new Date(end + 'T00:00:00Z');
  while (cur <= last) {
    yield cur.toISOString().slice(0, 10);
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
}

export default router;
