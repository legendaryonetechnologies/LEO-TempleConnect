import React, { useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  FileSpreadsheet,
  Archive,
  RotateCcw,
  Copy,
  Edit3,
  Eye,
  Clock,
  BookOpenCheck,
  LayoutGrid,
  List,
  CalendarPlus,
} from 'lucide-react';
import { useTempleStore } from '../store/useTempleStore';
import { SERVICE_CATEGORIES } from '../lib/constants';
import { canPerform, formatDisplayDate, formatINR, cn } from '../lib/utils';
import { exportToCSV, exportToExcel } from '../lib/export';
import { ServiceCategory, ServiceItem } from '../types';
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

interface FormState {
  templeId: string;
  name: string;
  category: ServiceCategory;
  description: string;
  timing: string;
  durationMinutes: number;
  slotCapacity: number;
  suggestedAmount: number;
  active: boolean;
}

export const ServicesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    services,
    bookings,
    branches,
    settings,
    activeRole,
    activeBranchFilter,
    activityLog,
    addService,
    updateService,
    toggleArchiveService,
    duplicateService,
    pushToast,
  } = useTempleStore();

  const canCreate = canPerform(activeRole, 'services', 'create');
  const canEdit = canPerform(activeRole, 'services', 'edit');
  const canArchive = canPerform(activeRole, 'services', 'archive');
  const canExport = canPerform(activeRole, 'services', 'export');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('active');
  const [sortBy, setSortBy] = useState<'name' | 'amount' | 'capacity' | 'updated'>('updated');
  const [viewMode, setViewMode] = useState<'table' | 'timetable'>('table');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [viewing, setViewing] = useState<ServiceItem | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<ServiceItem | null>(null);
  const [formError, setFormError] = useState('');

  const defaultBranch = activeBranchFilter !== 'all' ? activeBranchFilter : branches[0]?.id ?? '';
  const [form, setForm] = useState<FormState>({
    templeId: defaultBranch,
    name: '',
    category: 'Archana',
    description: '',
    timing: '07:00 AM – 08:00 AM',
    durationMinutes: 60,
    slotCapacity: 20,
    suggestedAmount: 250,
    active: true,
  });

  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? 'Unknown Temple';
  const branchCode = (id: string) => branches.find((b) => b.id === id)?.code ?? '—';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services
      .filter((s) => {
        if (activeBranchFilter !== 'all' && s.templeId !== activeBranchFilter) return false;
        if (statusFilter === 'archived') return s.archived;
        if (s.archived) return false;
        if (statusFilter === 'active' && !s.active) return false;
        if (statusFilter === 'inactive' && s.active) return false;
        if (catFilter !== 'all' && s.category !== catFilter) return false;
        if (q) {
          return (
            s.name.toLowerCase().includes(q) ||
            s.refId.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.timing.toLowerCase().includes(q) ||
            branchName(s.templeId).toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'amount') return b.suggestedAmount - a.suggestedAmount;
        if (sortBy === 'capacity') return b.slotCapacity - a.slotCapacity;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [services, query, catFilter, statusFilter, sortBy, activeBranchFilter, branches]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setForm({
      templeId: activeBranchFilter !== 'all' ? activeBranchFilter : branches[0]?.id ?? '',
      name: '',
      category: 'Archana',
      description: '',
      timing: '07:00 AM – 08:00 AM',
      durationMinutes: 60,
      slotCapacity: 20,
      suggestedAmount: 250,
      active: true,
    });
    setFormOpen(true);
  };

  const openEdit = (item: ServiceItem) => {
    setEditing(item);
    setFormError('');
    setForm({
      templeId: item.templeId,
      name: item.name,
      category: item.category,
      description: item.description,
      timing: item.timing,
      durationMinutes: item.durationMinutes,
      slotCapacity: item.slotCapacity,
      suggestedAmount: item.suggestedAmount,
      active: item.active,
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError('Service name is required.');
    if (!form.timing.trim()) return setFormError('Timing slot is required.');
    if (form.slotCapacity < 1) return setFormError('Slot capacity must be at least 1.');
    if (form.suggestedAmount < 0) return setFormError('Suggested amount cannot be negative.');

    const res = editing ? updateService(editing.id, form) : addService(form);
    if (!res.ok) {
      setFormError(res.error ?? 'Could not save service.');
      return;
    }
    pushToast({
      title: editing ? 'Service updated' : 'Service created',
      description: `${form.name} saved to directory.`,
      variant: 'success',
    });
    setFormOpen(false);
  };

  const buildExportRows = () =>
    filtered.map((s) => ({
      'Reference ID': s.refId,
      Temple: branchName(s.templeId),
      'Service Name': s.name,
      Category: s.category,
      Description: s.description,
      Timing: s.timing,
      'Duration (min)': s.durationMinutes,
      'Slot Capacity': s.slotCapacity,
      [`Suggested Amount (${settings.currencySymbol})`]: s.suggestedAmount,
      Status: s.archived ? 'Archived' : s.active ? 'Active' : 'Inactive',
      'Last Updated': formatDisplayDate(s.updatedAt, settings.dateFormat),
    }));

  const linkedBookingsForView = viewing
    ? bookings.filter((b) => b.serviceId === viewing.id && !b.archived)
    : [];
  const logsForView = viewing
    ? activityLog.filter((l) => l.entityId === viewing.id)
    : [];

  return (
    <div>
      <PageHeader
        title="Temple & Service Directory"
        description="Manage pooja catalogues, timings, slot capacities, and suggested amounts. No outcome guarantees are implied."
        badge={`${filtered.length} services`}
        actions={
          <>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={() => exportToCSV('leo-templeconnect-services.csv', buildExportRows())}
                  className={btnSecondaryClass}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportToExcel('leo-templeconnect-services.xlsx', 'Services', buildExportRows())}
                  className={btnSecondaryClass}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </button>
              </>
            )}
            {canCreate && (
              <button type="button" onClick={openCreate} className={btnPrimaryClass}>
                <Plus className="h-3.5 w-3.5" /> Add Service
              </button>
            )}
          </>
        }
      />

      {/* Filters & Controls */}
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#E5D9C8] bg-[#FDFBF7] p-3.5 dark:border-[#342925] dark:bg-[#1E1715] md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A776C]" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Search service, ref ID, timing..."
              className={cn(inputClass, 'pl-8 py-1.5 text-xs')}
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => { setCatFilter(e.target.value); setPage(1); }}
            aria-label="Filter by category"
            className={cn(inputClass, 'w-auto py-1.5 text-xs')}
          >
            <option value="all">All Categories</option>
            {SERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            aria-label="Filter by status"
            className={cn(inputClass, 'w-auto py-1.5 text-xs')}
          >
            <option value="all">All Active/Inactive</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort services"
            className={cn(inputClass, 'w-auto py-1.5 text-xs')}
          >
            <option value="updated">Sort: Recently Updated</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="amount">Sort: Amount (High–Low)</option>
            <option value="capacity">Sort: Capacity (High–Low)</option>
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#D9CBB8] bg-white p-0.5 dark:border-[#463832] dark:bg-[#171210]">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition',
              viewMode === 'table'
                ? 'bg-[#6B1D2C] text-white'
                : 'text-[#6E5C52] hover:text-[#241A16] dark:text-[#B5A398]'
            )}
          >
            <List className="h-3.5 w-3.5" /> Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timetable')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition',
              viewMode === 'timetable'
                ? 'bg-[#6B1D2C] text-white'
                : 'text-[#6E5C52] hover:text-[#241A16] dark:text-[#B5A398]'
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Timetable
          </button>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpenCheck className="h-5 w-5" />}
          title="No services match your filters"
          description="Try clearing the search query or switch the status filter."
          action={
            <button
              type="button"
              onClick={() => { setQuery(''); setCatFilter('all'); setStatusFilter('all'); }}
              className={btnSecondaryClass}
            >
              Clear Filters
            </button>
          }
        />
      ) : viewMode === 'timetable' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between rounded-xl border border-[#E5D9C8] bg-white p-4 shadow-xs transition hover:border-[#D97706]/60 dark:border-[#342925] dark:bg-[#1E1715]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-[#8A776C]">{s.refId}</span>
                  <StatusBadge status={s.archived ? 'Archived' : s.active ? 'Active' : 'Inactive'} />
                </div>
                <h3 className="mt-1.5 font-serif text-base font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                  {s.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#9A3412] dark:text-[#FCD9A5]">
                  {branchCode(s.templeId)} · {s.category}
                </p>
                <p className="mt-2 line-clamp-2 text-xs text-[#6E5C52] dark:text-[#B5A398]">
                  {s.description}
                </p>
              </div>
              <div className="mt-4 border-t border-[#EFE7DC] pt-3 dark:border-[#342925]">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-[#4A3B32] dark:text-[#E5D9C8]">
                    <Clock className="h-3.5 w-3.5 text-[#C2410C]" /> {s.timing}
                  </span>
                  <span className="font-mono font-bold text-[#6B1D2C] dark:text-[#FCD9A5]">
                    {formatINR(s.suggestedAmount, settings.currencySymbol)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] text-[#6E5C52] dark:text-[#B5A398]">
                    Capacity: <strong>{s.slotCapacity}</strong> / slot
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewing(s)}
                      className="rounded-md px-2 py-1 text-[11px] font-medium text-[#6B1D2C] hover:bg-[#FDF2F4] dark:text-[#FCD9A5] dark:hover:bg-[#3A251B]"
                    >
                      Details
                    </button>
                    {s.active && !s.archived && (
                      <button
                        type="button"
                        onClick={() => navigate(`/bookings?newService=${s.id}`)}
                        className="rounded-md bg-[#FFF8ED] px-2 py-1 text-[11px] font-medium text-[#9A3412] hover:bg-[#FEEED4] dark:bg-[#3A251B] dark:text-[#FCD9A5]"
                      >
                        Book Slot
                      </button>
                    )}
                  </div>
                </div>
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
                  <th className="px-4 py-3">Temple</th>
                  <th className="px-4 py-3">Service Name</th>
                  <th className="px-4 py-3">Timing</th>
                  <th className="px-4 py-3 text-right">Capacity</th>
                  <th className="px-4 py-3 text-right">Suggested</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EAE0] dark:divide-[#2D231F]">
                {paginated.map((s) => (
                  <tr key={s.id} className="transition hover:bg-[#FDFBF7] dark:hover:bg-[#251D1A]">
                    <td className="px-4 py-3 font-mono text-[11px] text-[#6E5C52] dark:text-[#B5A398] whitespace-nowrap">
                      {s.refId}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="rounded bg-[#F2EAE0] px-1.5 py-0.5 text-[10px] font-semibold text-[#4A3B32] dark:bg-[#342925] dark:text-[#E5D9C8]">
                        {branchCode(s.templeId)}
                      </span>
                    </td>
                    <td className="px-4 py-3 min-w-[200px]">
                      <button
                        type="button"
                        onClick={() => setViewing(s)}
                        className="text-left font-semibold text-[#241A16] hover:text-[#6B1D2C] hover:underline dark:text-[#F4ECE4] dark:hover:text-[#FCD9A5]"
                      >
                        {s.name}
                      </button>
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-[#8A776C]">
                        {s.category} · {s.description}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#4A3B32] dark:text-[#D9CCC2]">
                      {s.timing}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{s.slotCapacity}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#6B1D2C] dark:text-[#FCD9A5]">
                      {formatINR(s.suggestedAmount, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.archived ? 'Archived' : s.active ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#6E5C52] dark:text-[#B5A398]">
                      {formatDisplayDate(s.updatedAt, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(s)}
                          title="View details"
                          className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0] hover:text-[#241A16] dark:hover:bg-[#342925]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canEdit && !s.archived && (
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            title="Edit service"
                            className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0] hover:text-[#241A16] dark:hover:bg-[#342925]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canCreate && !s.archived && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = duplicateService(s.id);
                              if (res.ok) pushToast({ title: 'Service duplicated', variant: 'success' });
                            }}
                            title="Duplicate service"
                            className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0] hover:text-[#241A16] dark:hover:bg-[#342925]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive && (
                          <button
                            type="button"
                            onClick={() => setConfirmArchive(s)}
                            title={s.archived ? 'Restore service' : 'Archive service'}
                            className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0] hover:text-rose-700 dark:hover:bg-[#342925]"
                          >
                            {s.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className={cn(btnSecondaryClass, 'px-2.5 py-1 text-[11px]')}
              >
                Prev
              </button>
              <span className="px-1 font-medium">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className={cn(btnSecondaryClass, 'px-2.5 py-1 text-[11px]')}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Service — ${editing.refId}` : 'Add Temple Service'}
        subtitle="Configure timetable, capacity per slot, and suggested contribution amount (demo)."
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className={btnSecondaryClass}>
              Cancel
            </button>
            <button type="submit" form="service-form" className={btnPrimaryClass}>
              {editing ? 'Save Changes' : 'Create Service'}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Temple Branch" required htmlFor="srv-temple" />
              <select
                id="srv-temple"
                value={form.templeId}
                onChange={(e) => setForm({ ...form, templeId: e.target.value })}
                className={inputClass}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel label="Category" required htmlFor="srv-cat" />
              <select
                id="srv-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ServiceCategory })}
                className={inputClass}
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <FieldLabel label="Service Name" required htmlFor="srv-name" />
            <input
              id="srv-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Pradosham Abhishekam"
              className={inputClass}
              required
            />
          </div>

          <div>
            <FieldLabel label="Description" htmlFor="srv-desc" />
            <textarea
              id="srv-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ritual overview and devotee guidance (no outcome guarantees)."
              className={inputClass}
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Timing Label" required htmlFor="srv-timing" />
              <input
                id="srv-timing"
                type="text"
                value={form.timing}
                onChange={(e) => setForm({ ...form, timing: e.target.value })}
                placeholder="06:00 AM – 07:00 AM"
                className={inputClass}
                required
              />
            </div>
            <div>
              <FieldLabel label="Slot Duration (minutes)" htmlFor="srv-dur" />
              <input
                id="srv-dur"
                type="number"
                min={15}
                step={15}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Slot Capacity" required htmlFor="srv-cap" />
              <input
                id="srv-cap"
                type="number"
                min={1}
                value={form.slotCapacity}
                onChange={(e) => setForm({ ...form, slotCapacity: Number(e.target.value) })}
                className={inputClass}
                required
              />
            </div>
            <div>
              <FieldLabel label={`Suggested Amount (${settings.currencySymbol})`} required htmlFor="srv-amt" />
              <input
                id="srv-amt"
                type="number"
                min={0}
                value={form.suggestedAmount}
                onChange={(e) => setForm({ ...form, suggestedAmount: Number(e.target.value) })}
                className={inputClass}
                required
              />
            </div>
          </div>

          <label className="flex items-center gap-2 rounded-lg border border-[#E5D9C8] bg-[#FAF6EF] px-3 py-2.5 text-xs font-medium text-[#4A3B32] dark:border-[#3A2E29] dark:bg-[#241C19] dark:text-[#E5D9C8]">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 rounded accent-[#6B1D2C]"
            />
            Active in booking timetable
          </label>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.name ?? ''}
        subtitle={viewing ? `${viewing.refId} · ${branchName(viewing.templeId)}` : ''}
        footer={
          viewing && (
            <>
              {viewing.active && !viewing.archived && (
                <button
                  type="button"
                  onClick={() => {
                    const id = viewing.id;
                    setViewing(null);
                    navigate(`/bookings?newService=${id}`);
                  }}
                  className={btnPrimaryClass}
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> New Booking
                </button>
              )}
              {canEdit && !viewing.archived && (
                <button
                  type="button"
                  onClick={() => {
                    const item = viewing;
                    setViewing(null);
                    openEdit(item);
                  }}
                  className={btnSecondaryClass}
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              )}
            </>
          )
        }
      >
        {viewing && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center gap-2">
              <StatusBadge status={viewing.archived ? 'Archived' : viewing.active ? 'Active' : 'Inactive'} />
              <span className="rounded-full bg-[#F2EAE0] px-2.5 py-0.5 font-medium text-[#4A3B32] dark:bg-[#342925] dark:text-[#E5D9C8]">
                {viewing.category}
              </span>
            </div>

            <p className="leading-relaxed text-[#4A3B32] dark:text-[#D9CCC2]">{viewing.description}</p>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5D9C8] bg-[#FAF6EF] p-3.5 dark:border-[#342925] dark:bg-[#241C19]">
              <div>
                <div className="text-[10px] text-[#8A776C] uppercase">Timing</div>
                <div className="mt-0.5 font-semibold">{viewing.timing}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8A776C] uppercase">Duration</div>
                <div className="mt-0.5 font-semibold">{viewing.durationMinutes} min</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8A776C] uppercase">Slot Capacity</div>
                <div className="mt-0.5 font-semibold">{viewing.slotCapacity} devotees</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8A776C] uppercase">Suggested Amount</div>
                <div className="mt-0.5 font-mono font-bold text-[#6B1D2C] dark:text-[#FCD9A5]">
                  {formatINR(viewing.suggestedAmount, settings.currencySymbol)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                Linked Bookings ({linkedBookingsForView.length})
              </h4>
              {linkedBookingsForView.length === 0 ? (
                <p className="text-[#8A776C]">No bookings recorded yet for this service.</p>
              ) : (
                <ul className="space-y-1.5">
                  {linkedBookingsForView.slice(0, 6).map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center justify-between rounded-lg border border-[#EAE1D5] bg-white px-3 py-2 dark:border-[#342925] dark:bg-[#1A1412]"
                    >
                      <div>
                        <div className="font-medium">{b.devoteeAlias}</div>
                        <div className="text-[11px] text-[#8A776C]">{b.refId} · {b.participants} pax</div>
                      </div>
                      <StatusBadge status={b.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                Activity History
              </h4>
              {logsForView.length === 0 ? (
                <p className="text-[#8A776C]">No recent changes logged.</p>
              ) : (
                <ul className="space-y-2 border-l-2 border-[#E5D9C8] pl-3 dark:border-[#3A2E29]">
                  {logsForView.map((l) => (
                    <li key={l.id}>
                      <div className="font-medium">{l.action} — {l.actor}</div>
                      <div className="text-[11px] text-[#6E5C52] dark:text-[#B5A398]">{l.summary}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!confirmArchive}
        title={confirmArchive?.archived ? 'Restore Service' : 'Archive Service'}
        message={
          confirmArchive?.archived
            ? `Restore "${confirmArchive.name}" back to the active service directory?`
            : `Archive "${confirmArchive?.name}"? Existing bookings referencing this service will keep their historical snapshots.`
        }
        confirmLabel={confirmArchive?.archived ? 'Restore' : 'Archive'}
        destructive={!confirmArchive?.archived}
        onCancel={() => setConfirmArchive(null)}
        onConfirm={() => {
          if (confirmArchive) {
            toggleArchiveService(confirmArchive.id, !confirmArchive.archived);
            pushToast({
              title: confirmArchive.archived ? 'Service restored' : 'Service archived',
              variant: 'success',
            });
          }
          setConfirmArchive(null);
        }}
      />
    </div>
  );
};
