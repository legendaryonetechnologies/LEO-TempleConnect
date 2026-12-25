import React, { useMemo, useState, useRef, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpenCheck,
  CalendarCheck2,
  HandCoins,
  Users,
  Sparkles,
  PackageCheck,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Building2,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';
import { BRAND, ROLES, ROLE_MAP } from '../lib/constants';
import { cn, formatDisplayDateTime } from '../lib/utils';
import { useTempleStore } from '../store/useTempleStore';
import { BrandLogo } from './BrandLogo';
import { ToastContainer } from './ui';
import { ModuleKey } from '../types';

interface NavGroup {
  label: string;
  items: {
    key: ModuleKey;
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Temple Operations',
    items: [
      { key: 'services', label: 'Temple & Services', path: '/services', icon: BookOpenCheck },
      { key: 'bookings', label: 'Bookings & Visitors', path: '/bookings', icon: CalendarCheck2 },
      { key: 'schedules', label: 'Priest & Volunteers', path: '/schedules', icon: Users },
      { key: 'festivals', label: 'Festival Planning', path: '/festivals', icon: Sparkles },
    ],
  },
  {
    label: 'Accounts & Inventory',
    items: [
      { key: 'donations', label: 'Donations & Receipts', path: '/donations', icon: HandCoins },
      { key: 'supplies', label: 'Supplies & Accounts', path: '/supplies', icon: PackageCheck },
      { key: 'reports', label: 'Report Center', path: '/reports', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [
      { key: 'settings', label: 'Settings & Roles', path: '/settings', icon: Settings },
    ],
  },
];

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/services': 'Temple & Service Directory',
  '/bookings': 'Bookings & Visitors',
  '/donations': 'Donations & Receipts',
  '/schedules': 'Priest & Volunteer Schedule',
  '/festivals': 'Festival Planning',
  '/supplies': 'Supplies & Accounts',
  '/reports': 'Report Center',
  '/settings': 'Settings & Roles',
};

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    activeRole,
    setActiveRole,
    activeBranchFilter,
    setActiveBranchFilter,
    branches,
    settings,
    toggleTheme,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    services,
    bookings,
    donations,
    festivals,
    supplies,
    schedules,
  } = useTempleStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentRole = ROLE_MAP[activeRole];

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) setRoleOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits: { id: string; title: string; subtitle: string; module: string; path: string }[] = [];

    for (const s of services) {
      if (s.archived) continue;
      if (s.name.toLowerCase().includes(q) || s.refId.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)) {
        hits.push({ id: s.id, title: s.name, subtitle: `${s.refId} · ${s.timing}`, module: 'Service', path: `/services?q=${encodeURIComponent(s.refId)}` });
      }
    }
    for (const b of bookings) {
      if (b.archived) continue;
      if (b.devoteeAlias.toLowerCase().includes(q) || b.refId.toLowerCase().includes(q) || b.serviceNameSnapshot.toLowerCase().includes(q)) {
        hits.push({ id: b.id, title: b.devoteeAlias, subtitle: `${b.refId} · ${b.serviceNameSnapshot}`, module: 'Booking', path: `/bookings?q=${encodeURIComponent(b.refId)}` });
      }
    }
    for (const d of donations) {
      if (d.archived) continue;
      if (d.donorAlias.toLowerCase().includes(q) || d.receiptNumber.toLowerCase().includes(q) || d.purpose.toLowerCase().includes(q)) {
        hits.push({ id: d.id, title: `${d.donorAlias} (${d.receiptNumber})`, subtitle: `${d.purpose} · ${d.status}`, module: 'Receipt', path: `/donations?q=${encodeURIComponent(d.receiptNumber)}` });
      }
    }
    for (const f of festivals) {
      if (f.archived) continue;
      if (f.name.toLowerCase().includes(q) || f.refId.toLowerCase().includes(q)) {
        hits.push({ id: f.id, title: f.name, subtitle: `${f.refId} · ${f.status}`, module: 'Festival', path: `/festivals?q=${encodeURIComponent(f.refId)}` });
      }
    }
    for (const sc of schedules) {
      if (sc.archived) continue;
      if (sc.personAlias.toLowerCase().includes(q) || sc.assignment.toLowerCase().includes(q) || sc.refId.toLowerCase().includes(q)) {
        hits.push({ id: sc.id, title: sc.personAlias, subtitle: `${sc.refId} · ${sc.assignment}`, module: 'Schedule', path: `/schedules?q=${encodeURIComponent(sc.refId)}` });
      }
    }
    for (const sp of supplies) {
      if (sp.archived) continue;
      if (sp.item.toLowerCase().includes(q) || sp.refId.toLowerCase().includes(q) || sp.supplier.toLowerCase().includes(q)) {
        hits.push({ id: sp.id, title: sp.item, subtitle: `${sp.refId} · ${sp.supplier}`, module: 'Supply', path: `/supplies?q=${encodeURIComponent(sp.refId)}` });
      }
    }

    return hits.slice(0, 10);
  }, [searchQuery, services, bookings, donations, festivals, schedules, supplies]);

  const currentPageLabel = ROUTE_LABELS[location.pathname] ?? 'Overview';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#4A121E] text-[#F7ECE6] dark:bg-[#1E0C10]">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-3.5">
        <div className={cn('flex items-center gap-2.5 overflow-hidden', collapsed && 'justify-center w-full')}>
          <BrandLogo size="md" />
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate font-serif text-sm font-bold tracking-tight text-[#FFF8ED]">
                {BRAND.product}
              </div>
              <div className="truncate text-[10px] tracking-wide text-[#FCD9A5]/85">
                Temple Operations
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-[#F7ECE6]/80 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-wider text-[#FCD9A5]/60 uppercase">
                {group.label}
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.key}>
                    <NavLink
                      to={item.path}
                      end={item.path === '/'}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                          isActive
                            ? 'bg-[#C2410C] text-white shadow-xs'
                            : 'text-[#F3DFD7]/85 hover:bg-white/10 hover:text-white',
                          collapsed && 'justify-center px-0'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        {!collapsed ? (
          <div className="rounded-lg bg-white/5 px-3 py-2 text-[10px] text-[#F3DFD7]/75">
            <div className="font-semibold text-[#FCD9A5]">{BRAND.poweredBy}</div>
            <div className="mt-0.5 opacity-80">{BRAND.tagline}</div>
          </div>
        ) : (
          <div className="text-center text-[9px] font-semibold text-[#FCD9A5]">LEO</div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="mt-2 hidden w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 py-1.5 text-[11px] font-medium text-[#F3DFD7]/80 transition hover:bg-white/10 hover:text-white lg:flex"
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <><ChevronLeft className="h-3.5 w-3.5" /> Collapse</>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF6EF] text-[#241A16] dark:bg-[#161110] dark:text-[#F4ECE4]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen no-print',
          collapsed ? 'lg:w-[70px]' : 'lg:w-[244px]'
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        >
          <div className="w-[260px] max-w-[85vw] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
          <div className="flex-1 bg-black/50" />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E5D9C8] bg-[#FDFBF7]/95 px-4 backdrop-blur-sm dark:border-[#342925] dark:bg-[#1B1513]/95 lg:px-6 no-print">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#4A3B32] hover:bg-[#F2EAE0] dark:text-[#E5D9C8] dark:hover:bg-[#2E2421] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#8A776C] dark:text-[#A59287]">
                <span className="hidden sm:inline">{BRAND.product}</span>
                <span className="hidden sm:inline">/</span>
                <span className="truncate font-medium text-[#6B1D2C] dark:text-[#FCD9A5]">
                  {currentPageLabel}
                </span>
              </div>
              <div className="hidden text-[10px] text-[#8A776C] sm:block">
                {settings.trustName} · Local Demo Mode
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Global Search */}
            <div ref={searchRef} className="relative hidden md:block">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A776C]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  placeholder="Search bookings, services, receipts..."
                  aria-label="Global search"
                  className="w-56 rounded-lg border border-[#D9CBB8] bg-white py-1.5 pr-3 pl-8 text-xs text-[#241A16] placeholder-[#9B897E] transition focus:w-72 focus:border-[#9A3412] focus:outline-none focus:ring-2 focus:ring-[#D97706]/20 dark:border-[#463832] dark:bg-[#171210] dark:text-[#F4ECE4]"
                />
              </div>
              {searchFocused && searchQuery.trim().length >= 2 && (
                <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xl dark:border-[#3E312B] dark:bg-[#221A17]">
                  <div className="border-b border-[#EFE7DC] px-3 py-2 text-[10px] font-semibold tracking-wider text-[#8A776C] uppercase dark:border-[#342925]">
                    Search Results ({searchResults.length})
                  </div>
                  {searchResults.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-[#8A776C]">
                      No records matched "{searchQuery}".
                    </div>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto divide-y divide-[#F2EAE0] dark:divide-[#2F2521]">
                      {searchResults.map((hit) => (
                        <li key={`${hit.module}-${hit.id}`}>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(hit.path);
                              setSearchFocused(false);
                              setSearchQuery('');
                            }}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-[#FAF6EF] dark:hover:bg-[#2D231F]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-[#241A16] dark:text-[#F4ECE4]">
                                {hit.title}
                              </p>
                              <p className="truncate text-[11px] text-[#6E5C52] dark:text-[#B5A398]">
                                {hit.subtitle}
                              </p>
                            </div>
                            <span className="shrink-0 rounded bg-[#FEEED4] px-1.5 py-0.5 text-[10px] font-medium text-[#9A3412] dark:bg-[#3A251B] dark:text-[#FCD9A5]">
                              {hit.module}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Branch Filter */}
            <div className="relative hidden xl:flex items-center">
              <Building2 className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8A776C]" />
              <select
                value={activeBranchFilter}
                onChange={(e) => setActiveBranchFilter(e.target.value)}
                aria-label="Filter by temple branch"
                className="rounded-lg border border-[#D9CBB8] bg-white py-1.5 pr-7 pl-8 text-xs font-medium text-[#4A3B32] focus:border-[#9A3412] focus:outline-none dark:border-[#463832] dark:bg-[#241C19] dark:text-[#E5D9C8]"
              >
                <option value="all">All Temples ({branches.length})</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.city}
                  </option>
                ))}
              </select>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              className="rounded-lg border border-[#D9CBB8] bg-white p-2 text-[#4A3B32] transition hover:bg-[#F2EAE0] dark:border-[#463832] dark:bg-[#241C19] dark:text-[#FCD9A5] dark:hover:bg-[#2E2421]"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Open notifications"
                className="relative rounded-lg border border-[#D9CBB8] bg-white p-2 text-[#4A3B32] transition hover:bg-[#F2EAE0] dark:border-[#463832] dark:bg-[#241C19] dark:text-[#E5D9C8] dark:hover:bg-[#2E2421]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C2410C] px-1 text-[9px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xl dark:border-[#3E312B] dark:bg-[#221A17]">
                  <div className="flex items-center justify-between border-b border-[#EFE7DC] px-3.5 py-2.5 dark:border-[#342925]">
                    <span className="text-xs font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A3412] hover:underline dark:text-[#FCD9A5]"
                    >
                      <CheckCheck className="h-3 w-3" /> Mark all read
                    </button>
                  </div>
                  <ul className="max-h-72 overflow-y-auto divide-y divide-[#F2EAE0] dark:divide-[#2F2521]">
                    {notifications.map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.targetPath);
                          }}
                          className={cn(
                            'w-full px-3.5 py-2.5 text-left transition hover:bg-[#FAF6EF] dark:hover:bg-[#2D231F]',
                            !n.read && 'bg-[#FFF8ED]/70 dark:bg-[#2F2018]/60'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                              {n.title}
                            </p>
                            {!n.read && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C2410C]" />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#6E5C52] dark:text-[#B5A398]">
                            {n.message}
                          </p>
                          <p className="mt-1 text-[10px] text-[#9B897E]">
                            {formatDisplayDateTime(n.timestamp, settings.dateFormat)}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Role Switcher */}
            <div ref={roleRef} className="relative">
              <button
                type="button"
                onClick={() => setRoleOpen((v) => !v)}
                aria-label="Switch demo role"
                className="flex items-center gap-2 rounded-lg border border-[#D9CBB8] bg-white px-2.5 py-1.5 text-left transition hover:bg-[#F2EAE0] dark:border-[#463832] dark:bg-[#241C19] dark:hover:bg-[#2E2421]"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#6B1D2C] text-[10px] font-bold text-[#FFF8ED]">
                  {currentRole.defaultUser.slice(0, 1)}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-[11px] font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                    {currentRole.defaultUser}
                  </div>
                  <div className="text-[10px] text-[#9A3412] dark:text-[#FCD9A5]">
                    {currentRole.shortLabel}
                  </div>
                </div>
              </button>
              {roleOpen && (
                <div className="absolute right-0 mt-1.5 w-72 overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xl dark:border-[#3E312B] dark:bg-[#221A17]">
                  <div className="border-b border-[#EFE7DC] bg-[#FAF6EF] px-3.5 py-2.5 dark:border-[#342925] dark:bg-[#1A1412]">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B1D2C] dark:text-[#FCD9A5]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Demo Role Switcher
                    </div>
                    <p className="mt-0.5 text-[10px] text-[#6E5C52] dark:text-[#B5A398]">
                      Frontend visibility controls only (not production security).
                    </p>
                  </div>
                  <div className="p-1.5">
                    {ROLES.map((r) => (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => {
                          setActiveRole(r.key);
                          setRoleOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-start justify-between rounded-lg px-2.5 py-2 text-left transition',
                          activeRole === r.key
                            ? 'bg-[#FFF8ED] text-[#6B1D2C] dark:bg-[#3A251B] dark:text-[#FCD9A5]'
                            : 'hover:bg-[#F5EFE4] dark:hover:bg-[#2E2421]'
                        )}
                      >
                        <div>
                          <div className="text-xs font-semibold">{r.label}</div>
                          <div className="text-[10px] text-[#6E5C52] dark:text-[#B5A398]">
                            {r.defaultUser}
                          </div>
                        </div>
                        {activeRole === r.key && (
                          <span className="mt-0.5 rounded bg-[#6B1D2C] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                            Active
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 lg:px-6">
          {children}
        </main>

        {/* Subtle Footer */}
        <footer className="border-t border-[#E5D9C8] bg-[#FDFBF7] px-4 py-3 text-[11px] text-[#6E5C52] dark:border-[#342925] dark:bg-[#191311] dark:text-[#A59287] lg:px-6 no-print">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-1 sm:flex-row sm:items-center">
            <span>
              <strong>{BRAND.product}</strong> · Fictional local demo data stored in browser LocalStorage. No external transactions or tax claims.
            </span>
            <span>
              {BRAND.poweredBy} ·{' '}
              <a
                href={BRAND.website}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[#6B1D2C] hover:underline dark:text-[#FCD9A5]"
              >
                {BRAND.website}
              </a>
            </span>
          </div>
        </footer>
      </div>

      <ToastContainer />
    </div>
  );
};
