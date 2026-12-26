import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { BriefDashboardPage } from './pages/BriefDashboardPage';
import { BriefInsightsPage } from './pages/BriefInsightsPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { fetchInstruments } from './services/api';
import { Instrument } from './types/api';

function MarketPage() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [sector, setSector] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInstruments()
      .then(setInstruments)
      .finally(() => setLoading(false));
  }, []);

  const sectors = useMemo(
    () => ['All', ...Array.from(new Set(instruments.map((i) => i.sector)))],
    [instruments]
  );

  const filtered = useMemo(
    () => (sector === 'All' ? instruments : instruments.filter((i) => i.sector === sector)),
    [instruments, sector]
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171717]">Market Instruments</h1>
        <p className="text-xs text-[#8A8A8A]">Browse all available stocks by sector</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {sectors.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSector(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${sector === s
              ? 'bg-[#171717] text-white'
              : 'border border-[#EEEEEE] bg-white text-[#8A8A8A] hover:text-[#171717]'
              }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs">
        {loading ? (
          <p className="py-8 text-center text-xs text-[#8A8A8A]">Loading market instruments...</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((inst) => (
              <div
                key={inst.symbol}
                className="flex items-center justify-between rounded-lg border border-[#EEEEEE] p-3.5"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#171717]">{inst.symbol}</p>
                  <p className="truncate text-xs text-[#8A8A8A]">{inst.name}</p>
                </div>
                <span className="rounded-md bg-[#F5F5F5] px-2 py-1 text-[10px] font-medium text-[#8A8A8A]">
                  {inst.sector}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CalendarPage() {
  const events = [
    { day: '17', month: 'Dec', title: 'Market Close Brief', type: 'Briefing', time: '17 Dec 2026 • 15:30' },
    { day: '18', month: 'Dec', title: 'Watchlist Review', type: 'Call', time: '18 Dec 2026 • 11:30' },
    { day: '21', month: 'Dec', title: '20-Day High/Low Check', type: 'Briefing', time: '21 Dec 2026 • 18:00' },
    { day: '23', month: 'Dec', title: 'CSV Data Import Sync', type: 'Call', time: '23 Dec 2026 • 10:15' },
  ];
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight text-[#171717]">Calendar</h1>
      <div className="rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs space-y-3">
        {events.map((ev) => (
          <div key={ev.title} className="flex items-center gap-3 rounded-lg border border-[#EEEEEE] p-3">
            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-[#F5F5F5]">
              <span className="text-sm font-bold text-[#171717]">{ev.day}</span>
              <span className="text-[10px] text-[#8A8A8A]">{ev.month}</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#171717]">{ev.title}</p>
              <p className="text-xs text-[#8A8A8A]">{ev.type} • {ev.time}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight text-[#171717]">Settings</h1>
      <div className="rounded-xl border border-[#EEEEEE] bg-white p-6 shadow-2xs space-y-4 text-sm">
        <div>
          <p className="font-semibold text-[#171717]">Application Mode</p>
          <p className="text-xs text-[#8A8A8A]">
            Factual-only deterministic calculations. No Buy/Sell/Hold recommendations or AI predictions.
          </p>
        </div>
        <div className="border-t border-[#EEEEEE] pt-4">
          <p className="font-semibold text-[#171717]">Backend API</p>
          <p className="text-xs text-[#8A8A8A]">
            {import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<BriefDashboardPage />} />
          <Route path="/market" element={<MarketPage />} />
          <Route path="/watchlist" element={<WatchlistPage />} />
          <Route path="/insights" element={<BriefInsightsPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
