import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  AlertTriangle,
  Users,
  CheckCircle2,
  CalendarClock,
} from 'lucide-react';
import { useTempleStore } from '../store/useTempleStore';
import { SCHEDULE_STATUSES, STAFF_ROLES } from '../lib/constants';
import { findScheduleConflicts } from '../lib/calculations';
import { canPerform, cn, formatDisplayDateTime, formatTimeOnly } from '../lib/utils';
import { exportToCSV } from '../lib/export';
import { StaffSchedule } from '../types';
import {
  PageHeader,
  StatusBadge,
  Modal,
  EmptyState,
  FieldLabel,
  inputClass,
  btnPrimaryClass,
  btnSecondaryClass,
} from '../components/ui';

export const SchedulesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    schedules,
    staff,
    branches,
    bookings,
    festivals,
    settings,
    activeRole,
    activeBranchFilter,
    addSchedule,
    updateSchedule,
    pushToast,
  } = useTempleStore();

  const canCreate = canPerform(activeRole, 'schedules', 'create');
  const canEdit = canPerform(activeRole, 'schedules', 'edit');
  const canExport = canPerform(activeRole, 'schedules', 'export');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const defaultTime = (offsetHours = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(8 + offsetHours, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  };

  const [form, setForm] = useState({
    staffId: staff[0]?.id ?? '',
    assignment: '',
    startAt: defaultTime(0),
    endAt: defaultTime(1),
    linkedBookingId: '',
    linkedFestivalId: '',
    status: 'Scheduled' as StaffSchedule['status'],
    notes: '',
  });

  const liveConflicts = useMemo(() => {
    if (!form.staffId || !form.startAt || !form.endAt) return [];
    return findScheduleConflicts({
      staffId: form.staffId,
      startAt: form.startAt,
      endAt: form.endAt,
      schedules,
    });
  }, [form.staffId, form.startAt, form.endAt, schedules]);

  const branchCode = (id: string) => branches.find((b) => b.id === id)?.code ?? '—';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schedules
      .filter((s) => {
        if (s.archived) return false;
        if (activeBranchFilter !== 'all' && s.templeId !== activeBranchFilter) return false;
        if (roleFilter !== 'all' && s.role !== roleFilter) return false;
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (q) {
          return (
            s.personAlias.toLowerCase().includes(q) ||
            s.assignment.toLowerCase().includes(q) ||
            s.refId.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  }, [schedules, query, roleFilter, statusFilter, activeBranchFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const member = staff.find((m) => m.id === form.staffId);
    const res = addSchedule({
      templeId: member?.templeId ?? branches[0]?.id ?? '',
      staffId: form.staffId,
      assignment: form.assignment,
      startAt: form.startAt,
      endAt: form.endAt,
      linkedBookingId: form.linkedBookingId || undefined,
      linkedFestivalId: form.linkedFestivalId || undefined,
      status: form.status,
      notes: form.notes,
    });
    if (!res.ok) return setFormError(res.error ?? 'Could not create schedule.');
    pushToast({
      title: 'Assignment scheduled',
      description: `${member?.alias} assigned with no conflicts.`,
      variant: 'success',
    });
    setCreateOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Priest & Volunteer Schedule"
        description="Coordinate priests, musicians, cooks, and volunteers with automatic overlap conflict detection."
        badge={`${filtered.length} shifts`}
        actions={
          <>
            {canExport && (
              <button
                type="button"
                onClick={() =>
                  exportToCSV(
                    'leo-templeconnect-schedules.csv',
                    filtered.map((s) => ({
                      'Reference ID': s.refId,
                      Temple: branchCode(s.templeId),
                      Person: s.personAlias,
                      Role: s.role,
                      Assignment: s.assignment,
                      Start: formatDisplayDateTime(s.startAt, settings.dateFormat),
                      End: formatTimeOnly(s.endAt),
                      Status: s.status,
                    }))
                  )
                }
                className={btnSecondaryClass}
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setForm({
                    staffId: staff[0]?.id ?? '',
                    assignment: '',
                    startAt: defaultTime(0),
                    endAt: defaultTime(1),
                    linkedBookingId: '',
                    linkedFestivalId: '',
                    status: 'Scheduled',
                    notes: '',
                  });
                  setCreateOpen(true);
                }}
                className={btnPrimaryClass}
              >
                <Plus className="h-3.5 w-3.5" /> Assign Shift
              </button>
            )}
          </>
        }
      />

      {/* Active Staff Roster Strip */}
      <div className="mb-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {staff.slice(0, 4).map((m) => {
          const count = schedules.filter((s) => !s.archived && s.staffId === m.id && s.status !== 'Cancelled').length;
          return (
            <div key={m.id} className="rounded-xl border border-[#E5D9C8] bg-white px-3.5 py-3 dark:border-[#342925] dark:bg-[#1E1715]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#241A16] dark:text-[#F4ECE4] truncate">{m.alias}</span>
                <span className="rounded-full bg-[#FEEED4] px-2 py-0.5 text-[10px] font-semibold text-[#9A3412]">{count} shifts</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#6E5C52] dark:text-[#B5A398]">
                {m.role} · {branchCode(m.templeId)}
              </div>
              <div className="mt-1 text-[10px] text-[#8A776C]">{m.availability}</div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#E5D9C8] bg-[#FDFBF7] p-3.5 dark:border-[#342925] dark:bg-[#1E1715]">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A776C]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search person, assignment, ref ID..."
            className={cn(inputClass, 'pl-8 py-1.5 text-xs')}
          />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={cn(inputClass, 'w-auto py-1.5 text-xs')}>
          <option value="all">All Roles</option>
          {STAFF_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={cn(inputClass, 'w-auto py-1.5 text-xs')}>
          <option value="all">All Statuses</option>
          {SCHEDULE_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No schedules found"
          description="Assign a priest or volunteer shift or adjust your filters."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5D9C8] bg-[#FAF6EF] text-[10px] font-semibold tracking-wider text-[#6E5C52] uppercase dark:border-[#342925] dark:bg-[#191311] dark:text-[#B5A398]">
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Person Alias</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Assignment</th>
                  <th className="px-4 py-3">Date / Time Slot</th>
                  <th className="px-4 py-3">Status</th>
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
                    <td className="px-4 py-3 font-semibold text-[#241A16] dark:text-[#F4ECE4]">
                      {s.personAlias}
                      <div className="text-[10px] font-normal text-[#8A776C]">{s.availability}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#4A3B32] dark:text-[#D9CCC2]">{s.role}</td>
                    <td className="px-4 py-3 min-w-[200px]">{s.assignment}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#6E5C52] dark:text-[#B5A398]">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5 text-[#C2410C]" />
                        {formatDisplayDateTime(s.startAt, settings.dateFormat)} – {formatTimeOnly(s.endAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canEdit && s.status !== 'Completed' && s.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => {
                            updateSchedule(s.id, { status: 'Completed' });
                            pushToast({ title: `Shift ${s.refId} marked completed`, variant: 'success' });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Complete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assign Shift Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Assign Priest or Volunteer Shift"
        subtitle="Automatically checks for overlapping assignments before saving."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" form="schedule-form" className={btnPrimaryClass}>Save Assignment</button>
          </>
        }
      >
        <form id="schedule-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{formError}</div>}
          {liveConflicts.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Overlap detected with <strong>{liveConflicts[0].refId}</strong>: "{liveConflicts[0].assignment}" ({formatTimeOnly(liveConflicts[0].startAt)} – {formatTimeOnly(liveConflicts[0].endAt)}).
              </span>
            </div>
          )}
          <div>
            <FieldLabel label="Staff Member" required />
            <select value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })} className={inputClass}>
              {staff.filter((m) => m.active).map((m) => (
                <option key={m.id} value={m.id}>{m.alias} — {m.role} ({branchCode(m.templeId)})</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel label="Assignment / Duty" required />
            <input type="text" value={form.assignment} onChange={(e) => setForm({ ...form, assignment: e.target.value })} placeholder="e.g., Morning Abhishekam & Deeparadhana" className={inputClass} required />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Start Date & Time" required />
              <input type="datetime-local" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} className={inputClass} required />
            </div>
            <div>
              <FieldLabel label="End Date & Time" required />
              <input type="datetime-local" value={form.endAt} onChange={(e) => setForm({ ...form, endAt: e.target.value })} className={inputClass} required />
            </div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Link Booking" hint="Optional" />
              <select value={form.linkedBookingId} onChange={(e) => setForm({ ...form, linkedBookingId: e.target.value })} className={inputClass}>
                <option value="">None</option>
                {bookings.filter((b) => !b.archived && b.status !== 'Cancelled').map((b) => (
                  <option key={b.id} value={b.id}>{b.refId} — {b.devoteeAlias}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel label="Link Festival" hint="Optional" />
              <select value={form.linkedFestivalId} onChange={(e) => setForm({ ...form, linkedFestivalId: e.target.value })} className={inputClass}>
                <option value="">None</option>
                {festivals.filter((f) => !f.archived).map((f) => (
                  <option key={f.id} value={f.id}>{f.refId} — {f.name}</option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
