import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { todayISO, addDays, formatDateLabel, isWeekend } from '../dateUtils.js';

const HORIZON_DAYS = 60;

const STATUS_CLASS = {
  Underpriced: 'status-underpriced',
  'In line': 'status-inline',
  Overpriced: 'status-overpriced',
};

export default function Dashboard() {
  const start = useMemo(() => todayISO(), []);
  const end = useMemo(() => addDays(start, HORIZON_DAYS - 1), [start]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.getDashboard(start, end).then((res) => {
      if (!cancelled) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  if (loading || !data) return <div className="panel">Loading dashboard…</div>;

  return (
    <div className="dashboard">
      <div className="table-scroll">
        <table className="dashboard-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Our Rate</th>
              <th>Comp Avg</th>
              <th>Comp Low</th>
              <th>Comp High</th>
              <th>Status</th>
              <th>Recommendation</th>
            </tr>
          </thead>
          <tbody>
            {data.days.map((day) => (
              <tr
                key={day.stay_date}
                className={`${isWeekend(day.stay_date) ? 'row-weekend' : ''} ${
                  day.note ? 'row-event' : ''
                } ${day.stay_date === start ? 'row-today' : ''}`}
              >
                <td>
                  <div className="date-cell">
                    <span>{formatDateLabel(day.stay_date)}</span>
                    {day.note && <span className="event-badge" title={day.note}>{day.note}</span>}
                  </div>
                </td>
                <td>{fmtMoney(day.our_rate)}</td>
                <td>{fmtMoney(day.comp_avg)}</td>
                <td>{fmtMoney(day.comp_min)}</td>
                <td>{fmtMoney(day.comp_max)}</td>
                <td>
                  {day.status && (
                    <span className={`status-pill ${STATUS_CLASS[day.status]}`}>{day.status}</span>
                  )}
                </td>
                <td className="recommendation-cell">{day.recommendation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function fmtMoney(v) {
  if (v == null) return '—';
  return `$${v}`;
}
