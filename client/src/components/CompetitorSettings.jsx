import { useState } from 'react';
import { api } from '../api.js';

export default function CompetitorSettings({ competitors, onChange }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(null);

  async function handleNameBlur(comp, value) {
    const trimmed = value.trim();
    if (!trimmed || trimmed === comp.name) return;
    setSaving(comp.id);
    const updated = await api.updateCompetitor(comp.id, { name: trimmed });
    onChange((prev) => prev.map((c) => (c.id === comp.id ? updated : c)));
    setSaving(null);
  }

  async function handleActiveToggle(comp) {
    setSaving(comp.id);
    const updated = await api.updateCompetitor(comp.id, { active: comp.active ? 0 : 1 });
    onChange((prev) => prev.map((c) => (c.id === comp.id ? updated : c)));
    setSaving(null);
  }

  return (
    <div className="competitor-settings">
      <button className="link-button" onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide' : 'Manage'} competitor list
      </button>
      {open && (
        <div className="competitor-settings-panel">
          {competitors.map((c) => (
            <div key={c.id} className="competitor-settings-row">
              <input
                type="checkbox"
                checked={!!c.active}
                onChange={() => handleActiveToggle(c)}
                title="Show this competitor's column"
              />
              <input
                type="text"
                defaultValue={c.name}
                key={c.name}
                onBlur={(e) => handleNameBlur(c, e.target.value)}
                className="competitor-name-input"
              />
              {saving === c.id && <span className="saving-dot">saving…</span>}
            </div>
          ))}
          <p className="hint">Uncheck a slot to hide it from the entry table and dashboard.</p>
        </div>
      )}
    </div>
  );
}
