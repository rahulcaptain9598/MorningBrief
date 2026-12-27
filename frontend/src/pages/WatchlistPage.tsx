import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { Check, Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  addToWatchlist,
  fetchInstruments,
  fetchWatchlist,
  removeFromWatchlist,
  uploadCsvContent,
} from '../services/api';
import { Instrument, WatchlistItem } from '../types/api';

function formatAddedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function WatchlistPage() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busySymbol, setBusySymbol] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [instData, watchData] = await Promise.all([
        fetchInstruments(),
        fetchWatchlist(),
      ]);
      setInstruments(instData);
      setWatchlist(watchData);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to load watchlist data';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const watchlistSymbols = useMemo(
    () => new Set(watchlist.map((w) => w.symbol)),
    [watchlist]
  );

  const filteredInstruments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return instruments;
    return instruments.filter(
      (i) =>
        i.symbol.toLowerCase().includes(q) ||
        i.name.toLowerCase().includes(q) ||
        i.sector.toLowerCase().includes(q)
    );
  }, [instruments, search]);

  const handleAdd = async (symbol: string) => {
    setBusySymbol(symbol);
    setError(null);
    setSuccess(null);
    try {
      const added = await addToWatchlist(symbol);
      setWatchlist((prev) =>
        prev.some((w) => w.symbol === added.symbol) ? prev : [...prev, added]
      );
      setSuccess(`${symbol} added to watchlist.`);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to add stock';
      setError(msg);
    } finally {
      setBusySymbol(null);
    }
  };

  const handleRemove = async (symbol: string) => {
    setBusySymbol(symbol);
    setError(null);
    setSuccess(null);
    try {
      await removeFromWatchlist(symbol);
      setWatchlist((prev) => prev.filter((w) => w.symbol !== symbol));
      setSuccess(`${symbol} removed from watchlist.`);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to remove stock';
      setError(msg);
    } finally {
      setBusySymbol(null);
    }
  };

  const handleCsvSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccess(null);
    try {
      const text = await file.text();
      const summary = await uploadCsvContent(file.name, text);
      await loadData();
      setSuccess(
        `Imported "${summary.fileName}" — Total: ${summary.totalRows} | Inserted: ${summary.insertedRows} | Skipped: ${summary.skippedRows} | Failed: ${summary.failedRows}`
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to import CSV';
      setError(msg);
    } finally {
      e.target.value = '';
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#EEEEEE] bg-white p-10 text-center text-xs text-[#8A8A8A]">
        Loading instruments and watchlist...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717]">My Watchlist</h1>
          <p className="text-xs text-[#8A8A8A]">
            Manage the stocks you want to track in your daily morning brief.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => searchInputRef.current?.focus()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2583D5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e6fb8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Stock</span>
          </button>
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EEEEEE] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            onChange={handleCsvSelected}
            className="hidden"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {success}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Current Watchlist Table */}
        <section className="min-w-0 rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs lg:col-span-7">
          <h2 className="mb-4 text-sm font-bold text-[#171717]">
            Current Watchlist ({watchlist.length})
          </h2>

          {watchlist.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#EEEEEE] p-8 text-center text-xs text-[#8A8A8A]">
              Your watchlist is empty. Add stocks from the right panel.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EEEEEE] text-[#8A8A8A]">
                    <th className="pb-2.5 pr-2 font-medium">#</th>
                    <th className="pb-2.5 pr-2 font-medium">Symbol</th>
                    <th className="pb-2.5 pr-2 font-medium">Company</th>
                    <th className="pb-2.5 pr-2 font-medium">Sector</th>
                    <th className="pb-2.5 pr-2 font-medium">Added On</th>
                    <th className="pb-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEEEEE]">
                  {watchlist.map((item, idx) => (
                    <tr key={item.symbol} className="hover:bg-neutral-50/70">
                      <td className="py-3 pr-2 tabular-nums text-[#8A8A8A]">{idx + 1}</td>
                      <td className="py-3 pr-2 font-semibold text-[#171717]">{item.symbol}</td>
                      <td className="py-3 pr-2 text-[#171717]">{item.name}</td>
                      <td className="py-3 pr-2 text-[#8A8A8A]">{item.sector}</td>
                      <td className="py-3 pr-2 tabular-nums text-[#8A8A8A]">
                        {formatAddedDate(item.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemove(item.symbol)}
                          disabled={busySymbol === item.symbol}
                          aria-label={`Remove ${item.symbol}`}
                          className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right: Add to Watchlist */}
        <section className="min-w-0 rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs lg:col-span-5">
          <div className="mb-4 space-y-3">
            <h2 className="text-sm font-bold text-[#171717]">Add to Watchlist</h2>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8A8A8A]" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by symbol, name, or sector..."
                className="w-full rounded-lg border border-[#EEEEEE] bg-[#F5F5F5] py-2 pl-9 pr-3 text-xs text-[#171717] placeholder:text-[#8A8A8A] focus:border-[#2583D5] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {filteredInstruments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#EEEEEE] p-8 text-center text-xs text-[#8A8A8A]">
              No matching instruments found.
            </div>
          ) : (
            <ul className="max-h-[420px] divide-y divide-[#EEEEEE] overflow-y-auto pr-1">
              {filteredInstruments.map((inst) => {
                const inWatchlist = watchlistSymbols.has(inst.symbol);
                return (
                  <li
                    key={inst.symbol}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#171717]">{inst.symbol}</p>
                      <p className="truncate text-[11px] text-[#8A8A8A]">
                        {inst.name} • {inst.sector}
                      </p>
                    </div>
                    {inWatchlist ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                        <Check className="h-3 w-3" />
                        Added
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAdd(inst.symbol)}
                        disabled={busySymbol === inst.symbol}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#2583D5] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1e6fb8] disabled:opacity-50"
                      >
                        <Plus className="h-3 w-3" />
                        Add
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
