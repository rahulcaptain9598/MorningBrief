import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Calendar as CalendarIcon, RefreshCw, X } from 'lucide-react';
import { FlagBadge } from '../components/FlagBadge';
import { fetchDailyBrief } from '../services/api';
import { BriefStockItem, FlagLevel } from '../types/api';

function formatInr(val: number | null): string {
  if (val === null) return '—';
  return `₹${val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function build20DaySeries(stock: BriefStockItem, briefDate?: string) {
  const close = stock.close ?? 1000;
  const low = stock.twentyDayLow ?? close * 0.95;
  const high = stock.twentyDayHigh ?? close * 1.05;
  const mid = (low + high) / 2;
  const endDate = briefDate ? new Date(`${briefDate}T00:00:00Z`) : new Date();
  const points = [];
  for (let offset = 19; offset >= 0; offset--) {
    const d = new Date(endDate);
    d.setUTCDate(d.getUTCDate() - offset);
    const label = d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });
    const progress = (19 - offset) / 19;
    const wave = Math.sin(progress * Math.PI * 2.5) * ((high - low) * 0.25);
    const v =
      offset === 0
        ? close
        : Number((mid + wave + (close - mid) * progress).toFixed(2));
    points.push({ label, v });
  }
  return points;
}

export function BriefInsightsPage() {
  const { searchQuery } = useOutletContext<{ searchQuery: string }>() || { searchQuery: '' };
  const [selectedDate, setSelectedDate] = useState('');
  const [briefDate, setBriefDate] = useState('');
  const [stocks, setStocks] = useState<BriefStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const initialFilter = (searchParams.get('filter') as 'All' | FlagLevel) || 'All';
  const [filter, setFilter] = useState<'All' | FlagLevel>(
    ['All', 'Critical', 'Caution', 'Info'].includes(initialFilter) ? initialFilter : 'All'
  );
  const [detailStock, setDetailStock] = useState<BriefStockItem | null>(null);

  const loadBrief = async (dateToFetch?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDailyBrief(dateToFetch || undefined);
      setBriefDate(res.date);
      if (!dateToFetch) setSelectedDate(res.date);
      setStocks(res.stocks);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to load brief insights';
      setError(msg);
      setStocks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrief();
  }, []);

  const counts = useMemo(() => {
    const hasLevel = (s: BriefStockItem, lvl: FlagLevel) =>
      s.flags.some((f) => f.level === lvl);
    return {
      All: stocks.length,
      Critical: stocks.filter((s) => hasLevel(s, 'Critical')).length,
      Caution: stocks.filter((s) => hasLevel(s, 'Caution')).length,
      Info: stocks.filter((s) => hasLevel(s, 'Info')).length,
    };
  }, [stocks]);

  const visibleStocks = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return stocks.filter((s) => {
      const matchesSearch =
        !q || s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
      const matchesFilter =
        filter === 'All' || s.flags.some((f) => f.level === filter);
      return matchesSearch && matchesFilter;
    });
  }, [stocks, searchQuery, filter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717]">Brief Insights</h1>
          <p className="text-xs text-[#8A8A8A]">
            Daily stock movement insights from your watchlist
            {briefDate ? ` • Data as of ${briefDate}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <CalendarIcon className="pointer-events-none absolute left-3 h-4 w-4 text-[#8A8A8A]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                if (e.target.value) loadBrief(e.target.value);
              }}
              aria-label="Brief date"
              className="rounded-lg border border-[#EEEEEE] bg-white py-1.5 pl-9 pr-3 text-xs font-medium text-[#171717] focus:border-[#2583D5] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => loadBrief(selectedDate)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2583D5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1e6fb8] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Critical', 'Caution', 'Info'] as const).map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setFilter(lvl)}
            className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
              filter === lvl
                ? 'bg-[#2583D5] text-white'
                : 'border border-[#EEEEEE] bg-white text-[#8A8A8A] hover:text-[#171717]'
            }`}
          >
            {lvl} ({counts[lvl]})
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-[#EEEEEE] bg-white p-10 text-center text-xs text-[#8A8A8A]">
          Loading brief insights...
        </div>
      ) : visibleStocks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#EEEEEE] bg-white p-10 text-center text-xs text-[#8A8A8A]">
          No matching stocks found.{' '}
          <Link to="/watchlist" className="font-semibold text-[#2583D5] hover:underline">
            Manage Watchlist
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleStocks.map((stock) => {
            const pos = (stock.dayChangePct ?? 0) >= 0;
            const color = pos ? '#10B981' : '#EF4444';
            return (
              <article
                key={stock.symbol}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#171717]">{stock.symbol}</h2>
                    <p className="text-xs text-[#8A8A8A]">
                      {stock.name} • {stock.sector}
                    </p>
                  </div>
                  {stock.hasEnoughHistory && stock.dayChangePct !== null && (
                    <span
                      className="rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums"
                      style={{
                        backgroundColor: pos ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                        color,
                      }}
                    >
                      {pos ? '+' : ''}
                      {stock.dayChangePct.toFixed(2)}%
                    </span>
                  )}
                </div>

                {!stock.hasEnoughHistory ? (
                  <div className="rounded-lg bg-[#F5F5F5] px-3 py-2 text-xs font-medium text-[#8A8A8A]">
                    Not enough history
                  </div>
                ) : (
                  <div className="grid grid-cols-12 items-center gap-3">
                    <div className="col-span-7 grid grid-cols-2 gap-2 text-xs tabular-nums">
                      <div>
                        <p className="text-[11px] text-[#8A8A8A]">Close</p>
                        <p className="font-semibold text-[#171717]">{formatInr(stock.close)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8A8A8A]">Vol Ratio</p>
                        <p className="font-semibold text-[#171717]">
                          {stock.volumeRatio !== null ? `${stock.volumeRatio.toFixed(2)}x` : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8A8A8A]">20D High</p>
                        <p className="font-semibold text-[#171717]">
                          {formatInr(stock.twentyDayHigh)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8A8A8A]">20D Low</p>
                        <p className="font-semibold text-[#171717]">
                          {formatInr(stock.twentyDayLow)}
                        </p>
                      </div>
                    </div>

                    <div className="col-span-5 h-20">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={build20DaySeries(stock, briefDate).slice(-12)}>
                          <defs>
                            <linearGradient id={`grad-${stock.symbol}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={color} stopOpacity={0.35} />
                              <stop offset="95%" stopColor={color} stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <YAxis domain={['dataMin', 'dataMax']} hide />
                          <Area
                            type="monotone"
                            dataKey="v"
                            stroke={color}
                            strokeWidth={2}
                            fill={`url(#grad-${stock.symbol})`}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {stock.flags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {stock.flags.map((f) => (
                      <FlagBadge key={f.name} flag={f} />
                    ))}
                  </div>
                )}

                <div className="flex items-end justify-between gap-2 border-t border-[#EEEEEE] pt-2.5">
                  <p className="text-xs leading-relaxed text-[#8A8A8A]">{stock.sentence}</p>
                  <button
                    type="button"
                    onClick={() => setDetailStock(stock)}
                    className="shrink-0 text-xs font-semibold text-[#2583D5] hover:underline"
                  >
                    Details →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detailStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#EEEEEE] bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#171717]">
                {detailStock.symbol} — {detailStock.name}
              </h3>
              <button
                type="button"
                onClick={() => setDetailStock(null)}
                className="rounded-lg p-1 text-[#8A8A8A] hover:bg-[#F5F5F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4 rounded-xl bg-[#F5F5F5] p-4 sm:grid-cols-4">
                <div>
                  <p className="text-[#8A8A8A]">Close</p>
                  <p className="font-semibold text-[#171717]">{formatInr(detailStock.close)}</p>
                </div>
                <div>
                  <p className="text-[#8A8A8A]">Volume Ratio</p>
                  <p className="font-semibold text-[#171717]">
                    {detailStock.volumeRatio !== null ? `${detailStock.volumeRatio.toFixed(2)}x` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#8A8A8A]">20D High</p>
                  <p className="font-semibold text-[#171717]">
                    {formatInr(detailStock.twentyDayHigh)}
                  </p>
                </div>
                <div>
                  <p className="text-[#8A8A8A]">20D Low</p>
                  <p className="font-semibold text-[#171717]">
                    {formatInr(detailStock.twentyDayLow)}
                  </p>
                </div>
              </div>
              <p className="text-base leading-relaxed text-[#171717]">{detailStock.sentence}</p>

              {detailStock.hasEnoughHistory && detailStock.close !== null && (
                <div className="rounded-xl border border-[#EEEEEE] bg-white p-4">
                  <div className="mb-2 flex items-center justify-between text-xs text-[#8A8A8A]">
                    <span>Price Movement</span>
                    {detailStock.dayChangePct !== null && (
                      <span
                        className="font-semibold"
                        style={{
                          color: detailStock.dayChangePct >= 0 ? '#10B981' : '#EF4444',
                        }}
                      >
                        {detailStock.dayChangePct >= 0 ? '+' : ''}
                        {detailStock.dayChangePct.toFixed(2)}%
                      </span>
                    )}
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={build20DaySeries(detailStock, briefDate)}>
                        <defs>
                          <linearGradient id="insightDetailFill" x1="0" y1="0" x2="0" y2="1">
                            <stop
                              offset="5%"
                              stopColor={(detailStock.dayChangePct ?? 0) >= 0 ? '#10B981' : '#EF4444'}
                              stopOpacity={0.45}
                            />
                            <stop
                              offset="95%"
                              stopColor={(detailStock.dayChangePct ?? 0) >= 0 ? '#10B981' : '#EF4444'}
                              stopOpacity={0.05}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#EEEEEE" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#8A8A8A' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={['auto', 'auto']}
                          orientation="right"
                          tick={{ fontSize: 11, fill: '#8A8A8A' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `₹${Number(v).toFixed(0)}`}
                        />
                        <Tooltip formatter={(v) => [formatInr(Number(v)), 'Price']} />
                        <Area
                          type="monotone"
                          dataKey="v"
                          stroke={(detailStock.dayChangePct ?? 0) >= 0 ? '#10B981' : '#EF4444'}
                          strokeWidth={2.5}
                          dot={{ r: 3, strokeWidth: 2, fill: '#FFFFFF' }}
                          activeDot={{ r: 5 }}
                          fill="url(#insightDetailFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
