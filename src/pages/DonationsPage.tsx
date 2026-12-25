import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  FileSpreadsheet,
  Printer,
  CheckCircle2,
  Ban,
  Eye,
  HandCoins,
} from 'lucide-react';
import { useTempleStore } from '../store/useTempleStore';
import { DONATION_PURPOSES, PAYMENT_METHODS } from '../lib/constants';
import { canPerform, cn, formatDisplayDate, formatINR } from '../lib/utils';
import { exportToCSV, exportToExcel } from '../lib/export';
import { Donation, DonationPurpose, DonationStatus, PaymentMethodLabel } from '../types';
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
} from '../components/ui';
import { PrintableReceiptModal } from '../components/PrintableReceiptModal';

export const DonationsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    donations,
    bookings,
    festivals,
    branches,
    settings,
    activeRole,
    activeBranchFilter,
    addDonation,
    transitionDonationStatus,
    pushToast,
  } = useTempleStore();

  const canCreate = canPerform(activeRole, 'donations', 'create');
  const canApprove = canPerform(activeRole, 'donations', 'approve');
  const canExport = canPerform(activeRole, 'donations', 'export');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [purposeFilter, setPurposeFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [viewing, setViewing] = useState<Donation | null>(null);
  const [printing, setPrinting] = useState<Donation | null>(null);
  const [confirmVoid, setConfirmVoid] = useState<Donation | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    templeId: activeBranchFilter !== 'all' ? activeBranchFilter : branches[0]?.id ?? '',
    donorAlias: '',
    contact: '',
    purpose: 'Annadanam' as DonationPurpose,
    amount: 1001,
    paymentMethodLabel: 'UPI (Demo)' as PaymentMethodLabel,
    date: new Date().toISOString().slice(0, 10),
    linkedFestivalId: '',
    status: 'Issued' as DonationStatus,
    notes: '',
  });

  const branchCode = (id: string) => branches.find((b) => b.id === id)?.code ?? '—';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return donations
      .filter((d) => {
        if (d.archived) return false;
        if (activeBranchFilter !== 'all' && d.templeId !== activeBranchFilter) return false;
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        if (purposeFilter !== 'all' && d.purpose !== purposeFilter) return false;
        if (q) {
          return (
            d.donorAlias.toLowerCase().includes(q) ||
            d.receiptNumber.toLowerCase().includes(q) ||
            d.refId.toLowerCase().includes(q) ||
            d.purpose.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [donations, query, statusFilter, purposeFilter, activeBranchFilter]);

  const totals = useMemo(() => {
    const issued = filtered.filter((d) => d.status === 'Issued').reduce((s, d) => s + d.amount, 0);
    const draft = filtered.filter((d) => d.status === 'Draft').reduce((s, d) => s + d.amount, 0);
    const voided = filtered.filter((d) => d.status === 'Voided').reduce((s, d) => s + d.amount, 0);
    return { issued, draft, voided };
  }, [filtered]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.donorAlias.trim()) return setFormError('Donor alias is required.');
    if (!Number.isFinite(form.amount) || form.amount <= 0) {
      return setFormError('Amount must be greater than zero.');
    }
    const res = addDonation({
      templeId: form.templeId,
      donorAlias: form.donorAlias,
      contact: form.contact,
      purpose: form.purpose,
      amount: form.amount,
      paymentMethodLabel: form.paymentMethodLabel,
      date: form.date,
      linkedFestivalId: form.linkedFestivalId || undefined,
      status: form.status,
      notes: form.notes,
    });
    if (!res.ok) return setFormError(res.error ?? 'Could not save donation.');
    pushToast({
      title: `Receipt ${res.data?.receiptNumber} created`,
      description: 'Recorded in local demo ledger (no real payment processed).',
      variant: 'success',
    });
    setCreateOpen(false);
    if (res.data?.status === 'Issued') setPrinting(res.data);
  };

  const buildExportRows = () =>
    filtered.map((d) => ({
      'Reference ID': d.refId,
      'Receipt Number': d.receiptNumber,
      Temple: branchCode(d.templeId),
      'Donor Alias': d.donorAlias,
      Purpose: d.purpose,
      [`Amount (${settings.currencySymbol})`]: d.amount,
      'Payment Method': d.paymentMethodLabel,
      Date: formatDisplayDate(d.date, settings.dateFormat),
      Status: d.status,
      Notes: d.notes,
    }));

  return (
    <div>
      <PageHeader
        title="Donations & Receipts"
        description="Track fictional donation ledger entries and print demo acknowledgements. No real payments or tax exemption claims."
        badge="Demo Ledger"
        actions={
          <>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={() => exportToCSV('leo-templeconnect-donations.csv', buildExportRows())}
                  className={btnSecondaryClass}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportToExcel('leo-templeconnect-donations.xlsx', 'Donations', buildExportRows())}
                  className={btnSecondaryClass}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
              </>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setForm({
                    templeId: activeBranchFilter !== 'all' ? activeBranchFilter : branches[0]?.id ?? '',
                    donorAlias: '',
                    contact: '',
                    purpose: 'Annadanam',
                    amount: 1001,
                    paymentMethodLabel: 'UPI (Demo)',
                    date: new Date().toISOString().slice(0, 10),
                    linkedFestivalId: '',
                    status: 'Issued',
                    notes: '',
                  });
                  setCreateOpen(true);
                }}
                className={btnPrimaryClass}
              >
                <Plus className="h-3.5 w-3.5" /> Record Donation
              </button>
            )}
          </>
        }
      />

      {/* Summary Strip */}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Issued Receipts (Filtered)</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatINR(totals.issued, settings.currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Draft / Pending Verification</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 dark:text-amber-400">
            {formatINR(totals.draft, settings.currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Voided Entries (Audit Retained)</div>
          <div className="mt-1 font-mono text-xl font-bold text-rose-700 dark:text-rose-400">
            {formatINR(totals.voided, settings.currencySymbol)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#E5D9C8] bg-[#FDFBF7] p-3.5 dark:border-[#342925] dark:bg-[#1E1715]">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A776C]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search donor, receipt #, ref ID..."
            className={cn(inputClass, 'pl-8 py-1.5 text-xs')}
          />
        </div>
        <select
          value={purposeFilter}
          onChange={(e) => setPurposeFilter(e.target.value)}
          aria-label="Filter by purpose"
          className={cn(inputClass, 'w-auto py-1.5 text-xs')}
        >
          <option value="all">All Purposes</option>
          {DONATION_PURPOSES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className={cn(inputClass, 'w-auto py-1.5 text-xs')}
        >
          <option value="all">All Statuses</option>
          <option value="Issued">Issued</option>
          <option value="Draft">Draft</option>
          <option value="Voided">Voided</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="h-5 w-5" />}
          title="No donations match your filters"
          description="Record a new demo donation or clear your active search filters."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5D9C8] bg-[#FAF6EF] text-[10px] font-semibold tracking-wider text-[#6E5C52] uppercase dark:border-[#342925] dark:bg-[#191311] dark:text-[#B5A398]">
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Donor Alias</th>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3">Method Label</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EAE0] dark:divide-[#2D231F]">
                {filtered.map((d) => (
                  <tr key={d.id} className="transition hover:bg-[#FDFBF7] dark:hover:bg-[#251D1A]">
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#6B1D2C] dark:text-[#FCD9A5] whitespace-nowrap">
                      {d.receiptNumber}
                      <div className="text-[10px] font-normal text-[#8A776C]">{d.refId} · {branchCode(d.templeId)}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#241A16] dark:text-[#F4ECE4]">
                      {d.donorAlias}
                    </td>
                    <td className="px-4 py-3 text-[#4A3B32] dark:text-[#D9CCC2]">{d.purpose}</td>
                    <td className="px-4 py-3 text-[#6E5C52] dark:text-[#B5A398] whitespace-nowrap">{d.paymentMethodLabel}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#6E5C52] dark:text-[#B5A398]">
                      {formatDisplayDate(d.date, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#241A16] dark:text-[#F4ECE4]">
                      {formatINR(d.amount, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setViewing(d)} title="View details" className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0]">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => setPrinting(d)} title="Print demo receipt" className="rounded p-1.5 text-[#6B1D2C] hover:bg-[#FDF2F4] dark:text-[#FCD9A5]">
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {canApprove && d.status === 'Draft' && (
                          <button
                            type="button"
                            onClick={() => {
                              transitionDonationStatus(d.id, 'Issued');
                              pushToast({ title: `Receipt ${d.receiptNumber} issued`, variant: 'success' });
                            }}
                            title="Issue receipt"
                            className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canApprove && d.status !== 'Voided' && (
                          <button
                            type="button"
                            onClick={() => setConfirmVoid(d)}
                            title="Void receipt"
                            className="rounded p-1.5 text-rose-700 hover:bg-rose-50"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Donation Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Demo Donation"
        subtitle="Creates a local acknowledgement entry. No real payment or tax exemption claim is made."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" form="donation-form" className={btnPrimaryClass}>Save & Preview Receipt</button>
          </>
        }
      >
        <form id="donation-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{formError}</div>}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Temple Branch" required />
              <select value={form.templeId} onChange={(e) => setForm({ ...form, templeId: e.target.value })} className={inputClass}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel label="Date" required />
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} required />
            </div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Donor Alias (Fictional)" required />
              <input type="text" value={form.donorAlias} onChange={(e) => setForm({ ...form, donorAlias: e.target.value })} placeholder="e.g., Anonymous Devotee / S. Rao" className={inputClass} required />
            </div>
            <div>
              <FieldLabel label="Contact" hint="Optional" />
              <input type="text" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="+91 98400 00000" className={inputClass} />
            </div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div>
              <FieldLabel label="Purpose" required />
              <select value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value as DonationPurpose })} className={inputClass}>
                {DONATION_PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel label={`Amount (${settings.currencySymbol})`} required />
              <input type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className={inputClass} required />
            </div>
            <div>
              <FieldLabel label="Method Label" required />
              <select value={form.paymentMethodLabel} onChange={(e) => setForm({ ...form, paymentMethodLabel: e.target.value as PaymentMethodLabel })} className={inputClass}>
                {PAYMENT_METHODS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
              </select>
            </div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Link to Festival" hint="Optional" />
              <select value={form.linkedFestivalId} onChange={(e) => setForm({ ...form, linkedFestivalId: e.target.value })} className={inputClass}>
                <option value="">None</option>
                {festivals.filter((f) => !f.archived).map((f) => (
                  <option key={f.id} value={f.id}>{f.refId} — {f.name}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel label="Initial Status" />
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as DonationStatus })} className={inputClass}>
                <option value="Issued">Issued</option>
                <option value="Draft">Draft (Pending Verification)</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel label="Notes" />
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputClass} placeholder="Optional demo remark" />
          </div>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.receiptNumber ?? ''}
        subtitle={viewing ? `${viewing.refId} · ${viewing.donorAlias}` : ''}
        footer={
          viewing && (
            <button type="button" onClick={() => setPrinting(viewing)} className={btnPrimaryClass}>
              <Printer className="h-3.5 w-3.5" /> Print Demo Receipt
            </button>
          )
        }
      >
        {viewing && (
          <div className="space-y-4 text-xs">
            <StatusBadge status={viewing.status} />
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5D9C8] bg-[#FAF6EF] p-3.5 dark:border-[#342925] dark:bg-[#241C19]">
              <div><div className="text-[10px] text-[#8A776C] uppercase">Purpose</div><div className="mt-0.5 font-semibold">{viewing.purpose}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Amount</div><div className="mt-0.5 font-mono font-bold text-[#6B1D2C] dark:text-[#FCD9A5]">{formatINR(viewing.amount)}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Method</div><div className="mt-0.5 font-semibold">{viewing.paymentMethodLabel}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Date</div><div className="mt-0.5 font-semibold">{formatDisplayDate(viewing.date, settings.dateFormat)}</div></div>
            </div>
            {viewing.notes && <p className="rounded-lg border border-dashed border-[#D9CBB8] p-3 text-[#6E5C52]">{viewing.notes}</p>}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!confirmVoid}
        title="Void Receipt"
        message={`Void receipt ${confirmVoid?.receiptNumber} (${formatINR(confirmVoid?.amount ?? 0)})? The record stays in the audit ledger and is excluded from issued totals.`}
        confirmLabel="Void Receipt"
        destructive
        onCancel={() => setConfirmVoid(null)}
        onConfirm={() => {
          if (confirmVoid) {
            transitionDonationStatus(confirmVoid.id, 'Voided');
            pushToast({ title: `Receipt ${confirmVoid.receiptNumber} voided`, variant: 'info' });
          }
          setConfirmVoid(null);
        }}
      />

      <PrintableReceiptModal
        donation={printing}
        linkedBooking={printing?.linkedBookingId ? bookings.find((b) => b.id === printing.linkedBookingId) : undefined}
        branch={branches.find((b) => b.id === printing?.templeId)}
        settings={settings}
        onClose={() => setPrinting(null)}
      />
    </div>
  );
};
