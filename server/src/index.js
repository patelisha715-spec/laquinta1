import express from 'express';
import cors from 'cors';
import './db.js';
import competitorsRouter from './routes/competitors.js';
import entriesRouter from './routes/entries.js';
import dashboardRouter from './routes/dashboard.js';
import trendRouter from './routes/trend.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.use('/api/competitors', competitorsRouter);
app.use('/api/entries', entriesRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/trend', trendRouter);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`La Quinta Smyrna pricing server listening on http://localhost:${PORT}`);
});
