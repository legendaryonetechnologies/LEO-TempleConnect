import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  FileSpreadsheet,
  ArrowDownUp,
  IndianRupee,
  PackageCheck,
  History,
} from 'lucide-react';
import { useTempleStore } from '../store/useTempleStore';
import { SUPPLY_CATEGORIES, SUPPLY_PAYMENT_STATUSES } from '../lib/constants';
import { canPerform, cn, formatDisplayDate, formatINR } from '../lib/utils';
import { exportToCSV, exportToExcel } from '../lib/export';
import { SupplyCategory, SupplyItem, SupplyMovement, SupplyPaymentStatus } from '../types';
import {
  PageHeader,
  StatusBadge,
  Modal,
  Drawer,
  EmptyState,
  FieldLabel,
  inputClass,
  btnPrimaryClass,
  btnSecondaryClass,
} from '../components/ui';

export const SuppliesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    supplies,
    supplyMovements,
    branches,
    settings,
    activeRole,
    activeBranchFilter,
    addSupply,
    recordSupplyMovement,
    recordSupplyPayment,
    pushToast,
  } = useTempleStore();

  const canCreate = canPerform(activeRole, 'supplies', 'create');
  const canEdit = canPerform(activeRole, 'supplies', 'edit');
  const canExport = canPerform(activeRole, 'supplies', 'export');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [catFilter, setCatFilter] = useState('all');
  const [payFilter, setPayFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [movementItem, setMovementItem] = useState<SupplyItem | null>(null);
  const [paymentItem, setPaymentItem] = useState<SupplyItem | null>(null);
  const [ledgerItem, setLedgerItem] = useState<SupplyItem | null>(null);

  const [movType, setMovType] = useState<SupplyMovement['type']>('Issue');
  const [movQty, setMovQty] = useState(1);
  const [movRef, setMovRef] = useState('');
  const [movNote, setMovNote] = useState('');
  const [payAmt, setPayAmt] = useState(0);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    templeId: activeBranchFilter !== 'all' ? activeBranchFilter : branches[0]?.id ?? '',
    item: '',
    unit: 'Kg',
    stock: 10,
    reorderLevel: 5,
    issuedQty: 0,
    unitRate: 100,
    supplier: '',
    expenseLabel: '',
    expenseAmount: 1000,
    paidAmount: 0,
    category: 'Pooja Materials' as SupplyCategory,
    paymentStatus: 'Pending' as SupplyPaymentStatus,
  });

  const branchCode = (id: string) => branches.find((b) => b.id === id)?.code ?? '—';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return supplies
      .filter((s) => {
        if (s.archived) return false;
        if (activeBranchFilter !== 'all' && s.templeId !== activeBranchFilter) return false;
        if (catFilter !== 'all' && s.category !== catFilter) return false;
        if (payFilter !== 'all' && s.paymentStatus !== payFilter) return false;
        if (q) {
          return (
            s.item.toLowerCase().includes(q) ||
            s.refId.toLowerCase().includes(q) ||
            s.supplier.toLowerCase().includes(q) ||
            s.expenseLabel.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.stock - b.stock);
  }, [supplies, query, catFilter, payFilter, activeBranchFilter]);

  const totals = useMemo(() => {
    const totalExpense = filtered.reduce((s, x) => s + x.expenseAmount, 0);
    const totalPaid = filtered.reduce((s, x) => s + x.paidAmount, 0);
    const lowStock = filtered.filter((x) => x.status === 'Low Stock' || x.status === 'Out of Stock').length;
    return { totalExpense, totalPaid, pending: Math.max(0, totalExpense - totalPaid), lowStock };
  }, [filtered]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.item.trim() || !form.supplier.trim()) {
      return setFormError('Item name and supplier are required.');
    }
    const res = addSupply(form);
    if (!res.ok) return setFormError(res.error ?? 'Could not add supply.');
    pushToast({ title: `Supply item "${form.item}" added`, variant: 'success' });
    setCreateOpen(false);
  };

  const buildExportRows = () =>
    filtered.map((s) => ({
      'Reference ID': s.refId,
      Temple: branchCode(s.templeId),
      Item: s.item,
      Stock: `${s.stock} ${s.unit}`,
      'Issued Qty': s.issuedQty,
      Supplier: s.supplier,
      Expense: s.expenseAmount,
      Paid: s.paidAmount,
      Category: s.category,
      'Payment Status': s.paymentStatus,
      'Stock Status': s.status,
    }));

  const movementsForLedger = ledgerItem
    ? supplyMovements.filter((m) => m.supplyId === ledgerItem.id)
    : [];

  return (
    <div>
      <PageHeader
        title="Supplies & Accounts"
        description="Stock ledger with append-only issue/receipt movements, reorder alerts, and vendor expense tracking."
        badge={`${totals.lowStock} alerts`}
        actions={
          <>
            {canExport && (
              <>
                <button type="button" onClick={() => exportToCSV('leo-templeconnect-supplies.csv', buildExportRows())} className={btnSecondaryClass}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button type="button" onClick={() => exportToExcel('leo-templeconnect-supplies.xlsx', 'Supplies', buildExportRows())} className={btnSecondaryClass}>
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
              </>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setCreateOpen(true);
                }}
                className={btnPrimaryClass}
              >
                <Plus className="h-3.5 w-3.5" /> Add Supply
              </button>
            )}
          </>
        }
      />

      {/* Summary Strip */}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Total Expenses (Filtered)</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#241A16] dark:text-[#F4ECE4]">
            {formatINR(totals.totalExpense, settings.currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Pending Payable</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 dark:text-amber-400">
            {formatINR(totals.pending, settings.currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5D9C8] bg-white p-4 dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="text-[11px] font-medium text-[#6E5C52] dark:text-[#B5A398]">Low / Out of Stock Items</div>
          <div className="mt-1 font-mono text-xl font-bold text-rose-700 dark:text-rose-400">{totals.lowStock}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#E5D9C8] bg-[#FDFBF7] p-3.5 dark:border-[#342925] dark:bg-[#1E1715]">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A776C]" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search item, supplier, invoice..." className={cn(inputClass, 'pl-8 py-1.5 text-xs')} />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={cn(inputClass, 'w-auto py-1.5 text-xs')}>
          <option value="all">All Categories</option>
          {SUPPLY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={payFilter} onChange={(e) => setPayFilter(e.target.value)} className={cn(inputClass, 'w-auto py-1.5 text-xs')}>
          <option value="all">All Payment Statuses</option>
          {SUPPLY_PAYMENT_STATUSES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<PackageCheck className="h-5 w-5" />} title="No supply items found" description="Add stock items or clear your filters." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5D9C8] bg-[#FAF6EF] text-[10px] font-semibold tracking-wider text-[#6E5C52] uppercase dark:border-[#342925] dark:bg-[#191311] dark:text-[#B5A398]">
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Item & Category</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Issued</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3 text-right">Expense</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Stock Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EAE0] dark:divide-[#2D231F]">
                {filtered.map((s) => (
                  <tr key={s.id} className="transition hover:bg-[#FDFBF7] dark:hover:bg-[#251D1A]">
                    <td className="px-4 py-3 font-mono text-[11px] text-[#6E5C52] whitespace-nowrap">
                      {s.refId}
                      <div className="text-[10px] text-[#9B897E]">{branchCode(s.templeId)}</div>
                    </td>
                    <td className="px-4 py-3 min-w-[200px]">
                      <div className="font-semibold text-[#241A16] dark:text-[#F4ECE4]">{s.item}</div>
                      <div className="text-[10px] text-[#8A776C]">{s.category} · {s.expenseLabel}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      {s.stock} <span className="font-normal text-[#8A776C]">{s.unit}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#6E5C52]">{s.issuedQty}</td>
                    <td className="px-4 py-3 text-[#4A3B32] dark:text-[#D9CCC2]">{s.supplier}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#6B1D2C] dark:text-[#FCD9A5]">
                      {formatINR(s.expenseAmount, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={s.paymentStatus} /></td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setLedgerItem(s)} title="View stock ledger" className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0]">
                          <History className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setMovType('Issue');
                              setMovQty(1);
                              setMovRef('');
                              setMovNote('');
                              setMovementItem(s);
                            }}
                            title="Issue or receive stock"
                            className="rounded p-1.5 text-[#9A3412] hover:bg-[#FFF8ED]"
                          >
                            <ArrowDownUp className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canEdit && s.paidAmount < s.expenseAmount && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayAmt(s.expenseAmount - s.paidAmount);
                              setPaymentItem(s);
                            }}
                            title="Record vendor payment"
                            className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50"
                          >
                            <IndianRupee className="h-3.5 w-3.5" />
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

      {/* Add Supply Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Supply Item & Expense"
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" form="supply-form" className={btnPrimaryClass}>Add Supply</button>
          </>
        }
      >
        <form id="supply-form" onSubmit={handleCreate} className="space-y-4">
          {formError && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{formError}</div>}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div><FieldLabel label="Temple Branch" required /><select value={form.templeId} onChange={(e) => setForm({ ...form, templeId: e.target.value })} className={inputClass}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
            <div><FieldLabel label="Category" required /><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SupplyCategory })} className={inputClass}>{SUPPLY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div><FieldLabel label="Item Name" required /><input type="text" value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} className={inputClass} required /></div>
            <div><FieldLabel label="Supplier" required /><input type="text" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} className={inputClass} required /></div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div><FieldLabel label="Opening Stock" required /><input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className={inputClass} required /></div>
            <div><FieldLabel label="Unit" required /><input type="text" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputClass} required /></div>
            <div><FieldLabel label="Reorder Level" /><input type="number" min={0} value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: Number(e.target.value) })} className={inputClass} /></div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div><FieldLabel label="Invoice / Ref Label" /><input type="text" value={form.expenseLabel} onChange={(e) => setForm({ ...form, expenseLabel: e.target.value })} placeholder="INV-DEMO-01" className={inputClass} /></div>
            <div><FieldLabel label={`Expense (${settings.currencySymbol})`} required /><input type="number" min={0} value={form.expenseAmount} onChange={(e) => setForm({ ...form, expenseAmount: Number(e.target.value) })} className={inputClass} required /></div>
            <div><FieldLabel label="Payment Status" /><select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value as SupplyPaymentStatus })} className={inputClass}>{SUPPLY_PAYMENT_STATUSES.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={!!movementItem}
        onClose={() => setMovementItem(null)}
        title={`Stock Movement — ${movementItem?.item}`}
        subtitle={`Current stock: ${movementItem?.stock} ${movementItem?.unit}. Logged to append-only ledger.`}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setMovementItem(null)} className={btnSecondaryClass}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (!movementItem) return;
                const res = recordSupplyMovement({
                  supplyId: movementItem.id,
                  type: movType,
                  quantity: movQty,
                  reference: movRef,
                  note: movNote,
                });
                if (!res.ok) {
                  pushToast({ title: res.error ?? 'Movement blocked', variant: 'error' });
                  return;
                }
                pushToast({ title: `Stock ${movType.toLowerCase()} recorded`, variant: 'success' });
                setMovementItem(null);
              }}
              className={btnPrimaryClass}
            >
              Record Movement
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <FieldLabel label="Movement Type" />
            <select value={movType} onChange={(e) => setMovType(e.target.value as SupplyMovement['type'])} className={inputClass}>
              <option value="Issue">Issue (Deduct Stock)</option>
              <option value="Receipt">Receipt (Add Stock)</option>
              <option value="Return">Return (Add Stock)</option>
            </select>
          </div>
          <div>
            <FieldLabel label={`Quantity (${movementItem?.unit ?? ''})`} />
            <input type="number" min={1} value={movQty} onChange={(e) => setMovQty(Number(e.target.value))} className={inputClass} />
          </div>
          <div>
            <FieldLabel label="Reference / Purpose" />
            <input type="text" value={movRef} onChange={(e) => setMovRef(e.target.value)} placeholder="e.g., FST-2026-0001" className={inputClass} />
          </div>
          <div>
            <FieldLabel label="Note" />
            <input type="text" value={movNote} onChange={(e) => setMovNote(e.target.value)} placeholder="Optional remark" className={inputClass} />
          </div>
        </div>
      </Modal>

      {/* Vendor Payment Modal */}
      <Modal
        open={!!paymentItem}
        onClose={() => setPaymentItem(null)}
        title={`Record Vendor Payment (Demo)`}
        subtitle={`${paymentItem?.item} · Remaining: ${formatINR((paymentItem?.expenseAmount ?? 0) - (paymentItem?.paidAmount ?? 0))}`}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setPaymentItem(null)} className={btnSecondaryClass}>Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (!paymentItem) return;
                const res = recordSupplyPayment(paymentItem.id, payAmt);
                if (!res.ok) return pushToast({ title: res.error ?? 'Error', variant: 'error' });
                pushToast({ title: 'Vendor payment recorded (demo)', variant: 'success' });
                setPaymentItem(null);
              }}
              className={btnPrimaryClass}
            >
              Save Payment
            </button>
          </>
        }
      >
        <div>
          <FieldLabel label={`Payment Amount (${settings.currencySymbol})`} />
          <input type="number" min={1} value={payAmt} onChange={(e) => setPayAmt(Number(e.target.value))} className={inputClass} />
        </div>
      </Modal>

      {/* Ledger Drawer */}
      <Drawer
        open={!!ledgerItem}
        onClose={() => setLedgerItem(null)}
        title={`Stock Ledger — ${ledgerItem?.item ?? ''}`}
        subtitle={ledgerItem ? `${ledgerItem.refId} · Current Stock: ${ledgerItem.stock} ${ledgerItem.unit}` : ''}
      >
        {movementsForLedger.length === 0 ? (
          <p className="text-xs text-[#8A776C]">No movement history recorded yet.</p>
        ) : (
          <ul className="space-y-2.5 text-xs">
            {movementsForLedger.map((m) => (
              <li key={m.id} className="rounded-lg border border-[#EAE1D5] bg-white p-3 dark:border-[#342925] dark:bg-[#1A1412]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#6B1D2C] dark:text-[#FCD9A5]">{m.type} · {m.quantity} {ledgerItem?.unit}</span>
                  <span className="text-[11px] text-[#8A776C]">{formatDisplayDate(m.date, settings.dateFormat)}</span>
                </div>
                <div className="mt-1 text-[11px] text-[#6E5C52] dark:text-[#B5A398]">{m.note || '—'} · Ref: {m.reference}</div>
                <div className="mt-0.5 text-[10px] text-[#9B897E]">By {m.actor}</div>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  );
};
