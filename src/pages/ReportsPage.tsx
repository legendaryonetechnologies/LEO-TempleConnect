import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { useTempleStore } from '../store/useTempleStore';
import { formatDisplayDate, formatINR } from '../lib/utils';
import { exportToCSV, exportToExcel } from '../lib/export';
import { PageHeader, btnSecondaryClass, inputClass } from '../components/ui';

type ReportTab = 'donations' | 'bookings' | 'festivals' | 'inventory';

export const ReportsPage: React.FC = () => {
  const {
    bookings,
    donations,
    festivals,
    supplies,
    branches,
    settings,
    activeBranchFilter,
  } = useTempleStore();

  const [tab, setTab] = useState<ReportTab>('donations');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const inRange = (isoOrDate: string) => {
    const d = isoOrDate.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const filteredDonations = useMemo(
    () =>
      donations.filter(
        (d) =>
          !d.archived &&
          (activeBranchFilter === 'all' || d.templeId === activeBranchFilter) &&
          inRange(d.date)
      ),
    [donations, activeBranchFilter, dateFrom, dateTo]
  );

  const filteredBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          !b.archived &&
          (activeBranchFilter === 'all' || b.templeId === activeBranchFilter) &&
          inRange(b.scheduledAt)
      ),
    [bookings, activeBranchFilter, dateFrom, dateTo]
  );

  const filteredFestivals = useMemo(
    () =>
      festivals.filter(
        (f) =>
          !f.archived &&
          (activeBranchFilter === 'all' || f.templeId === activeBranchFilter) &&
          inRange(f.date)
      ),
    [festivals, activeBranchFilter, dateFrom, dateTo]
  );

  const filteredSupplies = useMemo(
    () =>
      supplies.filter(
        (s) => !s.archived && (activeBranchFilter === 'all' || s.templeId === activeBranchFilter)
      ),
    [supplies, activeBranchFilter]
  );

  const branchCode = (id: string) => branches.find((b) => b.id === id)?.code ?? '—';

  const chartData = useMemo(() => {
    if (tab === 'donations') {
      const m = new Map<string, number>();
      for (const d of filteredDonations) {
        if (d.status !== 'Issued') continue;
        m.set(d.purpose, (m.get(d.purpose) ?? 0) + d.amount);
      }
      return Array.from(m.entries()).map(([label, value]) => ({ label, value }));
    }
    if (tab === 'bookings') {
      const m = new Map<string, number>();
      for (const b of filteredBookings) {
        m.set(b.status, (m.get(b.status) ?? 0) + b.totalPayable);
      }
      return Array.from(m.entries()).map(([label, value]) => ({ label, value }));
    }
    if (tab === 'festivals') {
      return filteredFestivals.map((f) => ({
        label: f.name.slice(0, 14),
        value: f.budget,
        actual: f.actualExpense,
      }));
    }
    const m = new Map<string, number>();
    for (const s of filteredSupplies) {
      m.set(s.category, (m.get(s.category) ?? 0) + s.expenseAmount);
    }
    return Array.from(m.entries()).map(([label, value]) => ({ label, value }));
  }, [tab, filteredDonations, filteredBookings, filteredFestivals, filteredSupplies]);

  const exportRows = () => {
    if (tab === 'donations') {
      return filteredDonations.map((d) => ({
        Receipt: d.receiptNumber,
        Temple: branchCode(d.templeId),
        Donor: d.donorAlias,
        Purpose: d.purpose,
        Method: d.paymentMethodLabel,
        Date: formatDisplayDate(d.date, settings.dateFormat),
        Amount: d.amount,
        Status: d.status,
      }));
    }
    if (tab === 'bookings') {
      return filteredBookings.map((b) => ({
        Ref: b.refId,
        Temple: branchCode(b.templeId),
        Devotee: b.devoteeAlias,
        Service: b.serviceNameSnapshot,
        Date: formatDisplayDate(b.scheduledAt, settings.dateFormat),
        Pax: b.participants,
        Total: b.totalPayable,
        Paid: b.paidAmount,
        Status: b.status,
      }));
    }
    if (tab === 'festivals') {
      return filteredFestivals.map((f) => ({
        Ref: f.refId,
        Festival: f.name,
        Date: formatDisplayDate(f.date, settings.dateFormat),
        Budget: f.budget,
        Actual: f.actualExpense,
        Tasks: f.tasks.length,
        Status: f.status,
      }));
    }
    return filteredSupplies.map((s) => ({
      Ref: s.refId,
      Item: s.item,
      Category: s.category,
      Stock: s.stock,
      Issued: s.issuedQty,
      Expense: s.expenseAmount,
      Paid: s.paidAmount,
      Status: s.status,
    }));
  };

  return (
    <div>
      <PageHeader
        title="Report Center"
        description="Operational and financial summaries derived directly from filtered local records. Demo figures only."
        actions={
          <>
            <button type="button" onClick={() => exportToCSV(`leo-templeconnect-${tab}-report.csv`, exportRows())} className={btnSecondaryClass}>
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button type="button" onClick={() => exportToExcel(`leo-templeconnect-${tab}-report.xlsx`, tab, exportRows())} className={btnSecondaryClass}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </button>
            <button type="button" onClick={() => window.print()} className={btnSecondaryClass}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
          </>
        }
      />

      {/* Tabs + Date Filters */}
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#E5D9C8] bg-[#FDFBF7] p-3.5 dark:border-[#342925] dark:bg-[#1E1715] md:flex-row md:items-center md:justify-between no-print">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['donations', 'Donations & Receipts'],
            ['bookings', 'Service Bookings'],
            ['festivals', 'Festival Budgets'],
            ['inventory', 'Supplies & Expenses'],
          ] as [ReportTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === key
                  ? 'bg-[#6B1D2C] text-white'
                  : 'border border-[#D9CBB8] bg-white text-[#4A3B32] hover:bg-[#F2EAE0] dark:border-[#463832] dark:bg-[#241C19] dark:text-[#E5D9C8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" className={`${inputClass} py-1.5 text-xs w-auto`} />
          <span className="text-[#8A776C]">to</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" className={`${inputClass} py-1.5 text-xs w-auto`} />
        </div>
      </div>

      {/* Chart */}
      <div className="mb-5 rounded-xl border border-[#E5D9C8] bg-white p-4 shadow-xs dark:border-[#342925] dark:bg-[#1E1715] print-surface">
        <h2 className="mb-3 font-serif text-sm font-semibold capitalize">
          {tab} Summary Chart ({settings.currencySymbol})
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6E5C52' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#6E5C52' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(val: unknown) => formatINR(Number(val), settings.currencySymbol)} />
              <Bar dataKey="value" fill="#C2410C" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table matching exact filtered data */}
      <div className="overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xs dark:border-[#342925] dark:bg-[#1E1715] print-surface">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5D9C8] bg-[#FAF6EF] text-[10px] font-semibold tracking-wider text-[#6E5C52] uppercase dark:border-[#342925] dark:bg-[#191311]">
                {Object.keys(exportRows()[0] ?? { Note: '' }).map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EAE0] dark:divide-[#2D231F]">
              {exportRows().map((row, idx) => (
                <tr key={idx}>
                  {Object.values(row).map((v, i) => (
                    <td key={i} className="px-4 py-2.5 whitespace-nowrap">{String(v)}</td>
                  ))}
                </tr>
              ))}
              {exportRows().length === 0 && (
                <tr><td className="px-4 py-6 text-center text-[#8A776C]">No records match the selected date range.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
