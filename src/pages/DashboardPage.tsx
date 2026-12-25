import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck2,
  HandCoins,
  Sparkles,
  PackageCheck,
  ReceiptText,
  ArrowRight,
  Plus,
  AlertTriangle,
  Clock,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useTempleStore } from '../store/useTempleStore';
import { ROLE_MAP } from '../lib/constants';
import { formatDisplayDate, formatDisplayDateTime, formatINR } from '../lib/utils';
import { PageHeader, StatusBadge, btnPrimaryClass, btnSecondaryClass } from '../components/ui';

const PIE_COLORS = ['#6B1D2C', '#C2410C', '#D97706', '#059669', '#7C3AED'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    activeRole,
    activeBranchFilter,
    branches,
    bookings,
    donations,
    festivals,
    supplies,
    schedules,
    activityLog,
    settings,
  } = useTempleStore();

  const roleMeta = ROLE_MAP[activeRole];

  const scopedBookings = useMemo(
    () => bookings.filter((b) => !b.archived && (activeBranchFilter === 'all' || b.templeId === activeBranchFilter)),
    [bookings, activeBranchFilter]
  );
  const scopedDonations = useMemo(
    () => donations.filter((d) => !d.archived && (activeBranchFilter === 'all' || d.templeId === activeBranchFilter)),
    [donations, activeBranchFilter]
  );
  const scopedFestivals = useMemo(
    () => festivals.filter((f) => !f.archived && (activeBranchFilter === 'all' || f.templeId === activeBranchFilter)),
    [festivals, activeBranchFilter]
  );
  const scopedSupplies = useMemo(
    () => supplies.filter((s) => !s.archived && (activeBranchFilter === 'all' || s.templeId === activeBranchFilter)),
    [supplies, activeBranchFilter]
  );
  const scopedSchedules = useMemo(
    () => schedules.filter((s) => !s.archived && (activeBranchFilter === 'all' || s.templeId === activeBranchFilter)),
    [schedules, activeBranchFilter]
  );

  const metrics = useMemo(() => {
    const activeBookings = scopedBookings.filter((b) => b.status !== 'Cancelled').length;
    const pendingBookings = scopedBookings.filter((b) => b.status === 'Requested').length;
    const issuedDonations = scopedDonations.filter((d) => d.status === 'Issued');
    const donationsTotal = issuedDonations.reduce((sum, d) => sum + d.amount, 0);
    const totalTasks = scopedFestivals.reduce((sum, f) => sum + f.tasks.length, 0);
    const pendingTasks = scopedFestivals.reduce(
      (sum, f) => sum + f.tasks.filter((t) => t.status !== 'Done').length,
      0
    );
    const inventoryAlerts = scopedSupplies.filter(
      (s) => s.status === 'Low Stock' || s.status === 'Out of Stock'
    ).length;

    return {
      activeBookings,
      pendingBookings,
      donationsTotal,
      receiptsIssued: issuedDonations.length,
      totalTasks,
      pendingTasks,
      inventoryAlerts,
    };
  }, [scopedBookings, scopedDonations, scopedFestivals, scopedSupplies]);

  const donationsByPurpose = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of scopedDonations) {
      if (d.status !== 'Issued') continue;
      map.set(d.purpose, (map.get(d.purpose) ?? 0) + d.amount);
    }
    return Array.from(map.entries())
      .map(([name, amount]) => ({ name: name.length > 14 ? name.slice(0, 14) + '…' : name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [scopedDonations]);

  const bookingsByStatus = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of scopedBookings) {
      map.set(b.status, (map.get(b.status) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [scopedBookings]);

  const upcomingFestivals = useMemo(
    () =>
      scopedFestivals
        .filter((f) => f.status === 'Planned' || f.status === 'In Progress')
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4),
    [scopedFestivals]
  );

  const upcomingShifts = useMemo(
    () =>
      scopedSchedules
        .filter((s) => s.status === 'Scheduled' || s.status === 'Confirmed')
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
        .slice(0, 4),
    [scopedSchedules]
  );

  const branchName = activeBranchFilter === 'all'
    ? `All ${branches.length} Temples`
    : branches.find((b) => b.id === activeBranchFilter)?.name ?? 'Selected Temple';

  return (
    <div>
      <PageHeader
        title={`Namaskaram, ${roleMeta.defaultUser}`}
        description={`${roleMeta.label} workspace · Showing live local records for ${branchName}.`}
        badge="Frontend Demo"
        actions={
          <>
            <button type="button" onClick={() => navigate('/donations')} className={btnSecondaryClass}>
              <HandCoins className="h-3.5 w-3.5" /> Record Donation
            </button>
            <button type="button" onClick={() => navigate('/bookings?newService=srv-01')} className={btnPrimaryClass}>
              <Plus className="h-3.5 w-3.5" /> New Booking
            </button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => navigate('/bookings')}
          className="group rounded-xl border border-[#E5D9C8] bg-white p-4 text-left shadow-xs transition hover:border-[#C2410C] dark:border-[#342925] dark:bg-[#1E1715]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Service Bookings</span>
            <CalendarCheck2 className="h-4 w-4 text-[#C2410C]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#241A16] dark:text-[#F4ECE4]">
            {metrics.activeBookings}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#8A776C]">
            <span>{metrics.pendingBookings} pending requests</span>
            <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/donations')}
          className="group rounded-xl border border-[#E5D9C8] bg-white p-4 text-left shadow-xs transition hover:border-[#C2410C] dark:border-[#342925] dark:bg-[#1E1715]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Donations Recorded</span>
            <HandCoins className="h-4 w-4 text-[#6B1D2C] dark:text-[#FCD9A5]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#6B1D2C] dark:text-[#FCD9A5]">
            {formatINR(metrics.donationsTotal, settings.currencySymbol)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#8A776C]">
            <span>Issued ledger total</span>
            <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/festivals')}
          className="group rounded-xl border border-[#E5D9C8] bg-white p-4 text-left shadow-xs transition hover:border-[#C2410C] dark:border-[#342925] dark:bg-[#1E1715]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Festival Tasks</span>
            <Sparkles className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#241A16] dark:text-[#F4ECE4]">
            {metrics.pendingTasks}
            <span className="ml-1 text-sm font-normal text-[#8A776C]">/ {metrics.totalTasks}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#8A776C]">
            <span>Open tasks across events</span>
            <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/supplies')}
          className="group rounded-xl border border-[#E5D9C8] bg-white p-4 text-left shadow-xs transition hover:border-[#C2410C] dark:border-[#342925] dark:bg-[#1E1715]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Inventory Alerts</span>
            <PackageCheck className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-700 dark:text-rose-400">
            {metrics.inventoryAlerts}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#8A776C]">
            <span>Low or out of stock</span>
            <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/donations')}
          className="group rounded-xl border border-[#E5D9C8] bg-white p-4 text-left shadow-xs transition hover:border-[#C2410C] dark:border-[#342925] dark:bg-[#1E1715]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Receipts Issued</span>
            <ReceiptText className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {metrics.receiptsIssued}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#8A776C]">
            <span>Demo acknowledgements</span>
            <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
          </div>
        </button>
      </div>

      {/* Charts */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 shadow-xs dark:border-[#342925] dark:bg-[#1E1715] lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-sm font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                Issued Donations by Purpose ({settings.currencySymbol})
              </h2>
              <p className="text-[11px] text-[#8A776C]">Computed live from Donations & Receipts</p>
            </div>
            <button type="button" onClick={() => navigate('/reports')} className="text-[11px] font-medium text-[#6B1D2C] hover:underline dark:text-[#FCD9A5]">
              Full Report →
            </button>
          </div>
          <div className="h-64 w-full">
            {donationsByPurpose.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[#8A776C]">No issued donations for this selection.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={donationsByPurpose} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6E5C52' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6E5C52' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val: unknown) => formatINR(Number(val), settings.currencySymbol)} />
                  <Bar dataKey="amount" fill="#6B1D2C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <h2 className="font-serif text-sm font-semibold text-[#241A16] dark:text-[#F4ECE4]">
            Bookings by Stage
          </h2>
          <p className="mb-2 text-[11px] text-[#8A776C]">Current workflow distribution</p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={bookingsByStatus} dataKey="value" nameKey="name" innerRadius={48} outerRadius={74} paddingAngle={3}>
                  {bookingsByStatus.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-2 text-[10px]">
            {bookingsByStatus.map((item, idx) => (
              <span key={item.name} className="inline-flex items-center gap-1 text-[#4A3B32] dark:text-[#D9CCC2]">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                {item.name} ({item.value})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Panels */}
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {/* Upcoming Festivals */}
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-sm font-semibold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-amber-600" /> Upcoming Festivals
            </h2>
            <button type="button" onClick={() => navigate('/festivals')} className="text-[11px] text-[#6B1D2C] hover:underline dark:text-[#FCD9A5]">View all</button>
          </div>
          <ul className="space-y-2.5 text-xs">
            {upcomingFestivals.map((f) => (
              <li key={f.id} className="rounded-lg border border-[#EFE7DC] bg-[#FDFBF7] p-2.5 dark:border-[#342925] dark:bg-[#241C19]">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-[#241A16] dark:text-[#F4ECE4]">{f.name}</span>
                  <StatusBadge status={f.status} />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#6E5C52] dark:text-[#B5A398]">
                  <span>{formatDisplayDate(f.date, settings.dateFormat)}</span>
                  <span className="font-mono">{formatINR(f.budget, settings.currencySymbol)} budget</span>
                </div>
              </li>
            ))}
            {upcomingFestivals.length === 0 && <li className="text-xs text-[#8A776C]">No upcoming festivals planned.</li>}
          </ul>
        </div>

        {/* Upcoming Staff Shifts */}
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-sm font-semibold flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#C2410C]" /> Duty Roster
            </h2>
            <button type="button" onClick={() => navigate('/schedules')} className="text-[11px] text-[#6B1D2C] hover:underline dark:text-[#FCD9A5]">Schedule</button>
          </div>
          <ul className="space-y-2.5 text-xs">
            {upcomingShifts.map((s) => (
              <li key={s.id} className="rounded-lg border border-[#EFE7DC] bg-[#FDFBF7] p-2.5 dark:border-[#342925] dark:bg-[#241C19]">
                <div className="font-semibold text-[#241A16] dark:text-[#F4ECE4]">{s.personAlias}</div>
                <div className="text-[11px] text-[#6E5C52] dark:text-[#B5A398] truncate">{s.assignment}</div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-[#8A776C]">
                  <span>{formatDisplayDateTime(s.startAt, settings.dateFormat)}</span>
                  <StatusBadge status={s.status} />
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Actionable Reminders & Activity */}
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-sm font-semibold flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-[#6B1D2C] dark:text-[#FCD9A5]" /> Recent Activity
            </h2>
          </div>
          {metrics.inventoryAlerts > 0 && (
            <button
              type="button"
              onClick={() => navigate('/supplies')}
              className="mb-3 flex w-full items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-[11px] text-amber-900 hover:bg-amber-100"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span><strong>{metrics.inventoryAlerts}</strong> supply item(s) need restocking.</span>
            </button>
          )}
          <ul className="space-y-2 border-l-2 border-[#E5D9C8] pl-3 text-[11px] dark:border-[#3A2E29]">
            {activityLog.slice(0, 5).map((l) => (
              <li key={l.id}>
                <div className="font-medium text-[#241A16] dark:text-[#F4ECE4]">
                  {l.action}: {l.entityRef}
                </div>
                <div className="text-[#6E5C52] dark:text-[#B5A398] line-clamp-1">{l.summary}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
