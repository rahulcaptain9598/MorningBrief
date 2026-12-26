import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Bell,
  Calendar,
  ChevronDown,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Search,
  Settings,
  Star,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
      isActive
        ? 'bg-[#F5F5F5] font-semibold text-[#171717]'
        : 'font-medium text-[#8A8A8A] hover:bg-neutral-100 hover:text-[#171717]'
    }`;

  return (
    <div className={`h-screen overflow-hidden flex ${darkMode ? 'dark-theme' : 'bg-[#F5F5F5] text-[#171717]'}`}>
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-full flex-col justify-between overflow-y-auto border-r border-[#EEEEEE] bg-white px-3 py-5 transition-all lg:static lg:translate-x-0 ${
          collapsed ? 'lg:w-20' : 'lg:w-60'
        } w-60 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="space-y-6">
          {/* Brand + Desktop Collapse Toggle */}
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#171717] text-white font-bold text-xs">
                MB
              </div>
              {!collapsed && (
                <span className="truncate text-base font-bold tracking-tight text-[#171717]">
                  MorningBrief
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden rounded-lg p-1 text-[#8A8A8A] hover:bg-neutral-100 hover:text-[#171717] lg:inline-flex"
              aria-label="Toggle sidebar"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1 text-[#8A8A8A] hover:bg-neutral-100 lg:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1" aria-label="Sidebar">
            <NavLink to="/" end className={navClass} onClick={() => setSidebarOpen(false)} title="Dashboard">
              <span className="flex items-center gap-3">
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Dashboard</span>}
              </span>
            </NavLink>
            <NavLink to="/market" className={navClass} onClick={() => setSidebarOpen(false)} title="Market">
              <span className="flex items-center gap-3">
                <TrendingUp className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Market</span>}
              </span>
            </NavLink>
            <NavLink to="/watchlist" className={navClass} onClick={() => setSidebarOpen(false)} title="Watchlist">
              <span className="flex items-center gap-3">
                <PieChart className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Watchlist</span>}
              </span>
            </NavLink>
            <NavLink to="/insights" className={navClass} onClick={() => setSidebarOpen(false)} title="Brief Insights">
              <span className="flex items-center gap-3">
                <Lightbulb className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Brief Insights</span>}
              </span>
              {!collapsed && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D87570] text-[11px] font-semibold text-white">
                  5
                </span>
              )}
            </NavLink>
            <NavLink to="/calendar" className={navClass} onClick={() => setSidebarOpen(false)} title="Calendar">
              <span className="flex items-center gap-3">
                <Calendar className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Calendar</span>}
              </span>
            </NavLink>
            <NavLink to="/settings" className={navClass} onClick={() => setSidebarOpen(false)} title="Settings">
              <span className="flex items-center gap-3">
                <Settings className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Settings</span>}
              </span>
            </NavLink>
          </nav>
        </div>

        {/* Bottom Balance Card & Theme Toggle */}
        {!collapsed && (
          <div className="space-y-3">
          <div className="rounded-xl border border-[#EEEEEE] bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-[#8A8A8A]">
              <span className="flex items-center gap-1.5">
                Live watchlist <span className="h-1.5 w-1.5 rounded-full bg-[#D87570]" />
              </span>
              <button
                type="button"
                onClick={() => setHideBalance((v) => !v)}
                className="rounded-full bg-[#F5F5F5] p-1.5 text-[#8A8A8A] hover:text-[#171717]"
                aria-label="Toggle visibility"
              >
                {hideBalance ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="mt-1.5 text-xl font-bold tabular-nums text-[#171717]">
              {hideBalance ? '••••••••' : '₹15,901.24'}
            </p>
            <p className="mt-1 text-xs font-medium text-[#31977F]">
              ↗ 0.42% <span className="text-[#8A8A8A]">(Factual)</span>
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-lg border border-[#EEEEEE] bg-[#F5F5F5] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setDarkMode(false)}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 ${
                !darkMode ? 'bg-white text-[#171717] shadow-2xs' : 'text-[#8A8A8A]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode(true)}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 ${
                darkMode ? 'bg-white text-[#171717] shadow-2xs' : 'text-[#8A8A8A]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-y-auto">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#EEEEEE] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-[#8A8A8A] hover:bg-neutral-100 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#8A8A8A]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="w-32 rounded-lg border border-[#EEEEEE] bg-[#F5F5F5] py-1.5 pl-9 pr-3 text-sm text-[#171717] placeholder:text-[#8A8A8A] focus:border-[#2583D5] focus:bg-white focus:outline-none sm:w-64 sm:pr-10"
              />
              <span className="pointer-events-none absolute right-2 hidden rounded border border-[#EEEEEE] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#8A8A8A] sm:inline">
                ⌘F
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-2.5">
            <NavLink
              to="/watchlist"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EEEEEE] text-[#8A8A8A] hover:bg-[#F5F5F5] hover:text-[#171717]"
              aria-label="Watchlist"
            >
              <Star className="h-4 w-4" />
            </NavLink>

            <button
              type="button"
              onClick={() => {
                setShowNotif((v) => !v);
                setShowProfile(false);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EEEEEE] text-[#8A8A8A] hover:bg-[#F5F5F5] hover:text-[#171717]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowProfile((v) => !v);
                setShowNotif(false);
              }}
              className="flex items-center gap-1.5 rounded-full border border-[#EEEEEE] p-0.5 pr-2 hover:bg-[#F5F5F5]"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-slate-900">
                U
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[#8A8A8A]" />
            </button>

            {showNotif && (
              <div className="absolute right-12 top-12 w-64 rounded-xl border border-[#EEEEEE] bg-white p-3 text-xs shadow-lg">
                <p className="font-semibold text-[#171717]">Notifications</p>
                <p className="mt-1 text-[#8A8A8A]">
                  Daily brief calculations are up to date.
                </p>
              </div>
            )}

            {showProfile && (
              <div className="absolute right-0 top-12 w-48 rounded-xl border border-[#EEEEEE] bg-white p-2 text-xs shadow-lg">
                <p className="px-2 py-1.5 font-semibold text-[#171717]">Single User</p>
                <NavLink
                  to="/watchlist"
                  onClick={() => setShowProfile(false)}
                  className="block rounded-lg px-2 py-1.5 text-[#8A8A8A] hover:bg-[#F5F5F5] hover:text-[#171717]"
                >
                  Manage Watchlist
                </NavLink>
              </div>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet context={{ searchQuery }} />
        </main>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EEEEEE] bg-white px-6 py-3 text-xs text-[#8A8A8A]">
          <div className="flex flex-wrap items-center gap-3">
            <span>Privacy Policy</span>
            <span>•</span>
            <span>Terms of Use</span>
            <span>•</span>
            <span>FAQ</span>
            <span>•</span>
            <span>Support</span>
            <span>•</span>
            <span>Contact Us</span>
          </div>
          <span>Version 1.3.4</span>
        </footer>
      </div>
    </div>
  );
}
