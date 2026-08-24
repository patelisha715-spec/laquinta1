import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { todayISO, addDays, dateRangeArray, formatDateLabel, isWeekend } from '../dateUtils.js';
import CompetitorSettings from './CompetitorSettings.jsx';

const HORIZON_DAYS = 60;
const AUTOSAVE_DELAY_MS = 1200;

function emptyRow() {
  return { our_rate: '', occupancy: '', competitors: {}, note: '' };
}

function numOrNull(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
}

export default function RateEntry() {
  const start = useMemo(() => todayISO(), []);
  const end = useMemo(() => addDays(start, HORIZON_DAYS - 1), [start]);
  const dates = useMemo(() => dateRangeArray(start, end), [start, end]);

  const [competitors, setCompetitors] = useState([]);
  const [rows, setRows] = useState({});
  const [dirty, setDirty] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const [error, setError] = useState(null);
  const autosaveTimer = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const [comps, entries] = await Promise.all([api.getCompetitors(), api.getEntries(start, end)]);
      if (cancelled) return;

      const nextRows = {};
      for (const date of dates) {
        const e = entries[date];
        nextRows[date] = e
          ? {
              our_rate: e.our_rate ?? '',
              occupancy: e.occupancy ?? '',
              competitors: Object.fromEntries(
                Object.entries(e.competitor_rates || {}).map(([id, v]) => [id, v ?? ''])
              ),
              note: e.note ?? '',
            }
          : emptyRow();
      }
      setCompetitors(comps);
      setRows(nextRows);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [start, end, dates]);

  const activeCompetitors = competitors.filter((c) => c.active);

  const saveDirty = useCallback(
    async (dirtySet) => {
      if (dirtySet.size === 0) return;
      setSaveState('saving');
      try {
        const entries = [...dirtySet].map((date) => {
          const row = rowsRef.current[date] || emptyRow();
          return {
            stay_date: date,
            our_rate: numOrNull(row.our_rate),
            occupancy: numOrNull(row.occupancy),
            competitor_rates: Object.fromEntries(
              activeCompetitorsRef.current.map((c) => [c.id, numOrNull(row.competitors[c.id])])
            ),
            note: row.note || '',
          };
        });
        await api.saveEntriesBulk(entries);
        setDirty((prev) => {
          const next = new Set(prev);
          for (const d of dirtySet) next.delete(d);
          return next;
        });
        setSaveState('saved');
        setError(null);
      } catch (err) {
        setSaveState('error');
        setError(err.message);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Refs so the debounced autosave always reads the latest state without
  // re-creating the timer on every keystroke.
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const activeCompetitorsRef = useRef(activeCompetitors);
  activeCompetitorsRef.current = activeCompetitors;

  function scheduleAutosave(nextDirty) {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      saveDirty(nextDirty);
    }, AUTOSAVE_DELAY_MS);
  }

  function markDirty(date) {
    setDirty((prev) => {
      const next = new Set(prev).add(date);
      scheduleAutosave(next);
      return next;
    });
  }

  function updateField(date, field, value) {
    setRows((prev) => ({ ...prev, [date]: { ...prev[date], [field]: value } }));
    markDirty(date);
  }

  function updateCompetitorField(date, competitorId, value) {
    setRows((prev) => ({
      ...prev,
      [date]: {
        ...prev[date],
        competitors: { ...prev[date].competitors, [competitorId]: value },
      },
    }));
    markDirty(date);
  }

  function handleSaveNow() {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    saveDirty(dirty);
  }

  useEffect(() => {
    function handleBeforeUnload(e) {
      if (dirty.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  if (loading) return <div className="panel">Loading rate entry sheet…</div>;

  return (
    <div className="rate-entry">
      <div className="rate-entry-toolbar">
        <div className="save-status">
          {saveState === 'saving' && <span className="status-saving">Saving…</span>}
          {saveState === 'saved' && dirty.size === 0 && <span className="status-saved">All changes saved</span>}
          {saveState === 'error' && <span className="status-error">Save failed: {error}</span>}
          {dirty.size > 0 && saveState !== 'saving' && (
            <span className="status-dirty">{dirty.size} unsaved change{dirty.size === 1 ? '' : 's'}</span>
          )}
        </div>
        <button className="save-button" onClick={handleSaveNow} disabled={dirty.size === 0}>
          Save now
        </button>
      </div>

      <CompetitorSettings competitors={competitors} onChange={setCompetitors} />

      <div className="table-scroll">
        <table className="entry-table">
          <thead>
            <tr>
              <th className="col-date">Date</th>
              <th className="col-rate">Our Rate</th>
              <th className="col-occ">Occ %</th>
              {activeCompetitors.map((c) => (
                <th key={c.id} className="col-comp">
                  {c.name}
                </th>
              ))}
              <th className="col-note">Event / Note</th>
            </tr>
          </thead>
          <tbody>
            {dates.map((date) => {
              const row = rows[date] || emptyRow();
              const hasNote = !!row.note;
              return (
                <tr
                  key={date}
                  className={`${isWeekend(date) ? 'row-weekend' : ''} ${hasNote ? 'row-event' : ''} ${
                    date === start ? 'row-today' : ''
                  }`}
                >
                  <td className="col-date">{formatDateLabel(date)}</td>
                  <td className="col-rate">
                    <input
                      type="number"
                      inputMode="decimal"
                      value={row.our_rate}
                      onChange={(e) => updateField(date, 'our_rate', e.target.value)}
                      placeholder="—"
                    />
                  </td>
                  <td className="col-occ">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="100"
                      value={row.occupancy}
                      onChange={(e) => updateField(date, 'occupancy', e.target.value)}
                      placeholder="—"
                    />
                  </td>
                  {activeCompetitors.map((c) => (
                    <td key={c.id} className="col-comp">
                      <input
                        type="number"
                        inputMode="decimal"
                        value={row.competitors[c.id] ?? ''}
                        onChange={(e) => updateCompetitorField(date, c.id, e.target.value)}
                        placeholder="—"
                      />
                    </td>
                  ))}
                  <td className="col-note">
                    <input
                      type="text"
                      value={row.note}
                      onChange={(e) => updateField(date, 'note', e.target.value)}
                      placeholder="e.g. Nissan Stadium concert"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
