import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Sparkles,
  Kanban,
  List,
  Eye,
  CheckCircle2,
} from 'lucide-react';
import { useTempleStore } from '../store/useTempleStore';
import { FESTIVAL_STATUSES, TASK_STATUSES } from '../lib/constants';
import { canPerform, cn, formatDisplayDate, formatINR } from '../lib/utils';
import { exportToCSV } from '../lib/export';
import { Festival, FestivalStatus, TaskStatus } from '../types';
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

export const FestivalsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    festivals,
    branches,
    settings,
    activeRole,
    activeBranchFilter,
    addFestival,
    addFestivalTask,
    updateFestivalTaskStatus,
    transitionFestivalStatus,
    pushToast,
  } = useTempleStore();

  const canCreate = canPerform(activeRole, 'festivals', 'create');
  const canEdit = canPerform(activeRole, 'festivals', 'edit');
  const canExport = canPerform(activeRole, 'festivals', 'export');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [createOpen, setCreateOpen] = useState(false);
  const [viewing, setViewing] = useState<Festival | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    templeId: activeBranchFilter !== 'all' ? activeBranchFilter : branches[0]?.id ?? '',
    name: '',
    date: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    programme: '',
    responsibleStaff: '',
    budget: 25000,
    actualExpense: 0,
    primaryTask: '',
    status: 'Planned' as FestivalStatus,
    notes: '',
  });

  const branchCode = (id: string) => branches.find((b) => b.id === id)?.code ?? '—';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return festivals
      .filter((f) => {
        if (f.archived) return false;
        if (activeBranchFilter !== 'all' && f.templeId !== activeBranchFilter) return false;
        if (statusFilter !== 'all' && f.status !== statusFilter) return false;
        if (q) {
          return (
            f.name.toLowerCase().includes(q) ||
            f.refId.toLowerCase().includes(q) ||
            f.programme.toLowerCase().includes(q) ||
            f.responsibleStaff.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [festivals, query, statusFilter, activeBranchFilter]);

  const allTasks = useMemo(
    () =>
      filtered.flatMap((f) =>
        f.tasks.map((t) => ({ ...t, festivalId: f.id, festivalName: f.name, festivalRef: f.refId }))
      ),
    [filtered]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError('Festival name is required.');
    const res = addFestival(form);
    if (!res.ok) return setFormError(res.error ?? 'Could not create festival.');
    pushToast({ title: `Festival "${form.name}" created`, variant: 'success' });
    setCreateOpen(false);
  };

  const currentViewing = viewing
    ? festivals.find((f) => f.id === viewing.id) ?? viewing
    : null;

  return (
    <div>
      <PageHeader
        title="Festival Planning"
        description="Event run sheets, task Kanban board, responsible staff, and budget vs. actual expense summaries."
        badge={`${filtered.length} festivals`}
        actions={
          <>
            {canExport && (
              <button
                type="button"
                onClick={() =>
                  exportToCSV(
                    'leo-templeconnect-festivals.csv',
                    filtered.map((f) => ({
                      'Reference ID': f.refId,
                      Temple: branchCode(f.templeId),
                      Festival: f.name,
                      Date: formatDisplayDate(f.date, settings.dateFormat),
                      Programme: f.programme,
                      'Responsible Staff': f.responsibleStaff,
                      Budget: f.budget,
                      'Actual Expense': f.actualExpense,
                      Tasks: f.tasks.length,
                      Status: f.status,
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
                    templeId: activeBranchFilter !== 'all' ? activeBranchFilter : branches[0]?.id ?? '',
                    name: '',
                    date: new Date().toISOString().slice(0, 10),
                    endDate: new Date().toISOString().slice(0, 10),
                    programme: '',
                    responsibleStaff: '',
                    budget: 25000,
                    actualExpense: 0,
                    primaryTask: '',
                    status: 'Planned',
                    notes: '',
                  });
                  setCreateOpen(true);
                }}
                className={btnPrimaryClass}
              >
                <Plus className="h-3.5 w-3.5" /> Plan Festival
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
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search festival, staff, ref ID..."
              className={cn(inputClass, 'pl-8 py-1.5 text-xs')}
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={cn(inputClass, 'w-auto py-1.5 text-xs')}>
            <option value="all">All Statuses</option>
            {FESTIVAL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#D9CBB8] bg-white p-0.5 dark:border-[#463832] dark:bg-[#171210]">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
              viewMode === 'list' ? 'bg-[#6B1D2C] text-white' : 'text-[#6E5C52] dark:text-[#B5A398]'
            )}
          >
            <List className="h-3.5 w-3.5" /> Run Sheet
          </button>
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
              viewMode === 'kanban' ? 'bg-[#6B1D2C] text-white' : 'text-[#6E5C52] dark:text-[#B5A398]'
            )}
          >
            <Kanban className="h-3.5 w-3.5" /> Task Board
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title="No festivals match your filters"
          description="Plan a new temple utsavam or clear the current filter."
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {TASK_STATUSES.map((col) => {
            const colTasks = allTasks.filter((t) => t.status === col);
            return (
              <div key={col} className="rounded-xl border border-[#E5D9C8] bg-[#FAF6EF] p-3 dark:border-[#342925] dark:bg-[#1A1412]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A3B32] dark:text-[#E5D9C8]">{col}</span>
                  <span className="rounded-full bg-[#E5D9C8] px-2 py-0.5 text-[10px] font-bold text-[#4A3B32] dark:bg-[#342925] dark:text-[#FCD9A5]">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => (
                    <div key={t.id} className="rounded-lg border border-[#E5D9C8] bg-white p-3 shadow-xs dark:border-[#3A2E29] dark:bg-[#241C19]">
                      <div className="flex items-center justify-between text-[10px] text-[#8A776C]">
                        <span className="font-mono">{t.festivalRef}</span>
                        <span className="font-medium text-[#9A3412] dark:text-[#FCD9A5]">{t.priority}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[#241A16] dark:text-[#F4ECE4]">{t.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#6E5C52] dark:text-[#B5A398] truncate">{t.festivalName}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-[#8A776C]">
                        <span>{t.assignee}</span>
                        <span>Due {formatDisplayDate(t.dueDate, settings.dateFormat)}</span>
                      </div>
                      {canEdit && (
                        <select
                          value={t.status}
                          onChange={(e) => {
                            updateFestivalTaskStatus(t.festivalId, t.id, e.target.value as TaskStatus);
                            pushToast({ title: `Task moved to ${e.target.value}`, variant: 'success' });
                          }}
                          aria-label={`Change status for ${t.title}`}
                          className="mt-2 w-full rounded border border-[#D9CBB8] bg-[#FAF6EF] px-2 py-1 text-[10px] font-medium dark:border-[#463832] dark:bg-[#171210]"
                        >
                          {TASK_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                      )}
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <div className="rounded-lg border border-dashed border-[#D9CBB8] p-4 text-center text-[11px] text-[#8A776C]">
                      No tasks
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E5D9C8] bg-white shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5D9C8] bg-[#FAF6EF] text-[10px] font-semibold tracking-wider text-[#6E5C52] uppercase dark:border-[#342925] dark:bg-[#191311] dark:text-[#B5A398]">
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Festival</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Responsible</th>
                  <th className="px-4 py-3 text-right">Budget</th>
                  <th className="px-4 py-3 text-right">Actual</th>
                  <th className="px-4 py-3">Tasks</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EAE0] dark:divide-[#2D231F]">
                {filtered.map((f) => {
                  const done = f.tasks.filter((t) => t.status === 'Done').length;
                  return (
                    <tr key={f.id} className="transition hover:bg-[#FDFBF7] dark:hover:bg-[#251D1A]">
                      <td className="px-4 py-3 font-mono text-[11px] text-[#6E5C52] whitespace-nowrap">
                        {f.refId}
                        <div className="text-[10px] text-[#9B897E]">{branchCode(f.templeId)}</div>
                      </td>
                      <td className="px-4 py-3 min-w-[220px]">
                        <button
                          type="button"
                          onClick={() => setViewing(f)}
                          className="text-left font-semibold text-[#241A16] hover:text-[#6B1D2C] hover:underline dark:text-[#F4ECE4]"
                        >
                          {f.name}
                        </button>
                        <div className="mt-0.5 line-clamp-1 text-[11px] text-[#8A776C]">{f.programme}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#6E5C52] dark:text-[#B5A398]">
                        {formatDisplayDate(f.date, settings.dateFormat)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{f.responsibleStaff}</td>
                      <td className="px-4 py-3 text-right font-mono">{formatINR(f.budget, settings.currencySymbol)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#6B1D2C] dark:text-[#FCD9A5]">
                        {formatINR(f.actualExpense, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-[11px] font-medium">{done}/{f.tasks.length} done</span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={f.status} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button type="button" onClick={() => setViewing(f)} className="rounded p-1.5 text-[#6E5C52] hover:bg-[#F2EAE0]" title="View run sheet & tasks">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Festival Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Plan Temple Festival / Utsavam"
        subtitle="Creates a run sheet, budget tracker, and initial task."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryClass}>Cancel</button>
            <button type="submit" form="festival-form" className={btnPrimaryClass}>Create Festival Plan</button>
          </>
        }
      >
        <form id="festival-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{formError}</div>}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel label="Temple Branch" required />
              <select value={form.templeId} onChange={(e) => setForm({ ...form, templeId: e.target.value })} className={inputClass}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel label="Responsible Staff" required />
              <input type="text" value={form.responsibleStaff} onChange={(e) => setForm({ ...form, responsibleStaff: e.target.value })} placeholder="e.g., Sri S. Nataraja Gurukkal" className={inputClass} required />
            </div>
          </div>
          <div>
            <FieldLabel label="Festival Name" required />
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Panguni Uthiram Utsavam" className={inputClass} required />
          </div>
          <div>
            <FieldLabel label="Programme Summary" required />
            <textarea rows={2} value={form.programme} onChange={(e) => setForm({ ...form, programme: e.target.value })} className={inputClass} required />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div>
              <FieldLabel label="Start Date" required />
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value, endDate: e.target.value })} className={inputClass} required />
            </div>
            <div>
              <FieldLabel label={`Budget (${settings.currencySymbol})`} required />
              <input type="number" min={0} value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} className={inputClass} required />
            </div>
            <div>
              <FieldLabel label="Initial Task" />
              <input type="text" value={form.primaryTask} onChange={(e) => setForm({ ...form, primaryTask: e.target.value })} placeholder="Order garlands" className={inputClass} />
            </div>
          </div>
        </form>
      </Modal>

      {/* Festival Detail Drawer */}
      <Drawer
        open={!!currentViewing}
        onClose={() => setViewing(null)}
        title={currentViewing?.name ?? ''}
        subtitle={currentViewing ? `${currentViewing.refId} · ${formatDisplayDate(currentViewing.date, settings.dateFormat)}` : ''}
        footer={
          currentViewing && canEdit && currentViewing.status !== 'Completed' && (
            <button
              type="button"
              onClick={() => {
                transitionFestivalStatus(currentViewing.id, 'Completed');
                pushToast({ title: 'Festival marked completed', variant: 'success' });
              }}
              className={btnPrimaryClass}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
            </button>
          )
        }
      >
        {currentViewing && (
          <div className="space-y-4 text-xs">
            <StatusBadge status={currentViewing.status} />
            <p className="leading-relaxed text-[#4A3B32] dark:text-[#D9CCC2]">{currentViewing.programme}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5D9C8] bg-[#FAF6EF] p-3.5 dark:border-[#342925] dark:bg-[#241C19]">
              <div><div className="text-[10px] text-[#8A776C] uppercase">Budget</div><div className="mt-0.5 font-mono font-bold">{formatINR(currentViewing.budget)}</div></div>
              <div><div className="text-[10px] text-[#8A776C] uppercase">Actual Expense</div><div className="mt-0.5 font-mono font-bold text-[#6B1D2C] dark:text-[#FCD9A5]">{formatINR(currentViewing.actualExpense)}</div></div>
            </div>

            <div>
              <h4 className="mb-2 font-semibold">Run Sheet Tasks ({currentViewing.tasks.length})</h4>
              <ul className="space-y-2">
                {currentViewing.tasks.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#EAE1D5] bg-white px-3 py-2 dark:border-[#342925] dark:bg-[#1A1412]">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="text-[10px] text-[#8A776C]">{t.assignee} · Due {formatDisplayDate(t.dueDate, settings.dateFormat)}</div>
                    </div>
                    {canEdit ? (
                      <select
                        value={t.status}
                        onChange={(e) => updateFestivalTaskStatus(currentViewing.id, t.id, e.target.value as TaskStatus)}
                        className="rounded border border-[#D9CBB8] bg-[#FAF6EF] px-2 py-1 text-[10px] font-medium dark:border-[#463832] dark:bg-[#241C19]"
                      >
                        {TASK_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    ) : (
                      <StatusBadge status={t.status} />
                    )}
                  </li>
                ))}
              </ul>
              {canEdit && (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Add task..."
                    className={cn(inputClass, 'py-1.5 text-xs flex-1')}
                  />
                  <input
                    type="text"
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                    placeholder="Assignee"
                    className={cn(inputClass, 'py-1.5 text-xs w-28')}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTaskTitle.trim()) return;
                      addFestivalTask(currentViewing.id, {
                        title: newTaskTitle.trim(),
                        assignee: newTaskAssignee.trim() || currentViewing.responsibleStaff,
                        dueDate: currentViewing.date,
                        status: 'To Do',
                        priority: 'Medium',
                        budgetedCost: 0,
                      });
                      setNewTaskTitle('');
                      setNewTaskAssignee('');
                      pushToast({ title: 'Task added to festival', variant: 'success' });
                    }}
                    className={btnPrimaryClass}
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
