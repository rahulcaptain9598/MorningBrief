import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Check, Plus, Search } from 'lucide-react';
import {
  addToWatchlist,
  fetchDailyBrief,
  fetchInstruments,
  fetchWatchlist,
  removeFromWatchlist,
} from '../services/api';
import { BriefStockItem, Instrument, WatchlistItem } from '../types/api';

function formatInr(val: number | null | undefined): string {
  if (val === null || val === undefined) return '—';
  return `₹${val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function MarketPage() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [briefMap, setBriefMap] = useState<Record<string, BriefStockItem>>({});
  const [sector, setSector] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [busySymbol, setBusySymbol] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchInstruments(), fetchWatchlist(), fetchDailyBrief()])
      .then(([insts, watch, brief]) => {
        setInstruments(insts);
        setWatchlist(watch);
        const map: Record<string, BriefStockItem> = {};
        for (const s of brief.stocks) {
          map[s.symbol] = s;
        }
        setBriefMap(map);
      })
      .finally(() => setLoading(false));
  }, []);

  const watchlistSymbols = useMemo(
    () => new Set(watchlist.map((w) => w.symbol)),
    [watchlist]
  );

  const sectors = useMemo(
    () => ['All', ...Array.from(new Set(instruments.map((i) => i.sector)))],
    [instruments]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return instruments.filter((i) => {
      const matchesSector = sector === 'All' || i.sector === sector;
      const matchesSearch =
        !q || i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q);
      return matchesSector && matchesSearch;
    });
  }, [instruments, sector, search]);

  const handleToggle = async (symbol: string) => {
    setBusySymbol(symbol);
    try {
      if (watchlistSymbols.has(symbol)) {
        await removeFromWatchlist(symbol);
        setWatchlist((prev) => prev.filter((w) => w.symbol !== symbol));
      } else {
        const added = await addToWatchlist(symbol);
        setWatchlist((prev) => [...prev, added]);
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        console.error(err.response?.data?.message || err.message);
      }
    } finally {
      setBusySymbol(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717]">Market Instruments</h1>
          <p className="text-xs text-[#8A8A8A]">
            Browse all available stocks by sector and track live movements.
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8A8A8A]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by symbol or company..."
            className="w-64 rounded-lg border border-[#EEEEEE] bg-white py-2 pl-9 pr-3 text-xs text-[#171717] placeholder:text-[#8A8A8A] focus:border-[#2583D5] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {sectors.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSector(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              sector === s
                ? 'bg-[#171717] text-white'
                : 'border border-[#EEEEEE] bg-white text-[#8A8A8A] hover:text-[#171717]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="min-w-0 rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs">
        {loading ? (
          <p className="py-10 text-center text-xs text-[#8A8A8A]">Loading market instruments...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EEEEEE] text-[#8A8A8A]">
                  <th className="pb-2.5 pr-2 font-medium">#</th>
                  <th className="pb-2.5 pr-2 font-medium">Symbol</th>
                  <th className="pb-2.5 pr-2 font-medium">Company Name</th>
                  <th className="pb-2.5 pr-2 font-medium">Sector</th>
                  <th className="pb-2.5 pr-2 font-medium">LTP (₹)</th>
                  <th className="pb-2.5 pr-2 font-medium">Change</th>
                  <th className="pb-2.5 pr-2 font-medium">20D High</th>
                  <th className="pb-2.5 pr-2 font-medium">20D Low</th>
                  <th className="pb-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE]">
                {filtered.map((inst, idx) => {
                  const brief = briefMap[inst.symbol];
                  const inWatchlist = watchlistSymbols.has(inst.symbol);
                  const pct = brief?.dayChangePct;
                  const pos = (pct ?? 0) >= 0;
                  return (
                    <tr key={inst.symbol} className="hover:bg-neutral-50/70">
                      <td className="py-3 pr-2 tabular-nums text-[#8A8A8A]">{idx + 1}</td>
                      <td className="py-3 pr-2 font-semibold text-[#171717]">{inst.symbol}</td>
                      <td className="py-3 pr-2 text-[#171717]">{inst.name}</td>
                      <td className="py-3 pr-2 text-[#8A8A8A]">{inst.sector}</td>
                      <td className="py-3 pr-2 font-semibold tabular-nums text-[#171717]">
                        {formatInr(brief?.close)}
                      </td>
                      <td className="py-3 pr-2 tabular-nums">
                        {pct !== null && pct !== undefined ? (
                          <span
                            className="rounded px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: pos ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                              color: pos ? '#10B981' : '#EF4444',
                            }}
                          >
                            {pos ? '+' : ''}
                            {pct.toFixed(2)}%
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 pr-2 tabular-nums text-[#8A8A8A]">
                        {formatInr(brief?.twentyDayHigh)}
                      </td>
                      <td className="py-3 pr-2 tabular-nums text-[#8A8A8A]">
                        {formatInr(brief?.twentyDayLow)}
                      </td>
                      <td className="py-3 text-right">
                        {inWatchlist ? (
                          <button
                            type="button"
                            onClick={() => handleToggle(inst.symbol)}
                            disabled={busySymbol === inst.symbol}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" />
                            <span>Added</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggle(inst.symbol)}
                            disabled={busySymbol === inst.symbol}
                            className="inline-flex items-center gap-1 rounded-md bg-[#2583D5] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1e6fb8] disabled:opacity-50"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Add</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 border-t border-[#EEEEEE] pt-3 text-xs text-[#8A8A8A]">
          Showing {filtered.length} of {instruments.length} instruments
        </div>
      </div>
    </div>
  );
}
