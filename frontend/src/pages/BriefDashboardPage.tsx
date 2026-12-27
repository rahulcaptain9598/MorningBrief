import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import axios from 'axios';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar as CalendarIcon, ChevronsRight, Maximize2, X } from 'lucide-react';
import { FlagBadge } from '../components/FlagBadge';
import { fetchDailyBrief } from '../services/api';
import { BriefStockItem } from '../types/api';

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

const TIME_FILTERS = ['1H', '3H', '6H', '12H', '1D', '1W', '1M', '3M', '6M', '1Y'] as const;

const CALENDAR_EVENTS = [
  { day: '17', month: 'Dec', title: 'Market Close Brief', type: 'Briefing', time: '17 Dec 2026 • 15:30', category: 'Meetings' },
  { day: '18', month: 'Dec', title: 'Watchlist Review', type: 'Call', time: '18 Dec 2026 • 11:30', category: 'Calls' },
  { day: '21', month: 'Dec', title: '20-Day High/Low Check', type: 'Briefing', time: '21 Dec 2026 • 18:00', category: 'Meetings' },
  { day: '23', month: 'Dec', title: 'CSV Data Import Sync', type: 'Call', time: '23 Dec 2026 • 10:15', category: 'Calls' },
];

export function BriefDashboardPage() {
  const { searchQuery } = useOutletContext<{ searchQuery: string }>() || { searchQuery: '' };
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [briefDate, setBriefDate] = useState<string>('');
  const [stocks, setStocks] = useState<BriefStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [marketTab, setMarketTab] = useState<'Trending' | 'Gainers' | 'Losers'>('Trending');
  const [insightsView, setInsightsView] = useState<'cards' | 'table'>('cards');
  const [timeFilter, setTimeFilter] = useState<string>('1W');
  const [calendarTab, setCalendarTab] = useState<'All' | 'Meetings' | 'Calls'>('All');
  const [detailStock, setDetailStock] = useState<BriefStockItem | null>(null);
  const [expandedChart, setExpandedChart] = useState(false);

  const loadBrief = async (dateToFetch?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDailyBrief(dateToFetch || undefined);
      setBriefDate(res.date);
      if (!dateToFetch) {
        setSelectedDate(res.date);
      }
      setStocks(res.stocks);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to load daily brief';
      setError(msg);
      setStocks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrief();
  }, []);

  const filteredStocks = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q) return stocks;
    return stocks.filter(
      (s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    );
  }, [stocks, searchQuery]);

  const marketStocks = useMemo(() => {
    if (marketTab === 'Gainers') {
      return [...filteredStocks].sort(
        (a, b) => (b.dayChangePct ?? -999) - (a.dayChangePct ?? -999)
      );
    }
    if (marketTab === 'Losers') {
      return [...filteredStocks].sort(
        (a, b) => (a.dayChangePct ?? 999) - (b.dayChangePct ?? 999)
      );
    }
    return filteredStocks;
  }, [filteredStocks, marketTab]);

  const performanceData = useMemo(() => {
    const base =
      stocks.reduce((sum, s) => sum + (s.close ?? 0), 0) || 15000;
    const labelsByFilter: Record<string, string[]> = {
      '1H': ['14:30', '14:40', '14:50', '15:00', '15:10', '15:20', '15:30'],
      '3H': ['12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30'],
      '6H': ['09:30', '10:30', '11:30', '12:30', '13:30', '14:30', '15:30'],
      '12H': ['04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '15:30'],
      '1D': ['09:15', '10:15', '11:15', '12:15', '13:15', '14:15', '15:30'],
      '1W': ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'],
      '1M': ['W1', 'W2', 'W3', 'W4'],
      '3M': ['Oct', 'Nov', 'Dec'],
      '6M': ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      '1Y': ['Q1', 'Q2', 'Q3', 'Q4'],
    };
    const labels = labelsByFilter[timeFilter] || labelsByFilter['1W'];
    const seed = timeFilter.charCodeAt(0) + timeFilter.length * 7;
    return labels.map((label, idx) => {
      const wave = Math.sin((idx + seed) * 1.1) * 0.035;
      const trend = (idx / Math.max(1, labels.length - 1)) * 0.04;
      return {
        day: label,
        value: Math.round(base * (0.95 + trend + wave)),
      };
    });
  }, [stocks, timeFilter]);

  const filteredEvents = useMemo(() => {
    if (calendarTab === 'All') return CALENDAR_EVENTS;
    return CALENDAR_EVENTS.filter((e) => e.category === calendarTab);
  }, [calendarTab]);

  const alertCounts = useMemo(() => {
    let critical = 0;
    let caution = 0;
    let info = 0;
    for (const s of stocks) {
      for (const f of s.flags) {
        if (f.level === 'Critical') critical++;
        else if (f.level === 'Caution') caution++;
        else if (f.level === 'Info') info++;
      }
    }
    return { total: stocks.length, critical, caution, info };
  }, [stocks]);

  return (
    <div className="space-y-5">
      {/* Page Title & Date Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717]">
            Good Morning, Rahul 👋
          </h1>
          <p className="text-xs text-[#8A8A8A]">
            Your daily market snapshot and key stock movements
            {briefDate ? ` • Data as of ${briefDate}` : ''}
          </p>
        </div>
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
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Link
          to="/watchlist"
          className="kpi-green flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs transition-transform hover:-translate-y-0.5"
        >
          <div>
            <p className="text-xs font-medium text-emerald-700">Watchlist Stocks</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#171717]">
              {alertCounts.total}
            </p>
          </div>
          <ChevronsRight className="h-5 w-5 text-emerald-500/60" />
        </Link>
        <Link
          to="/insights?filter=Critical"
          className="kpi-red flex items-center justify-between rounded-xl border border-rose-300 bg-rose-50 p-4 shadow-xs transition-transform hover:-translate-y-0.5"
        >
          <div>
            <p className="text-xs font-medium text-rose-700">Critical Alerts</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-600">
              {alertCounts.critical}
            </p>
          </div>
          <ChevronsRight className="h-5 w-5 text-rose-500/60" />
        </Link>
        <Link
          to="/insights?filter=Caution"
          className="kpi-amber flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-xs transition-transform hover:-translate-y-0.5"
        >
          <div>
            <p className="text-xs font-medium text-amber-700">Caution Alerts</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-600">
              {alertCounts.caution}
            </p>
          </div>
          <ChevronsRight className="h-5 w-5 text-amber-500/60" />
        </Link>
        <Link
          to="/insights?filter=Info"
          className="kpi-blue flex items-center justify-between rounded-xl border border-sky-300 bg-sky-50 p-4 shadow-xs transition-transform hover:-translate-y-0.5"
        >
          <div>
            <p className="text-xs font-medium text-sky-700">Info Alerts</p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-sky-600">
              {alertCounts.info}
            </p>
          </div>
          <ChevronsRight className="h-5 w-5 text-sky-500/60" />
        </Link>
      </div>

      {/* Top Movers & Watchlist Overview */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          className={`rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs ${
            expandedChart ? 'lg:col-span-12' : 'lg:col-span-7'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Watchlist Overview</h2>
            <Link
              to="/watchlist"
              className="text-xs font-medium text-[#2583D5] hover:underline"
            >
              Edit watchlist
            </Link>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-1 flex-wrap items-center justify-between gap-1 rounded-lg bg-[#F5F5F5] p-1">
              {TIME_FILTERS.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeFilter(tf)}
                  className={`flex-1 rounded-md px-2.5 py-1 text-center text-[11px] font-medium ${
                    timeFilter === tf
                      ? 'bg-white font-semibold text-[#171717] shadow-2xs'
                      : 'text-[#8A8A8A] hover:text-[#171717]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setExpandedChart((v) => !v)}
              className="rounded-lg border border-[#EEEEEE] p-1.5 text-[#8A8A8A] hover:bg-[#F5F5F5] hover:text-[#171717]"
              aria-label="Expand chart"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceData}>
                <defs>
                  <linearGradient id="perfFillTop" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#EEEEEE" strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#8A8A8A' }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={['auto', 'auto']}
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#8A8A8A' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #EEEEEE',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [formatInr(Number(v)), 'Watchlist']}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, strokeWidth: 2, fill: '#FFFFFF' }}
                  activeDot={{ r: 6, strokeWidth: 2 }}
                  fill="url(#perfFillTop)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Top Movers (Watchlist)</h2>
            <Link
              to="/insights"
              className="text-xs font-medium text-[#2583D5] hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="mb-3 grid grid-cols-3 rounded-lg bg-[#F5F5F5] p-1 text-xs font-medium">
            {(['Trending', 'Gainers', 'Losers'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMarketTab(tab)}
                className={`rounded-md py-1.5 transition-colors ${
                  marketTab === tab
                    ? 'bg-white font-semibold text-[#171717] shadow-2xs'
                    : 'text-[#8A8A8A] hover:text-[#171717]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#EEEEEE]">
            {marketStocks.slice(0, 4).map((stock) => {
              const pos = (stock.dayChangePct ?? 0) >= 0;
              const color = pos ? '#31977F' : '#D87570';
              return (
                <div
                  key={stock.symbol}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#171717]">{stock.symbol}</p>
                    <p className="truncate max-w-[110px] text-[11px] text-[#8A8A8A]">
                      {stock.name}
                    </p>
                  </div>
                  <div className="h-7 w-14 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={build20DaySeries(stock, briefDate).slice(-5)}>
                        <Line
                          type="monotone"
                          dataKey="v"
                          stroke={color}
                          strokeWidth={1.5}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-semibold text-[#171717]">{formatInr(stock.close)}</p>
                    {stock.dayChangePct !== null && (
                      <p className="text-[11px] font-medium" style={{ color }}>
                        {pos ? '+' : ''}
                        {stock.dayChangePct.toFixed(2)}%
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Row 1: Daily Brief Insights (7 cols) + Market (5 cols) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Card: Daily Brief Insights */}
        <section className="min-w-0 rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#171717]">Daily Brief Insights</h2>
            <div className="flex items-center gap-3">
              <div className="inline-flex rounded-lg bg-[#F5F5F5] p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setInsightsView('cards')}
                  className={`rounded-md px-2.5 py-1 ${
                    insightsView === 'cards'
                      ? 'bg-white font-semibold text-[#171717] shadow-2xs'
                      : 'text-[#8A8A8A]'
                  }`}
                >
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setInsightsView('table')}
                  className={`rounded-md px-2.5 py-1 ${
                    insightsView === 'table'
                      ? 'bg-white font-semibold text-[#171717] shadow-2xs'
                      : 'text-[#8A8A8A]'
                  }`}
                >
                  Table
                </button>
              </div>
              <Link
                to="/watchlist"
                className="text-xs font-medium text-[#2583D5] hover:underline"
              >
                Manage watchlist
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#8A8A8A]">
              Loading daily brief...
            </div>
          ) : filteredStocks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#EEEEEE] py-10 text-center text-xs text-[#8A8A8A]">
              No stocks in watchlist.{' '}
              <Link to="/watchlist" className="font-semibold text-[#2583D5] hover:underline">
                Add stocks
              </Link>
            </div>
          ) : insightsView === 'cards' ? (
            <div className="grid max-h-[540px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredStocks.map((stock) => {
                const pos = (stock.dayChangePct ?? 0) >= 0;
                const color = pos ? '#31977F' : '#D87570';
                return (
                  <article
                    key={stock.symbol}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#EEEEEE] p-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#171717]">{stock.symbol}</p>
                          <p className="text-[11px] text-[#8A8A8A]">
                            {stock.name} • {stock.sector}
                          </p>
                        </div>
                        {stock.hasEnoughHistory && stock.dayChangePct !== null && (
                          <span
                            className="rounded-md bg-[#F5F5F5] px-2 py-0.5 text-xs font-semibold tabular-nums"
                            style={{ color }}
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
                        <div className="grid grid-cols-12 items-center gap-2">
                          <div className="col-span-7 grid grid-cols-2 gap-2 rounded-lg bg-[#F5F5F5] p-2.5 text-[11px] tabular-nums">
                            <div>
                              <p className="text-[#8A8A8A]">Close</p>
                              <p className="font-semibold text-[#171717]">{formatInr(stock.close)}</p>
                            </div>
                            <div>
                              <p className="text-[#8A8A8A]">Vol Ratio</p>
                              <p className="font-semibold text-[#171717]">
                                {stock.volumeRatio !== null ? `${stock.volumeRatio.toFixed(2)}x` : '—'}
                              </p>
                            </div>
                            <div>
                              <p className="text-[#8A8A8A]">20D High</p>
                              <p className="font-semibold text-[#171717]">
                                {formatInr(stock.twentyDayHigh)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[#8A8A8A]">20D Low</p>
                              <p className="font-semibold text-[#171717]">
                                {formatInr(stock.twentyDayLow)}
                              </p>
                            </div>
                          </div>
                          <div className="col-span-5 h-20">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={build20DaySeries(stock, briefDate).slice(-12)}>
                                <defs>
                                  <linearGradient id={`dash-grad-${stock.symbol}`} x1="0" y1="0" x2="0" y2="1">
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
                                  fill={`url(#dash-grad-${stock.symbol})`}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}

                      {stock.flags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {stock.flags.map((f) => (
                            <FlagBadge key={f.name} flag={f} />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-end justify-between gap-2 border-t border-[#EEEEEE] pt-2.5">
                      <p className="text-[11px] leading-relaxed text-[#8A8A8A]">{stock.sentence}</p>
                      <button
                        type="button"
                        onClick={() => setDetailStock(stock)}
                        className="shrink-0 text-xs font-medium text-[#2583D5] hover:underline"
                      >
                        Details
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EEEEEE] text-[#8A8A8A]">
                    <th className="pb-2.5 font-medium">Stock</th>
                    <th className="pb-2.5 font-medium">Chart</th>
                    <th className="pb-2.5 font-medium">Price</th>
                    <th className="pb-2.5 font-medium">Vol Ratio</th>
                    <th className="pb-2.5 font-medium">Flags</th>
                    <th className="pb-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEEEEE]">
                  {filteredStocks.map((stock) => {
                    const pos = (stock.dayChangePct ?? 0) >= 0;
                    const color = pos ? '#31977F' : '#D87570';
                    return (
                      <tr key={stock.symbol} className="hover:bg-neutral-50/70">
                        <td className="py-3 pr-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[10px] font-bold text-[#171717]">
                              {stock.symbol.slice(0, 3)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#171717]">{stock.symbol}</p>
                              <p className="truncate max-w-[110px] text-[11px] text-[#8A8A8A]">
                                {stock.name}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-2">
                          <div className="h-7 w-16">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={build20DaySeries(stock, briefDate).slice(-5)}>
                                <Line
                                  type="monotone"
                                  dataKey="v"
                                  stroke={color}
                                  strokeWidth={1.5}
                                  dot={false}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </td>
                        <td className="py-3 pr-2 tabular-nums">
                          <p className="font-semibold text-[#171717]">{formatInr(stock.close)}</p>
                          {stock.dayChangePct !== null && (
                            <p
                              className="text-[11px] font-medium"
                              style={{ color }}
                            >
                              {pos ? '↗' : '↘'} {pos ? '+' : ''}
                              {stock.dayChangePct.toFixed(2)}%
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-2 tabular-nums text-[#8A8A8A]">
                          {stock.volumeRatio !== null ? `${stock.volumeRatio.toFixed(2)}x` : '—'}
                        </td>
                        <td className="py-3 pr-2">
                          {!stock.hasEnoughHistory ? (
                            <span className="rounded bg-[#F5F5F5] px-2 py-0.5 text-[10px] text-[#8A8A8A]">
                              Not enough history
                            </span>
                          ) : stock.flags.length > 0 ? (
                            <div className="flex flex-col items-start gap-1">
                              {stock.flags.slice(0, 2).map((f) => (
                                <FlagBadge key={f.name} flag={f} />
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#8A8A8A]">No flags</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setDetailStock(stock)}
                            className="font-medium text-[#2583D5] hover:underline"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Card: Market */}
        <section className="rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Market</h2>
            <Link
              to="/watchlist"
              className="text-xs font-medium text-[#2583D5] hover:underline"
            >
              View market
            </Link>
          </div>

          <div className="mb-4 grid grid-cols-3 rounded-lg bg-[#F5F5F5] p-1 text-xs font-medium">
            {(['Trending', 'Gainers', 'Losers'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMarketTab(tab)}
                className={`rounded-md py-1.5 transition-colors ${
                  marketTab === tab
                    ? 'bg-white font-semibold text-[#171717] shadow-2xs'
                    : 'text-[#8A8A8A] hover:text-[#171717]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#EEEEEE]">
            {marketStocks.slice(0, 6).map((stock) => {
              const pos = (stock.dayChangePct ?? 0) >= 0;
              const color = pos ? '#31977F' : '#D87570';
              return (
                <div
                  key={stock.symbol}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[10px] font-bold text-[#171717]">
                      {stock.symbol.slice(0, 3)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#171717]">{stock.symbol}</p>
                      <p className="truncate max-w-[100px] text-[11px] text-[#8A8A8A]">
                        {stock.name}
                      </p>
                    </div>
                  </div>

                  <div className="h-7 w-14 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={build20DaySeries(stock, briefDate).slice(-5)}>
                        <Line
                          type="monotone"
                          dataKey="v"
                          stroke={color}
                          strokeWidth={1.5}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="font-semibold text-[#171717]">{formatInr(stock.close)}</p>
                    {stock.dayChangePct !== null && (
                      <p className="text-[11px] font-medium" style={{ color }}>
                        {pos ? '↗' : '↘'} {pos ? '+' : ''}
                        {stock.dayChangePct.toFixed(2)}%
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 2: Portfolio Performance (7 cols) + Calendar (5 cols) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section
          className={`rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs ${
            expandedChart ? 'lg:col-span-12' : 'lg:col-span-7'
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Watchlist Performance</h2>
            <Link
              to="/watchlist"
              className="text-xs font-medium text-[#2583D5] hover:underline"
            >
              Edit watchlist
            </Link>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-1 flex-wrap items-center justify-between gap-1 rounded-lg bg-[#F5F5F5] p-1">
              {TIME_FILTERS.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeFilter(tf)}
                  className={`flex-1 rounded-md px-2.5 py-1 text-center text-[11px] font-medium ${
                    timeFilter === tf
                      ? 'bg-white font-semibold text-[#171717] shadow-2xs'
                      : 'text-[#8A8A8A] hover:text-[#171717]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setExpandedChart((v) => !v)}
              className="rounded-lg border border-[#EEEEEE] p-1.5 text-[#8A8A8A] hover:bg-[#F5F5F5] hover:text-[#171717]"
              aria-label="Expand chart"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceData}>
                <defs>
                  <linearGradient id="perfFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#31977F" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#31977F" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#EEEEEE" strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#8A8A8A' }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={['auto', 'auto']}
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#8A8A8A' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#31977F"
                  strokeWidth={2}
                  fill="url(#perfFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Calendar Card */}
        <section
          id="calendar"
          className="rounded-xl border border-[#EEEEEE] bg-white p-5 shadow-2xs lg:col-span-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Calendar</h2>
            <span className="text-xs font-medium text-[#2583D5]">Schedule</span>
          </div>

          <div className="mb-4 grid grid-cols-3 rounded-lg bg-[#F5F5F5] p-1 text-xs font-medium">
            {(['All', 'Meetings', 'Calls'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setCalendarTab(tab)}
                className={`rounded-md py-1.5 ${
                  calendarTab === tab
                    ? 'bg-white font-semibold text-[#171717] shadow-2xs'
                    : 'text-[#8A8A8A] hover:text-[#171717]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredEvents.map((ev) => (
              <div
                key={ev.title}
                className="flex items-center gap-3 rounded-lg border border-[#EEEEEE] p-2.5"
              >
                <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-[#F5F5F5] text-center">
                  <span className="text-xs font-bold leading-none text-[#171717]">{ev.day}</span>
                  <span className="text-[10px] text-[#8A8A8A]">{ev.month}</span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#171717]">{ev.title}</p>
                  <p className="text-[11px] text-[#8A8A8A]">
                    {ev.type} • {ev.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Details Modal */}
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
                          color: detailStock.dayChangePct >= 0 ? '#31977F' : '#D87570',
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
                          <linearGradient id="detailFill" x1="0" y1="0" x2="0" y2="1">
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
                          fill="url(#detailFill)"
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
