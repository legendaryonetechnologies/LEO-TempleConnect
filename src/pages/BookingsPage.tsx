import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  FileSpreadsheet,
  Eye,
  CheckCircle2,
  XCircle,
  Printer,
  IndianRupee,
  CalendarDays,
  List,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useTempleStore } from '../store/useTempleStore';
import { BOOKING_STATUSES, PAYMENT_METHODS } from '../lib/constants';
import { calculateBookingTotals, checkSlotCapacity } from '../lib/calculations';
import {
  canPerform,
  cn,
  formatDisplayDate,
  formatDisplayDateTime,
  formatINR,
  isValidContact,
} from '../lib/utils';
import { exportToCSV, exportToExcel } from '../lib/export';
import { Booking, BookingStatus, PaymentMethodLabel } from '../types';
import {
  PageHeader,
  StatusBadge,
  Modal,
  Drawer,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  inputClass,
  btnPrimaryClass,
  btnSecondaryClass,
  btnSaffronClass,
} from '../components/ui';
import { PrintableReceiptModal } from '../components/PrintableReceiptModal';

export const BookingsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    bookings,
    services,
    branches,
    staff,
    donations,
    settings,
    activeRole,
    activeBranchFilter,
    addBooking,
    transitionBookingStatus,
    recordBookingPayment,
    toggleArchiveBooking,
    pushToast,
  } = useTempleStore();

  const canCreate = canPerform(activeRole, 'bookings', 'create');
  const canApprove = canPerform(activeRole, 'bookings', 'approve');
  const canArchive = canPerform(activeRole, 'bookings', 'archive');
  const canExport = canPerform(activeRole, 'bookings', 'export');

  const preselectedService = searchParams.get('newService');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') ?? 'all');
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [createOpen, setCreateOpen] = useState(!!preselectedService);
  const [viewing, setViewing] = useState<Booking | null>(null);
  const [receiptDonationId, setReceiptDonationId] = useState<string | null>(null);
  const [paymentModal, setPaymentModal] = useState<Booking | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodLabel>('Cash (Counter)');
  const [confirmCancel, setConfirmCancel] = useState<Booking | null>(null);
  const [formError, setFormError] = useState('');

  const defaultDateTime = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(8, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  };

  const activeServices = services.filter((s) => !s.archived && s.active);
  const [form, setForm] = useState({
    serviceId: preselectedService || activeServices[0]?.id || '',
    devoteeAlias: '',
    contact: '',
    scheduledAt: defaultDateTime(),
    participants: 2,
    discount: 0,
    paidAmount: 0,
    paymentMethodLabel: 'Cash (Counter)' as PaymentMethodLabel,
    assignedStaffIds: [] as string[],
    status: 'Confirmed' as BookingStatus,
    notes: '',
    createReceiptNow: true,
  });

  const selectedService = services.find((s) => s.id === form.serviceId);
  const liveTotals = useMemo(
    () =>
      calculateBookingTotals({
        unitRate: selectedService?.suggestedAmount ?? 0,
        participants: form.participants,
        discount: form.discount,
        taxEnabled: settings.taxEnabled,
        taxRatePercent: settings.taxRatePercent,
        paidAmount: form.paidAmount,
      }),
    [selectedService, form.participants, form.discount, form.paidAmount, settings.taxEnabled, settings.taxRatePercent]
  );

  const liveCapacity = useMemo(
    () =>
      checkSlotCapacity({
        service: selectedService,
        scheduledAt: form.scheduledAt,
        participants: form.participants,
        bookings,
      }),
    [selectedService, form.scheduledAt, form.participants, bookings]
  );

  const branchCode = (id: string) => branches.find((b) => b.id === id)?.code ?? '—';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (activeBranchFilter !== 'all' && b.templeId !== activeBranchFilter) return false;
        if (statusFilter === 'archived') return b.archived;
        if (b.archived) return false;
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (q) {
          return (
            b.refId.toLowerCase().includes(q) ||
            b.devoteeAlias.toLowerCase().includes(q) ||
            b.serviceNameSnapshot.toLowerCase().includes(q) ||
            b.contact.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());
  }, [bookings, query, statusFilter, activeBranchFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of filtered) {
      const day = b.scheduledAt.slice(0, 10);
      const arr = map.get(day) ?? [];
      arr.push(b);
      map.set(day, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const openCreate = () => {
    setFormError('');
    setForm({
      serviceId: activeServices[0]?.id ?? '',
      devoteeAlias: '',
      contact: '',
      scheduledAt: defaultDateTime(),
      participants: 2,
      discount: 0,
      paidAmount: activeServices[0] ? activeServices[0].suggestedAmount * 2 : 0,
      paymentMethodLabel: 'Cash (Counter)',
      assignedStaffIds: [],
      status: 'Confirmed',
      notes: '',
      createReceiptNow: true,
    });
    setCreateOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.devoteeAlias.trim()) return setFormError('Devotee alias is required.');
    if (!isValidContact(form.contact)) {
      return setFormError('Enter a valid Indian phone number (10 digits) or email address.');
    }
    if (!form.serviceId) return setFormError('Please select a temple service.');

    const res = addBooking({
      templeId: selectedService?.templeId ?? branches[0]?.id ?? '',
      devoteeAlias: form.devoteeAlias,
      contact: form.contact,
      serviceId: form.serviceId,
      scheduledAt: form.scheduledAt,
      participants: form.participants,
      discount: form.discount,
      paidAmount: form.paidAmount,
      paymentMethodLabel: form.paymentMethodLabel,
      assignedStaffIds: form.assignedStaffIds,
      status: form.status,
      notes: form.notes,
      createReceiptNow: form.createReceiptNow,
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Could not create booking.');
      return;
    }

    pushToast({
      title: `Booking ${res.data?.refId} created`,
      description: res.warning ? `Note: ${res.warning}` : 'Slot capacity updated and records linked.',
      variant: res.warning ? 'warning' : 'success',
    });
    setCreateOpen(false);
  };

  const buildExportRows = () =>
    filtered.map((b) => ({
      'Reference ID': b.refId,
      Temple: branchCode(b.templeId),
      'Devotee Alias': b.devoteeAlias,
      Contact: b.contact,
      Service: b.serviceNameSnapshot,
      'Date/Time': formatDisplayDateTime(b.scheduledAt, settings.dateFormat),
      Participants: b.participants,
      [`Total (${settings.currencySymbol})`]: b.totalPayable,
      [`Paid (${settings.currencySymbol})`]: b.paidAmount,
      'Payment Status': b.paymentStatus,
      Status: b.status,
    }));

  const receiptDonation = receiptDonationId
    ? donations.find((d) => d.id === receiptDonationId) ?? null
    : null;
  const linkedBookingForReceipt = receiptDonation?.linkedBookingId
    ? bookings.find((b) => b.id === receiptDonation.linkedBookingId)
    : undefined;

  return (
    <div>
      <PageHeader
        title="Bookings & Visitors"
        description="Capacity-aware seva bookings, priest assignment, completion workflow, and demo acknowledgement receipts."
        badge={`${filtered.length} bookings`}
        actions={
          <>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={() => exportToCSV('leo-templeconnect-bookings.csv', buildExportRows())}
                  className={btnSecondaryClass}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportToExcel('leo-templeconnect-bookings.xlsx', 'Bookings', buildExportRows())}
                  className={btnSecondaryClass}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
              </>
            )}
            {canCreate && (
              <button type="button" onClick={openCreate} className={btnPrimaryClass}>
                <Plus className="h-3.5 w-3.5" /> New Booking
              </button>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#E5D9C8] bg-[#FDFBF7] p-3.5 dark:border-[#342925] dark:bg-[#1E1715] md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A776C]" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Search devotee, ref ID, service..."
              className={cn(inputClass, 'pl-8 py-1.5 text-xs')}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            aria-label="Filter bookings by status"
            className={cn(inputClass, 'w-auto py-1.5 text-xs')}
          >
            <option value="all">All Statuses</option>
            {BOOKING_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#D9CBB8] bg-white p-0.5 dark:border-[#463832] dark:bg-[#171210]">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
              viewMode === 'table' ? 'bg-[#6B1D2C] text-white' : 'text-[#6E5C52] dark:text-[#B5A398]'
            )}
          >
            <List className="h-3.5 w-3.5" /> Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
              viewMode === 'calendar' ? 'bg-[#6B1D2C] text-white' : 'text-[#6E5C52] dark:text-[#B5A398]'
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" /> Schedule View
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title="No bookings found"
          description="Create a new devotee booking or clear your current filters."
          action={canCreate && <button type="button" onClick={openCreate} className={btnPrimaryClass}><Plus className="h-3.5 w-3.5" /> New Booking</button>}
        />
      ) : viewMode === 'calendar' ? (
        <div className="space-y-4">
          {groupedByDay.map(([day, items]) => (
            <div key={day} className="rounded-xl border border-[#E5D9C8] bg-white p-4 dark:border-[#342925] dark:bg-[#1E1715]">
              <h3 className="mb-3 border-b border-[#EFE7DC] pb-2 font-serif text-sm font-semibold text-[#6B1D2C] dark:border-[#342925] dark:text-[#FCD9A5]">
                {formatDisplayDate(day, settings.dateFormat)} ({items.length} booking{items.length > 1 ? 's' : ''})
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setViewing(b)}
                    className="rounded-lg border border-[#E5D9C8] bg-[#FDFBF7] p-3 text-left transition hover:border-[#C2410C] dark:border-[#3A2E29] dark:bg-[#241C19]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#8A776C]">{b.refId}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="mt-1 font-semibold text-xs text-[#241A16] dark:text-[#F4ECE4]">{b.devoteeAlias}</div>
                    <div className="text-[11px] text-[#6E5C52] dark:text-[#B5A398]">{b.serviceNameSnapshot}</div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span>{b.participants} pax · {formatDisplayDateTime(b.scheduledAt, settings.dateFormat).split(', ')[1]}</span>
                      <span className="font-mono font-bold text-[#6B1D2C] dark:text-[#FCD9A5]">{formatINR(b.totalPayable, settings.currencySymbol)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5D9C8] bg-[#FAF6EF] text-[10px] font-semibold tracking-wider text-[#6E5C52] uppercase dark:border-[#342925] dark:bg-[#191311] dark:text-[#B5A398]">
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Devotee Alias</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Date / Time</th>
                  <th className="px-4 py-3 text-right">Pax</th>
                  <th className="px-4 py-3 text-right">Payable</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EAE0] dark:divide-[#2D231F]">
                {paginated.map((b) => (
                  <tr key={b.id} className="transition hover:bg-[#FDFBF7] dark:hover:bg-[#251D1A]">
                    <td className="px-4 py-3 font-mono text-[11px] text-[#6E5C52] dark:text-[#B5A398] whitespace-nowrap">
                      {b.refId}
                      <div className="text-[10px] text-[#9B897E]">{branchCode(b.templeId)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setViewing(b)}
                        className="font-semibold text-[#241A16] hover:text-[#6B1D2C] hover:underline dark:text-[#F4ECE4]"
                      >
                        {b.devoteeAlias}
                      </button>
                      <div className="text-[11px] text-[#8A776C]">{b.contact}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#4A3B32] dark:text-[#E5D9C8]">
                      {b.serviceNameSnapshot}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#6E5C52] dark:text-[#B5A398]">
                      {formatDisplayDateTime(b.scheduledAt, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{b.participants}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#6B1D2C] dark:text-[#FCD9A5]">
                      {formatINR(b.totalPayable, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.paymentStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(b)}
                          title="View details"
                          className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {b.receiptId && (
                          <button
                            type="button"
                            onClick={() => setReceiptDonationId(b.receiptId!)}
                            title="Print demo receipt"
                            className="rounded p-1.5 text-[#6B1D2C] hover:bg-[#FDF2F4] dark:text-[#FCD9A5]"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canApprove && b.status !== 'Cancelled' && b.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = transitionBookingStatus(b.id, 'Completed', !b.receiptId);
                              if (res.ok) {
                                pushToast({
                                  title: `Booking ${b.refId} completed`,
                                  description: !b.receiptId ? 'Demo receipt issued automatically.' : undefined,
                                  variant: 'success',
                                });
                              } else {
                                pushToast({ title: res.error ?? 'Error', variant: 'error' });
                              }
                            }}
                            title="Mark completed & issue receipt"
                            className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive && (
                          <button
                            type="button"
                            onClick={() => {
                              toggleArchiveBooking(b.id, !b.archived);
                              pushToast({ title: b.archived ? 'Booking restored' : 'Booking archived', variant: 'success' });
                            }}
                            title={b.archived ? 'Restore' : 'Archive'}
                            className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0]"
                          >
                            {b.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[#EFE7DC] px-4 py-2.5 text-xs text-[#6E5C52] dark:border-[#342925] dark:text-[#B5A398]">
            <span>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={cn(btnSecondaryClass, 'px-2.5 py-1 text-[11px]')}>Prev</button>
              <span className="px-1 font-medium">{page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className={cn(btnSecondaryClass, 'px-2.5 py-1 text-[11px]')}>Next</button>
            </div>
          </div>
        </div>
      )}

      {/* Create Booking Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Devotee Booking"
        subtitle="Automatically checks slot capacity, derives totals, links staff schedule, and generates a demo receipt."
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" form="booking-form" className={btnPrimaryClass}>Confirm Booking</button>
          </>
        }
      >
        <form id="booking-form" onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Devotee Alias (Fictional)" required htmlFor="bkg-devotee" />
              <input
                id="bkg-devotee"
                type="text"
                value={form.devoteeAlias}
                onChange={(e) => setForm({ ...form, devoteeAlias: e.target.value })}
                placeholder="e.g., Family of V. Ramesh"
                className={inputClass}
                required
              />
            </div>
            <div>
              <FieldLabel label="Contact (Phone or Email)" required htmlFor="bkg-contact" />
              <input
                id="bkg-contact"
                type="text"
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
                placeholder="+91 98400 00000"
                className={inputClass}
                required
              />
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Temple Service" required htmlFor="bkg-service" />
              <select
                id="bkg-service"
                value={form.serviceId}
                onChange={(e) => {
                  const srv = services.find((s) => s.id === e.target.value);
                  setForm({
                    ...form,
                    serviceId: e.target.value,
                    paidAmount: srv ? srv.suggestedAmount * form.participants : 0,
                  });
                }}
                className={inputClass}
              >
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {branchCode(s.templeId)} — {s.name} ({formatINR(s.suggestedAmount)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel label="Date & Time" required htmlFor="bkg-dt" />
              <input
                id="bkg-dt"
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                className={inputClass}
                required
              />
            </div>
          </div>

          {selectedService && (
            <div
              className={cn(
                'flex items-center justify-between rounded-lg border px-3 py-2 text-xs',
                liveCapacity.exceeded
                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              )}
            >
              <span>
                Slot capacity check: <strong>{liveCapacity.bookedCount}</strong> booked / <strong>{liveCapacity.capacity}</strong> max
              </span>
              <span className="font-semibold">
                {liveCapacity.exceeded ? 'Capacity Exceeded!' : `${liveCapacity.remaining} remaining`}
              </span>
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-3">
            <div>
              <FieldLabel label="Participants" required htmlFor="bkg-pax" />
              <input
                id="bkg-pax"
                type="number"
                min={1}
                value={form.participants}
                onChange={(e) => {
                  const pax = Math.max(1, Number(e.target.value));
                  setForm({
                    ...form,
                    participants: pax,
                    paidAmount: selectedService ? selectedService.suggestedAmount * pax : form.paidAmount,
                  });
                }}
                className={inputClass}
                required
              />
            </div>
            <div>
              <FieldLabel label={`Discount (${settings.currencySymbol})`} htmlFor="bkg-disc" />
              <input
                id="bkg-disc"
                type="number"
                min={0}
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel label={`Paid Now (${settings.currencySymbol})`} htmlFor="bkg-paid" />
              <input
                id="bkg-paid"
                type="number"
                min={0}
                value={form.paidAmount}
                onChange={(e) => setForm({ ...form, paidAmount: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#E5D9C8] bg-[#FAF6EF] p-3.5 text-xs dark:border-[#342925] dark:bg-[#241C19]">
            <div className="flex justify-between"><span>Subtotal ({form.participants} × {formatINR(selectedService?.suggestedAmount ?? 0)})</span><span className="font-mono">{formatINR(liveTotals.subtotal)}</span></div>
            {liveTotals.discount > 0 && <div className="mt-1 flex justify-between text-emerald-700"><span>Discount</span><span className="font-mono">-{formatINR(liveTotals.discount)}</span></div>}
            {settings.taxEnabled && <div className="mt-1 flex justify-between"><span>{settings.taxLabel} ({settings.taxRatePercent}%)</span><span className="font-mono">{formatINR(liveTotals.taxAmount)}</span></div>}
            <div className="mt-2 flex justify-between border-t border-[#D9CBB8] pt-2 text-sm font-bold text-[#6B1D2C] dark:border-[#463832] dark:text-[#FCD9A5]">
              <span>Total Payable (Demo)</span>
              <span className="font-mono">{formatINR(liveTotals.totalPayable)}</span>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Assign Priest / Staff" htmlFor="bkg-staff" hint="Optional" />
              <select
                id="bkg-staff"
                value={form.assignedStaffIds[0] ?? ''}
                onChange={(e) =>
                  setForm({ ...form, assignedStaffIds: e.target.value ? [e.target.value] : [] })
                }
                className={inputClass}
              >
                <option value="">Assign later</option>
                {staff.filter((m) => m.active).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.alias} ({m.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel label="Payment Method Label" htmlFor="bkg-pm" />
              <select
                id="bkg-pm"
                value={form.paymentMethodLabel}
                onChange={(e) => setForm({ ...form, paymentMethodLabel: e.target.value as PaymentMethodLabel })}
                className={inputClass}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>{pm}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#4A3B32] dark:text-[#E5D9C8]">
            <input
              type="checkbox"
              checked={form.createReceiptNow}
              onChange={(e) => setForm({ ...form, createReceiptNow: e.target.checked })}
              className="h-4 w-4 rounded accent-[#6B1D2C]"
            />
            Generate demo acknowledgement receipt immediately if amount paid &gt; 0
          </label>

          <div>
            <FieldLabel label="Notes" htmlFor="bkg-notes" />
            <textarea
              id="bkg-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Sankalpam note or seating preference (non-sensitive)."
              className={inputClass}
            />
          </div>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.devoteeAlias ?? ''}
        subtitle={viewing ? `${viewing.refId} · ${viewing.serviceNameSnapshot}` : ''}
        footer={
          viewing && (
            <>
              {viewing.receiptId && (
                <button
                  type="button"
                  onClick={() => setReceiptDonationId(viewing.receiptId!)}
                  className={btnSaffronClass}
                >
                  <Printer className="h-3.5 w-3.5" /> Receipt
                </button>
              )}
              {viewing.status !== 'Cancelled' && viewing.paidAmount < viewing.totalPayable && (
                <button
                  type="button"
                  onClick={() => {
                    setPaymentAmount(Math.max(0, viewing.totalPayable - viewing.paidAmount));
                    setPaymentModal(viewing);
                  }}
                  className={btnSecondaryClass}
                >
                  <IndianRupee className="h-3.5 w-3.5" /> Record Payment
                </button>
              )}
              {canApprove && viewing.status !== 'Cancelled' && viewing.status !== 'Completed' && (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(viewing)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancel Booking
                </button>
              )}
            </>
          )
        }
      >
        {viewing && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <StatusBadge status={viewing.status} />
              <StatusBadge status={viewing.paymentStatus} />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5D9C8] bg-[#FAF6EF] p-3.5 dark:border-[#342925] dark:bg-[#241C19]">
              <div><div className="text-[10px] text-[#8A776C] uppercase">Scheduled</div><div className="mt-0.5 font-semibold">{formatDisplayDateTime(viewing.scheduledAt, settings.dateFormat)}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Participants</div><div className="mt-0.5 font-semibold">{viewing.participants}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Contact</div><div className="mt-0.5 font-semibold">{viewing.contact}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Unit Rate Snapshot</div><div className="mt-0.5 font-mono font-semibold">{formatINR(viewing.unitRateSnapshot)}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Total Payable</div><div className="mt-0.5 font-mono font-bold text-[#6B1D2C] dark:text-[#FCD9A5]">{formatINR(viewing.totalPayable)}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Paid / Balance</div><div className="mt-0.5 font-mono">{formatINR(viewing.paidAmount)} / {formatINR(Math.max(0, viewing.totalPayable - viewing.paidAmount))}</div></div>
            </div>

            <div>
              <h4 className="mb-1.5 font-semibold">Assigned Priests / Staff</h4>
              {viewing.assignedStaffIds.length === 0 ? (
                <p className="text-[#8A776C]">No staff assigned yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {viewing.assignedStaffIds.map((sid) => {
                    const m = staff.find((x) => x.id === sid);
                    return (
                      <span key={sid} className="rounded-full bg-[#FEEED4] px-2.5 py-1 text-[11px] font-medium text-[#9A3412]">
                        {m?.alias ?? sid}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {viewing.notes && (
              <div className="rounded-lg border border-dashed border-[#D9CBB8] p-3 text-[#6E5C52] dark:border-[#3E312B] dark:text-[#B5A398]">
                <strong className="text-[#4A3B32] dark:text-[#E5D9C8]">Notes:</strong> {viewing.notes}
              </div>
            )}

            {canApprove && viewing.status === 'Requested' && (
              <button
                type="button"
                onClick={() => {
                  transitionBookingStatus(viewing.id, 'Confirmed');
                  setViewing({ ...viewing, status: 'Confirmed' });
                  pushToast({ title: 'Booking confirmed', variant: 'success' });
                }}
                className={cn(btnPrimaryClass, 'w-full')}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Booking Request
              </button>
            )}
          </div>
        )}
      </Drawer>

      {/* Record Payment Modal */}
      <Modal
        open={!!paymentModal}
        onClose={() => setPaymentModal(null)}
        title={`Record Demo Payment — ${paymentModal?.refId}`}
        subtitle="Creates a linked receipt in Donations & Receipts (simulated locally)."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setPaymentModal(null)} className={btnSecondaryClass}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (!paymentModal) return;
                const res = recordBookingPayment(paymentModal.id, paymentAmount, paymentMethod);
                if (!res.ok) {
                  pushToast({ title: res.error ?? 'Error', variant: 'error' });
                  return;
                }
                pushToast({
                  title: 'Demo payment recorded',
                  description: `Receipt ${res.data?.receiptNumber} issued.`,
                  variant: 'success',
                });
                setPaymentModal(null);
                setViewing(null);
              }}
              className={btnPrimaryClass}
            >
              Record & Issue Receipt
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <FieldLabel label={`Amount (${settings.currencySymbol})`} required />
            <input
              type="number"
              min={1}
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(Number(e.target.value))}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel label="Method Label" />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodLabel)}
              className={inputClass}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>{pm}</option>
              ))}
            </select>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!confirmCancel}
        title="Cancel Booking"
        message={`Cancel booking ${confirmCancel?.refId} for ${confirmCancel?.devoteeAlias}? The slot capacity will be released and any linked schedule will be cancelled.`}
        confirmLabel="Cancel Booking"
        destructive
        onCancel={() => setConfirmCancel(null)}
        onConfirm={() => {
          if (confirmCancel) {
            transitionBookingStatus(confirmCancel.id, 'Cancelled');
            pushToast({ title: `Booking ${confirmCancel.refId} cancelled`, variant: 'info' });
          }
          setConfirmCancel(null);
          setViewing(null);
        }}
      />

      <PrintableReceiptModal
        donation={receiptDonation}
        linkedBooking={linkedBookingForReceipt}
        branch={branches.find((b) => b.id === receiptDonation?.templeId)}
        settings={settings}
        onClose={() => setReceiptDonationId(null)}
      />
    </div>
  );
};
