import { useState } from 'react';
import RateEntry from './components/RateEntry.jsx';
import Dashboard from './components/Dashboard.jsx';
import Trend from './components/Trend.jsx';
import './App.css';

const TABS = [
  { id: 'entry', label: 'Rate Entry' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'trend', label: 'Trend' },
];

export default function App() {
  const [tab, setTab] = useState('entry');

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-title">
          <h1>La Quinta by Wyndham — Smyrna, TN</h1>
          <p>Competitive Pricing Dashboard</p>
        </div>
        <nav className="tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`tab ${tab === t.id ? 'tab-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {tab === 'entry' && <RateEntry />}
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'trend' && <Trend />}
      </main>
    </div>
  );
}
