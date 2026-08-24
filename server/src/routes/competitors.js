import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const competitors = db.prepare('SELECT id, slot, name, active FROM competitors ORDER BY slot').all();
  res.json(competitors);
});

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { name, active } = req.body;

  const existing = db.prepare('SELECT id FROM competitors WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Competitor not found' });

  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    return res.status(400).json({ error: 'name must be a non-empty string' });
  }

  const fields = [];
  const values = [];
  if (name !== undefined) {
    fields.push('name = ?');
    values.push(name.trim());
  }
  if (active !== undefined) {
    fields.push('active = ?');
    values.push(active ? 1 : 0);
  }
  if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

  values.push(id);
  db.prepare(`UPDATE competitors SET ${fields.join(', ')} WHERE id = ?`).run(...values);

  res.json(db.prepare('SELECT id, slot, name, active FROM competitors WHERE id = ?').get(id));
});

export default router;
