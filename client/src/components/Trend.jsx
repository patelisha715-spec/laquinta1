import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api.js';
import { todayISO, addDays, formatDateLabel } from '../dateUtils.js';

const LOOKBACK_DAYS = 90;

export default function Trend() {
  const end = useMemo(() => todayISO(), []);
  const start = useMemo(() => addDays(end, -LOOKBACK_DAYS), [end]);

  const [points, setPoints] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.getTrend(start, end).then((res) => {
      if (!cancelled) {
        setPoints(res.map((p) => ({ ...p, label: formatDateLabel(p.stay_date) })));
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  if (loading) return <div className="panel">Loading trend…</div>;

  if (!points || points.length === 0) {
    return (
      <div className="panel">
        No rate history yet for the last {LOOKBACK_DAYS} days. Once you enter rates, they'll show up
        here.
      </div>
    );
  }

  return (
    <div className="trend panel">
      <h2>Our Rate vs. Competitor Average — Last {LOOKBACK_DAYS} Days</h2>
      <ResponsiveContainer width="100%" height={420}>
        <LineChart data={points} margin={{ top: 8, right: 24, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" minTickGap={24} />
          <YAxis domain={['auto', 'auto']} tickFormatter={(v) => `$${v}`} />
          <Tooltip formatter={(v) => (v == null ? '—' : `$${v}`)} />
          <Legend />
          <Line type="monotone" dataKey="our_rate" name="Our Rate" stroke="#1d4ed8" dot={false} strokeWidth={2} connectNulls />
          <Line type="monotone" dataKey="comp_avg" name="Comp Avg" stroke="#d97706" dot={false} strokeWidth={2} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
