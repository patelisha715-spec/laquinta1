# La Quinta Smyrna — Competitive Pricing Dashboard

Internal tool for daily rate entry and competitive pricing analysis at the
La Quinta by Wyndham in Smyrna, TN.

## Stack

- **Client:** React (Vite)
- **Server:** Node/Express
- **Storage:** SQLite (via `better-sqlite3`), single file at `server/data/pricing.db`

No user accounts — this is a single shared tool for front-desk/revenue staff.

## Running locally

```bash
npm run install:all   # installs server + client deps
npm run dev           # runs server (:4000) and client (:5173) together
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the
Express server.

For production, build the client and serve it separately, or add static
serving to the Express app; `npm run build` builds the client only.

## How it works

- **Rate Entry** — bulk table for the next 60 days: our rate, occupancy %,
  up to 6 competitor rates, and an event/note field. Edits autosave ~1s
  after you stop typing (or click "Save now"). Competitor names/active
  slots are editable under "Manage competitor list".
- **Dashboard** — per date: our rate vs. competitor avg/low/high, a status
  flag (Underpriced / In line / Overpriced, at the ±10% threshold), and a
  plain-English recommendation. Dates with a note are highlighted.
- **Trend** — line chart of our rate vs. competitor average over the last
  90 days.

Every save appends a new history row rather than overwriting, so past
rate decisions and competitor data are preserved. The dashboard/trend
views always read the latest value per date.
