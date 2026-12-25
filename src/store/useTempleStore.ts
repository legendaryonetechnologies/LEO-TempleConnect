import { create } from 'zustand';
import { createSeedState } from '../data/seedData';
import {
  BOOKING_TRANSITIONS,
  DONATION_TRANSITIONS,
  ROLE_MAP,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from '../lib/constants';
import {
  calculateBookingTotals,
  checkSlotCapacity,
  computeSupplyStatus,
  findScheduleConflicts,
} from '../lib/calculations';
import {
  generateId,
  nextRefId,
  roundCurrency,
} from '../lib/utils';
import {
  ActivityLogEntry,
  AppSettings,
  Booking,
  BookingStatus,
  Donation,
  DonationPurpose,
  DonationStatus,
  Festival,
  FestivalStatus,
  FestivalTask,
  ModuleKey,
  PaymentMethodLabel,
  RoleKey,
  ServiceItem,
  StaffSchedule,
  SupplyItem,
  SupplyMovement,
  TaskStatus,
  TempleBranch,
  TempleConnectState,
  ToastMessage,
} from '../types';

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  warning?: string;
  data?: T;
}

function loadPersistedState(): TempleConnectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<TempleConnectState>;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !parsed.settings || !Array.isArray(parsed.services)) {
      return createSeedState();
    }
    return {
      ...createSeedState(),
      ...parsed,
    };
  } catch {
    return createSeedState();
  }
}

function saveState(state: TempleConnectState): void {
  try {
    const toPersist: TempleConnectState = {
      schemaVersion: state.schemaVersion,
      activeRole: state.activeRole,
      activeBranchFilter: state.activeBranchFilter,
      settings: state.settings,
      branches: state.branches,
      services: state.services,
      bookings: state.bookings,
      donations: state.donations,
      staff: state.staff,
      schedules: state.schedules,
      festivals: state.festivals,
      supplies: state.supplies,
      supplyMovements: state.supplyMovements,
      activityLog: state.activityLog,
      notifications: state.notifications,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function makeLog(
  state: TempleConnectState,
  module: ModuleKey,
  entityType: string,
  entityId: string,
  entityRef: string,
  action: string,
  summary: string
): ActivityLogEntry {
  const roleMeta = ROLE_MAP[state.activeRole];
  return {
    id: generateId('ACT'),
    timestamp: new Date().toISOString(),
    actor: roleMeta.defaultUser,
    role: state.activeRole,
    module,
    entityType,
    entityId,
    entityRef,
    action,
    summary,
  };
}

interface TempleStore extends TempleConnectState {
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Global controls
  setActiveRole: (role: RoleKey) => void;
  setActiveBranchFilter: (branchId: string) => void;
  toggleTheme: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  addBranch: (branch: Omit<TempleBranch, 'id'>) => ActionResult<TempleBranch>;
  updateBranch: (id: string, patch: Partial<TempleBranch>) => ActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Services
  addService: (input: Omit<ServiceItem, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'> & { refId?: string }) => ActionResult<ServiceItem>;
  updateService: (id: string, patch: Partial<ServiceItem>) => ActionResult;
  toggleArchiveService: (id: string, archived: boolean) => ActionResult;
  duplicateService: (id: string) => ActionResult<ServiceItem>;

  // Bookings
  addBooking: (input: {
    templeId: string;
    devoteeAlias: string;
    contact: string;
    serviceId: string;
    scheduledAt: string;
    participants: number;
    discount?: number;
    paidAmount?: number;
    paymentMethodLabel?: PaymentMethodLabel;
    assignedStaffIds?: string[];
    status?: BookingStatus;
    notes?: string;
    createReceiptNow?: boolean;
  }) => ActionResult<Booking>;
  updateBooking: (id: string, patch: Partial<Booking>) => ActionResult;
  transitionBookingStatus: (id: string, nextStatus: BookingStatus, issueReceipt?: boolean, paymentMethod?: PaymentMethodLabel) => ActionResult;
  recordBookingPayment: (id: string, additionalAmount: number, method: PaymentMethodLabel) => ActionResult<Donation>;
  toggleArchiveBooking: (id: string, archived: boolean) => ActionResult;

  // Donations
  addDonation: (input: {
    templeId: string;
    donorAlias: string;
    contact?: string;
    purpose: DonationPurpose;
    amount: number;
    paymentMethodLabel: PaymentMethodLabel;
    date: string;
    linkedBookingId?: string;
    linkedFestivalId?: string;
    status?: DonationStatus;
    notes?: string;
  }) => ActionResult<Donation>;
  updateDonation: (id: string, patch: Partial<Donation>) => ActionResult;
  transitionDonationStatus: (id: string, nextStatus: DonationStatus) => ActionResult;
  toggleArchiveDonation: (id: string, archived: boolean) => ActionResult;

  // Staff Schedules
  addSchedule: (input: {
    templeId: string;
    staffId: string;
    assignment: string;
    startAt: string;
    endAt: string;
    linkedBookingId?: string;
    linkedFestivalId?: string;
    status?: StaffSchedule['status'];
    notes?: string;
  }) => ActionResult<StaffSchedule>;
  updateSchedule: (id: string, patch: Partial<StaffSchedule>) => ActionResult;
  toggleArchiveSchedule: (id: string, archived: boolean) => ActionResult;

  // Festivals
  addFestival: (input: Omit<Festival, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt' | 'tasks'> & { tasks?: FestivalTask[] }) => ActionResult<Festival>;
  updateFestival: (id: string, patch: Partial<Festival>) => ActionResult;
  transitionFestivalStatus: (id: string, nextStatus: FestivalStatus) => ActionResult;
  addFestivalTask: (festivalId: string, task: Omit<FestivalTask, 'id'>) => ActionResult;
  updateFestivalTaskStatus: (festivalId: string, taskId: string, status: TaskStatus) => ActionResult;
  toggleArchiveFestival: (id: string, archived: boolean) => ActionResult;

  // Supplies & Accounts
  addSupply: (input: Omit<SupplyItem, 'id' | 'refId' | 'status' | 'archived' | 'createdAt' | 'updatedAt' | 'lastMovementDate'>) => ActionResult<SupplyItem>;
  updateSupply: (id: string, patch: Partial<SupplyItem>) => ActionResult;
  recordSupplyMovement: (input: {
    supplyId: string;
    type: SupplyMovement['type'];
    quantity: number;
    unitCost?: number;
    reference: string;
    note: string;
  }) => ActionResult;
  recordSupplyPayment: (id: string, amount: number) => ActionResult;
  toggleArchiveSupply: (id: string, archived: boolean) => ActionResult;

  // Backup / Restore / Reset
  restoreFromBackup: (rawJson: string) => ActionResult;
  resetDemoData: () => void;
}

const initialState = loadPersistedState();

function applyThemeClass(theme: 'light' | 'dark') {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

applyThemeClass(initialState.settings.theme);

export const useTempleStore = create<TempleStore>((set, get) => {
  const commit = (updater: (s: TempleStore) => Partial<TempleStore>) => {
    set((state) => {
      const patch = updater(state);
      const next = { ...state, ...patch };
      saveState(next);
      return patch;
    });
  };

  return {
    ...initialState,
    toasts: [],

    pushToast: (toast) => {
      const id = generateId('TST');
      set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    },

    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },

    setActiveRole: (role) => {
      commit((s) => ({
        activeRole: role,
        activityLog: [
          makeLog(s, 'settings', 'Session', role, role, 'Role Switched', `Switched demo role to ${ROLE_MAP[role].label}.`),
          ...s.activityLog,
        ].slice(0, 200),
      }));
      get().pushToast({
        title: `Switched to ${ROLE_MAP[role].label}`,
        description: 'Demo role-based permissions updated.',
        variant: 'info',
      });
    },

    setActiveBranchFilter: (branchId) => {
      commit(() => ({ activeBranchFilter: branchId }));
    },

    toggleTheme: () => {
      const nextTheme = get().settings.theme === 'dark' ? 'light' : 'dark';
      applyThemeClass(nextTheme);
      commit((s) => ({
        settings: { ...s.settings, theme: nextTheme },
      }));
    },

    updateSettings: (patch) => {
      if (patch.theme) applyThemeClass(patch.theme);
      commit((s) => ({
        settings: { ...s.settings, ...patch },
        activityLog: [
          makeLog(s, 'settings', 'Settings', 'app-settings', 'SETTINGS', 'Updated', 'Updated application configuration.'),
          ...s.activityLog,
        ].slice(0, 200),
      }));
    },

    addBranch: (input) => {
      if (!input.name.trim() || !input.code.trim()) {
        return { ok: false, error: 'Temple name and branch code are required.' };
      }
      const dup = get().branches.some((b) => b.code.toLowerCase() === input.code.trim().toLowerCase());
      if (dup) return { ok: false, error: 'Branch code already exists.' };
      const branch: TempleBranch = { ...input, id: generateId('BR') };
      commit((s) => ({
        branches: [...s.branches, branch],
        activityLog: [
          makeLog(s, 'settings', 'Branch', branch.id, branch.code, 'Created', `Added temple branch ${branch.name}.`),
          ...s.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true, data: branch };
    },

    updateBranch: (id, patch) => {
      commit((s) => ({
        branches: s.branches.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }));
      return { ok: true };
    },

    markNotificationRead: (id) => {
      commit((s) => ({
        notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },

    markAllNotificationsRead: () => {
      commit((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, read: true })),
      }));
    },

    // SERVICES
    addService: (input) => {
      const s = get();
      if (!input.name.trim()) return { ok: false, error: 'Service name is required.' };
      if (input.slotCapacity < 1) return { ok: false, error: 'Slot capacity must be at least 1.' };
      if (input.suggestedAmount < 0) return { ok: false, error: 'Suggested amount cannot be negative.' };
      const refId = input.refId?.trim() || nextRefId(s.settings.refPrefixes.service, s.services.map((x) => x.refId));
      if (s.services.some((x) => x.refId.toLowerCase() === refId.toLowerCase())) {
        return { ok: false, error: `Reference ID ${refId} already exists.` };
      }
      const now = new Date().toISOString();
      const item: ServiceItem = {
        ...input,
        id: generateId('SRV'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        services: [item, ...st.services],
        activityLog: [
          makeLog(st, 'services', 'Service', item.id, item.refId, 'Created', `Added service "${item.name}" (${item.timing}).`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true, data: item };
    },

    updateService: (id, patch) => {
      const existing = get().services.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Service not found.' };
      if (patch.slotCapacity !== undefined && patch.slotCapacity < 1) {
        return { ok: false, error: 'Slot capacity must be at least 1.' };
      }
      if (patch.suggestedAmount !== undefined && patch.suggestedAmount < 0) {
        return { ok: false, error: 'Suggested amount cannot be negative.' };
      }
      const now = new Date().toISOString();
      commit((st) => ({
        services: st.services.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'services', 'Service', id, existing.refId, 'Updated', `Updated service "${patch.name ?? existing.name}".`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    toggleArchiveService: (id, archived) => {
      const existing = get().services.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Service not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        services: st.services.map((x) => (x.id === id ? { ...x, archived, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'services', 'Service', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} service "${existing.name}".`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    duplicateService: (id) => {
      const existing = get().services.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Service not found.' };
      return get().addService({
        templeId: existing.templeId,
        name: `${existing.name} (Copy)`,
        category: existing.category,
        description: existing.description,
        timing: existing.timing,
        durationMinutes: existing.durationMinutes,
        slotCapacity: existing.slotCapacity,
        suggestedAmount: existing.suggestedAmount,
        active: existing.active,
      });
    },

    // BOOKINGS
    addBooking: (input) => {
      const s = get();
      if (!input.devoteeAlias.trim()) return { ok: false, error: 'Devotee alias is required.' };
      if (!input.contact.trim()) return { ok: false, error: 'Contact phone or email is required.' };
      const service = s.services.find((x) => x.id === input.serviceId && !x.archived);
      if (!service) return { ok: false, error: 'Selected service does not exist.' };
      if (input.participants < 1) return { ok: false, error: 'Participants must be at least 1.' };

      const capCheck = checkSlotCapacity({
        service,
        scheduledAt: input.scheduledAt,
        participants: input.participants,
        bookings: s.bookings,
      });
      if (capCheck.exceeded) {
        return {
          ok: false,
          error: `Slot capacity exceeded for ${service.name}. Remaining capacity: ${capCheck.remaining} of ${capCheck.capacity}.`,
        };
      }

      const start = new Date(input.scheduledAt);
      if (Number.isNaN(start.getTime())) return { ok: false, error: 'Invalid date/time.' };
      const end = new Date(start.getTime() + (service.durationMinutes || 60) * 60000);

      const totals = calculateBookingTotals({
        unitRate: service.suggestedAmount,
        participants: input.participants,
        discount: input.discount ?? 0,
        taxEnabled: s.settings.taxEnabled,
        taxRatePercent: s.settings.taxRatePercent,
        paidAmount: input.paidAmount ?? 0,
      });

      const paidAmount = roundCurrency(Math.min(Math.max(0, input.paidAmount ?? 0), totals.totalPayable));
      const paymentStatus: Booking['paymentStatus'] =
        paidAmount <= 0 ? 'Unpaid' : paidAmount >= totals.totalPayable ? 'Paid' : 'Partial';

      const now = new Date().toISOString();
      const refId = nextRefId(s.settings.refPrefixes.booking, s.bookings.map((x) => x.refId));
      const booking: Booking = {
        id: generateId('BKG'),
        refId,
        templeId: input.templeId || service.templeId,
        devoteeAlias: input.devoteeAlias.trim(),
        contact: input.contact.trim(),
        serviceId: service.id,
        serviceNameSnapshot: service.name,
        scheduledAt: start.toISOString(),
        endAt: end.toISOString(),
        participants: input.participants,
        unitRateSnapshot: service.suggestedAmount,
        amount: totals.subtotal,
        discount: totals.discount,
        taxAmount: totals.taxAmount,
        totalPayable: totals.totalPayable,
        paidAmount,
        paymentStatus,
        assignedStaffIds: input.assignedStaffIds ?? [],
        status: input.status ?? 'Confirmed',
        notes: input.notes?.trim() ?? '',
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      const newSchedules: StaffSchedule[] = [];
      let conflictWarning: string | undefined;
      for (const staffId of booking.assignedStaffIds) {
        const staffMember = s.staff.find((m) => m.id === staffId);
        if (!staffMember) continue;
        const conflicts = findScheduleConflicts({
          staffId,
          startAt: booking.scheduledAt,
          endAt: booking.endAt,
          schedules: s.schedules,
        });
        if (conflicts.length > 0) {
          conflictWarning = `${staffMember.alias} has an overlapping schedule (${conflicts[0].refId}).`;
        }
        newSchedules.push({
          id: generateId('SCH'),
          refId: nextRefId(s.settings.refPrefixes.schedule, [...s.schedules.map((x) => x.refId), ...newSchedules.map((x) => x.refId)]),
          templeId: booking.templeId,
          staffId: staffMember.id,
          personAlias: staffMember.alias,
          role: staffMember.role,
          availability: staffMember.availability,
          assignment: `${service.name} (${booking.refId})`,
          linkedBookingId: booking.id,
          startAt: booking.scheduledAt,
          endAt: booking.endAt,
          status: booking.status === 'Confirmed' ? 'Confirmed' : 'Scheduled',
          notes: `Auto-linked from booking ${booking.refId}`,
          archived: false,
          createdAt: now,
          updatedAt: now,
        });
      }

      let createdDonation: Donation | undefined;
      if (input.createReceiptNow && paidAmount > 0) {
        const donRef = nextRefId(s.settings.refPrefixes.donation, s.donations.map((x) => x.refId));
        const rcpNum = nextRefId(s.settings.refPrefixes.receipt, s.donations.map((x) => x.receiptNumber));
        createdDonation = {
          id: generateId('DON'),
          refId: donRef,
          templeId: booking.templeId,
          donorAlias: booking.devoteeAlias,
          contact: booking.contact,
          purpose: 'Archana & Seva',
          amount: paidAmount,
          paymentMethodLabel: input.paymentMethodLabel ?? 'Cash (Counter)',
          date: now.slice(0, 10),
          receiptNumber: rcpNum,
          linkedBookingId: booking.id,
          status: 'Issued',
          notes: `Demo receipt for booking ${booking.refId}.`,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        booking.receiptId = createdDonation.id;
      }

      commit((st) => ({
        bookings: [booking, ...st.bookings],
        schedules: [...newSchedules, ...st.schedules],
        donations: createdDonation ? [createdDonation, ...st.donations] : st.donations,
        activityLog: [
          makeLog(
            st,
            'bookings',
            'Booking',
            booking.id,
            booking.refId,
            'Created',
            `Booked ${service.name} for ${booking.devoteeAlias} (${booking.participants} participants)${createdDonation ? ` with receipt ${createdDonation.receiptNumber}` : ''}.`
          ),
          ...st.activityLog,
        ].slice(0, 200),
      }));

      return { ok: true, data: booking, warning: conflictWarning };
    },

    updateBooking: (id, patch) => {
      const existing = get().bookings.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Booking not found.' };
      if (existing.status === 'Cancelled' && patch.status && patch.status !== 'Cancelled') {
        return { ok: false, error: 'Cancelled bookings cannot be reopened.' };
      }
      const now = new Date().toISOString();
      commit((st) => ({
        bookings: st.bookings.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'bookings', 'Booking', id, existing.refId, 'Updated', `Updated booking ${existing.refId}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    transitionBookingStatus: (id, nextStatus, issueReceipt, paymentMethod = 'Cash (Counter)') => {
      const s = get();
      const booking = s.bookings.find((x) => x.id === id);
      if (!booking) return { ok: false, error: 'Booking not found.' };
      const allowed = BOOKING_TRANSITIONS[booking.status] ?? [];
      if (!allowed.includes(nextStatus)) {
        return { ok: false, error: `Cannot change status from "${booking.status}" to "${nextStatus}".` };
      }
      const now = new Date().toISOString();
      let createdDonation: Donation | undefined;
      let paidAmount = booking.paidAmount;
      let paymentStatus = booking.paymentStatus;
      let receiptId = booking.receiptId;

      if (nextStatus === 'Completed' && issueReceipt && !booking.receiptId) {
        const amt = booking.paidAmount > 0 ? booking.paidAmount : booking.totalPayable;
        paidAmount = amt;
        paymentStatus = amt >= booking.totalPayable ? 'Paid' : 'Partial';
        createdDonation = {
          id: generateId('DON'),
          refId: nextRefId(s.settings.refPrefixes.donation, s.donations.map((x) => x.refId)),
          templeId: booking.templeId,
          donorAlias: booking.devoteeAlias,
          contact: booking.contact,
          purpose: 'Archana & Seva',
          amount: amt,
          paymentMethodLabel: paymentMethod,
          date: now.slice(0, 10),
          receiptNumber: nextRefId(s.settings.refPrefixes.receipt, s.donations.map((x) => x.receiptNumber)),
          linkedBookingId: booking.id,
          status: 'Issued',
          notes: `Issued upon completing booking ${booking.refId} (demo).`,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
        receiptId = createdDonation.id;
      }

      if (nextStatus === 'Cancelled' && booking.paidAmount > 0) {
        paymentStatus = 'Refunded';
      }

      commit((st) => ({
        bookings: st.bookings.map((x) =>
          x.id === id
            ? {
                ...x,
                status: nextStatus,
                paidAmount: nextStatus === 'Cancelled' ? 0 : paidAmount,
                paymentStatus,
                receiptId,
                updatedAt: now,
              }
            : x
        ),
        schedules: st.schedules.map((sch) =>
          sch.linkedBookingId === id
            ? {
                ...sch,
                status:
                  nextStatus === 'Completed'
                    ? 'Completed'
                    : nextStatus === 'Cancelled'
                    ? 'Cancelled'
                    : nextStatus === 'Confirmed'
                    ? 'Confirmed'
                    : sch.status,
                updatedAt: now,
              }
            : sch
        ),
        donations: createdDonation ? [createdDonation, ...st.donations] : st.donations,
        activityLog: [
          makeLog(
            st,
            'bookings',
            'Booking',
            id,
            booking.refId,
            nextStatus,
            `Changed booking ${booking.refId} from ${booking.status} to ${nextStatus}${createdDonation ? ` & issued ${createdDonation.receiptNumber}` : ''}.`
          ),
          ...st.activityLog,
        ].slice(0, 200),
      }));

      return { ok: true };
    },

    recordBookingPayment: (id, additionalAmount, method) => {
      const s = get();
      const booking = s.bookings.find((x) => x.id === id);
      if (!booking) return { ok: false, error: 'Booking not found.' };
      if (booking.status === 'Cancelled') return { ok: false, error: 'Cannot record payment for a cancelled booking.' };
      const outstanding = roundCurrency(Math.max(0, booking.totalPayable - booking.paidAmount));
      if (additionalAmount <= 0 || additionalAmount > outstanding + 0.01) {
        return { ok: false, error: `Amount must be between ₹1 and ₹${outstanding}.` };
      }
      const now = new Date().toISOString();
      const newPaid = roundCurrency(Math.min(booking.totalPayable, booking.paidAmount + additionalAmount));
      const newStatus: Booking['paymentStatus'] = newPaid >= booking.totalPayable ? 'Paid' : 'Partial';
      const donation: Donation = {
        id: generateId('DON'),
        refId: nextRefId(s.settings.refPrefixes.donation, s.donations.map((x) => x.refId)),
        templeId: booking.templeId,
        donorAlias: booking.devoteeAlias,
        contact: booking.contact,
        purpose: 'Archana & Seva',
        amount: roundCurrency(additionalAmount),
        paymentMethodLabel: method,
        date: now.slice(0, 10),
        receiptNumber: nextRefId(s.settings.refPrefixes.receipt, s.donations.map((x) => x.receiptNumber)),
        linkedBookingId: booking.id,
        status: 'Issued',
        notes: `Demo payment against ${booking.refId}.`,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        bookings: st.bookings.map((x) =>
          x.id === id
            ? { ...x, paidAmount: newPaid, paymentStatus: newStatus, receiptId: donation.id, updatedAt: now }
            : x
        ),
        donations: [donation, ...st.donations],
        activityLog: [
          makeLog(st, 'donations', 'Donation', donation.id, donation.receiptNumber, 'Issued', `Recorded ₹${donation.amount} for ${booking.refId} (${method}).`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true, data: donation };
    },

    toggleArchiveBooking: (id, archived) => {
      const existing = get().bookings.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Booking not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        bookings: st.bookings.map((x) => (x.id === id ? { ...x, archived, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'bookings', 'Booking', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} booking ${existing.refId}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    // DONATIONS
    addDonation: (input) => {
      const s = get();
      if (!input.donorAlias.trim()) return { ok: false, error: 'Donor alias is required.' };
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'Donation amount must be greater than zero.' };
      }
      const now = new Date().toISOString();
      const donation: Donation = {
        id: generateId('DON'),
        refId: nextRefId(s.settings.refPrefixes.donation, s.donations.map((x) => x.refId)),
        templeId: input.templeId,
        donorAlias: input.donorAlias.trim(),
        contact: input.contact?.trim(),
        purpose: input.purpose,
        amount: roundCurrency(input.amount),
        paymentMethodLabel: input.paymentMethodLabel,
        date: input.date,
        receiptNumber: nextRefId(s.settings.refPrefixes.receipt, s.donations.map((x) => x.receiptNumber)),
        linkedBookingId: input.linkedBookingId || undefined,
        linkedFestivalId: input.linkedFestivalId || undefined,
        status: input.status ?? 'Issued',
        notes: input.notes?.trim() ?? '',
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        donations: [donation, ...st.donations],
        activityLog: [
          makeLog(st, 'donations', 'Donation', donation.id, donation.receiptNumber, 'Created', `Recorded ${donation.status} receipt for ${donation.donorAlias} (₹${donation.amount}).`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true, data: donation };
    },

    updateDonation: (id, patch) => {
      const existing = get().donations.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Donation record not found.' };
      if (existing.status === 'Voided') return { ok: false, error: 'Voided receipts cannot be edited.' };
      const now = new Date().toISOString();
      commit((st) => ({
        donations: st.donations.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'donations', 'Donation', id, existing.receiptNumber, 'Updated', `Updated donation ${existing.refId}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    transitionDonationStatus: (id, nextStatus) => {
      const existing = get().donations.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Donation record not found.' };
      const allowed = DONATION_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(nextStatus)) {
        return { ok: false, error: `Cannot change receipt status from "${existing.status}" to "${nextStatus}".` };
      }
      const now = new Date().toISOString();
      commit((st) => ({
        donations: st.donations.map((x) => (x.id === id ? { ...x, status: nextStatus, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'donations', 'Donation', id, existing.receiptNumber, nextStatus, `Changed receipt ${existing.receiptNumber} to ${nextStatus}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    toggleArchiveDonation: (id, archived) => {
      const existing = get().donations.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Donation record not found.' };
      if (existing.status === 'Issued' && archived) {
        return { ok: false, error: 'Issued receipts must be voided before archiving.' };
      }
      const now = new Date().toISOString();
      commit((st) => ({
        donations: st.donations.map((x) => (x.id === id ? { ...x, archived, updatedAt: now } : x)),
      }));
      return { ok: true };
    },

    // SCHEDULES
    addSchedule: (input) => {
      const s = get();
      const member = s.staff.find((m) => m.id === input.staffId);
      if (!member) return { ok: false, error: 'Please select a valid priest or volunteer.' };
      if (!input.assignment.trim()) return { ok: false, error: 'Assignment description is required.' };
      if (new Date(input.endAt).getTime() <= new Date(input.startAt).getTime()) {
        return { ok: false, error: 'End time must be after start time.' };
      }

      const conflicts = findScheduleConflicts({
        staffId: input.staffId,
        startAt: input.startAt,
        endAt: input.endAt,
        schedules: s.schedules,
      });
      if (conflicts.length > 0 && s.settings.conflictWarningEnabled) {
        return {
          ok: false,
          error: `Schedule conflict: ${member.alias} is already assigned to "${conflicts[0].assignment}" (${conflicts[0].refId}).`,
        };
      }

      const now = new Date().toISOString();
      const item: StaffSchedule = {
        id: generateId('SCH'),
        refId: nextRefId(s.settings.refPrefixes.schedule, s.schedules.map((x) => x.refId)),
        templeId: input.templeId || member.templeId,
        staffId: member.id,
        personAlias: member.alias,
        role: member.role,
        availability: member.availability,
        assignment: input.assignment.trim(),
        linkedBookingId: input.linkedBookingId || undefined,
        linkedFestivalId: input.linkedFestivalId || undefined,
        startAt: new Date(input.startAt).toISOString(),
        endAt: new Date(input.endAt).toISOString(),
        status: input.status ?? 'Scheduled',
        notes: input.notes?.trim() ?? '',
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      commit((st) => ({
        schedules: [item, ...st.schedules],
        activityLog: [
          makeLog(st, 'schedules', 'Schedule', item.id, item.refId, 'Assigned', `Scheduled ${member.alias} for "${item.assignment}".`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true, data: item };
    },

    updateSchedule: (id, patch) => {
      const s = get();
      const existing = s.schedules.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Schedule entry not found.' };
      const startAt = patch.startAt ?? existing.startAt;
      const endAt = patch.endAt ?? existing.endAt;
      const staffId = patch.staffId ?? existing.staffId;
      if (new Date(endAt).getTime() <= new Date(startAt).getTime()) {
        return { ok: false, error: 'End time must be after start time.' };
      }
      if (patch.status !== 'Cancelled' && s.settings.conflictWarningEnabled) {
        const conflicts = findScheduleConflicts({
          staffId,
          startAt,
          endAt,
          schedules: s.schedules,
          excludeScheduleId: id,
        });
        if (conflicts.length > 0) {
          return { ok: false, error: `Conflict with existing assignment ${conflicts[0].refId} (${conflicts[0].assignment}).` };
        }
      }
      const now = new Date().toISOString();
      commit((st) => ({
        schedules: st.schedules.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'schedules', 'Schedule', id, existing.refId, 'Updated', `Updated schedule ${existing.refId}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    toggleArchiveSchedule: (id, archived) => {
      const existing = get().schedules.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Schedule not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        schedules: st.schedules.map((x) => (x.id === id ? { ...x, archived, updatedAt: now } : x)),
      }));
      return { ok: true };
    },

    // FESTIVALS
    addFestival: (input) => {
      const s = get();
      if (!input.name.trim()) return { ok: false, error: 'Festival name is required.' };
      if (input.budget < 0) return { ok: false, error: 'Budget cannot be negative.' };
      const now = new Date().toISOString();
      const tasks: FestivalTask[] = input.tasks?.length
        ? input.tasks
        : input.primaryTask.trim()
        ? [
            {
              id: generateId('TSK'),
              title: input.primaryTask.trim(),
              assignee: input.responsibleStaff || 'Volunteer Lead',
              dueDate: input.date,
              status: 'To Do',
              priority: 'High',
              budgetedCost: 0,
            },
          ]
        : [];
      const festival: Festival = {
        ...input,
        id: generateId('FST'),
        refId: nextRefId(s.settings.refPrefixes.festival, s.festivals.map((x) => x.refId)),
        tasks,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        festivals: [festival, ...st.festivals],
        activityLog: [
          makeLog(st, 'festivals', 'Festival', festival.id, festival.refId, 'Created', `Planned festival "${festival.name}".`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true, data: festival };
    },

    updateFestival: (id, patch) => {
      const existing = get().festivals.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Festival not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        festivals: st.festivals.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'festivals', 'Festival', id, existing.refId, 'Updated', `Updated festival "${patch.name ?? existing.name}".`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    transitionFestivalStatus: (id, nextStatus) => {
      const existing = get().festivals.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Festival not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        festivals: st.festivals.map((x) => (x.id === id ? { ...x, status: nextStatus, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'festivals', 'Festival', id, existing.refId, nextStatus, `Marked festival "${existing.name}" as ${nextStatus}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    addFestivalTask: (festivalId, task) => {
      const existing = get().festivals.find((x) => x.id === festivalId);
      if (!existing) return { ok: false, error: 'Festival not found.' };
      if (!task.title.trim()) return { ok: false, error: 'Task title is required.' };
      const newTask: FestivalTask = { ...task, id: generateId('TSK') };
      const now = new Date().toISOString();
      commit((st) => ({
        festivals: st.festivals.map((f) =>
          f.id === festivalId ? { ...f, tasks: [...f.tasks, newTask], updatedAt: now } : f
        ),
        activityLog: [
          makeLog(st, 'festivals', 'Festival Task', festivalId, existing.refId, 'Task Added', `Added task "${newTask.title}" to ${existing.name}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    updateFestivalTaskStatus: (festivalId, taskId, status) => {
      const existing = get().festivals.find((x) => x.id === festivalId);
      if (!existing) return { ok: false, error: 'Festival not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        festivals: st.festivals.map((f) =>
          f.id === festivalId
            ? {
                ...f,
                tasks: f.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
                updatedAt: now,
              }
            : f
        ),
      }));
      return { ok: true };
    },

    toggleArchiveFestival: (id, archived) => {
      const existing = get().festivals.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Festival not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        festivals: st.festivals.map((x) => (x.id === id ? { ...x, archived, updatedAt: now } : x)),
      }));
      return { ok: true };
    },

    // SUPPLIES
    addSupply: (input) => {
      const s = get();
      if (!input.item.trim()) return { ok: false, error: 'Item name is required.' };
      if (input.stock < 0) return { ok: false, error: 'Stock cannot be negative.' };
      if (input.expenseAmount < 0) return { ok: false, error: 'Expense amount cannot be negative.' };
      const now = new Date().toISOString();
      const item: SupplyItem = {
        ...input,
        id: generateId('SUP'),
        refId: nextRefId(s.settings.refPrefixes.supply, s.supplies.map((x) => x.refId)),
        lastMovementDate: now.slice(0, 10),
        status: computeSupplyStatus(input),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      const initMovement: SupplyMovement = {
        id: generateId('MOV'),
        supplyId: item.id,
        date: now.slice(0, 10),
        type: 'Receipt',
        quantity: item.stock,
        unitCost: item.unitRate,
        reference: item.expenseLabel || item.refId,
        note: 'Initial stock entry',
        actor: ROLE_MAP[s.activeRole].defaultUser,
      };
      commit((st) => ({
        supplies: [item, ...st.supplies],
        supplyMovements: item.stock > 0 ? [initMovement, ...st.supplyMovements] : st.supplyMovements,
        activityLog: [
          makeLog(st, 'supplies', 'Supply', item.id, item.refId, 'Created', `Added supply item "${item.item}" (${item.stock} ${item.unit}).`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true, data: item };
    },

    updateSupply: (id, patch) => {
      const existing = get().supplies.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Supply item not found.' };
      const merged = { ...existing, ...patch };
      const status = computeSupplyStatus(merged);
      const now = new Date().toISOString();
      commit((st) => ({
        supplies: st.supplies.map((x) => (x.id === id ? { ...merged, status, updatedAt: now } : x)),
        activityLog: [
          makeLog(st, 'supplies', 'Supply', id, existing.refId, 'Updated', `Updated supply "${merged.item}".`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    recordSupplyMovement: (input) => {
      const s = get();
      const item = s.supplies.find((x) => x.id === input.supplyId);
      if (!item) return { ok: false, error: 'Supply item not found.' };
      if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
        return { ok: false, error: 'Quantity must be greater than zero.' };
      }
      if (input.type === 'Issue' && input.quantity > item.stock) {
        return { ok: false, error: `Insufficient stock. Available: ${item.stock} ${item.unit}.` };
      }
      const nextStock =
        input.type === 'Receipt' || input.type === 'Return'
          ? item.stock + input.quantity
          : input.type === 'Issue'
          ? item.stock - input.quantity
          : Math.max(0, input.quantity);
      const nextIssued = input.type === 'Issue' ? item.issuedQty + input.quantity : item.issuedQty;
      const now = new Date().toISOString();
      const mov: SupplyMovement = {
        id: generateId('MOV'),
        supplyId: item.id,
        date: now.slice(0, 10),
        type: input.type,
        quantity: input.quantity,
        unitCost: input.unitCost ?? item.unitRate,
        reference: input.reference.trim() || item.refId,
        note: input.note.trim(),
        actor: ROLE_MAP[s.activeRole].defaultUser,
      };
      const updatedItem: SupplyItem = {
        ...item,
        stock: nextStock,
        issuedQty: nextIssued,
        lastMovementDate: now.slice(0, 10),
        status: computeSupplyStatus({ ...item, stock: nextStock }),
        updatedAt: now,
      };
      commit((st) => ({
        supplies: st.supplies.map((x) => (x.id === item.id ? updatedItem : x)),
        supplyMovements: [mov, ...st.supplyMovements],
        activityLog: [
          makeLog(st, 'supplies', 'Supply', item.id, item.refId, input.type, `${input.type}: ${input.quantity} ${item.unit} of ${item.item}.`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    recordSupplyPayment: (id, amount) => {
      const item = get().supplies.find((x) => x.id === id);
      if (!item) return { ok: false, error: 'Supply item not found.' };
      const remaining = roundCurrency(Math.max(0, item.expenseAmount - item.paidAmount));
      if (amount <= 0 || amount > remaining + 0.01) {
        return { ok: false, error: `Amount must be between ₹1 and ₹${remaining}.` };
      }
      const paidAmount = roundCurrency(Math.min(item.expenseAmount, item.paidAmount + amount));
      const paymentStatus: SupplyItem['paymentStatus'] = paidAmount >= item.expenseAmount ? 'Paid' : 'Partial';
      const now = new Date().toISOString();
      commit((st) => ({
        supplies: st.supplies.map((x) =>
          x.id === id
            ? {
                ...x,
                paidAmount,
                paymentStatus,
                status: computeSupplyStatus({ ...x, paymentStatus }),
                updatedAt: now,
              }
            : x
        ),
        activityLog: [
          makeLog(st, 'supplies', 'Supply Expense', id, item.refId, 'Payment', `Recorded ₹${amount} vendor payment for ${item.item} (demo).`),
          ...st.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    toggleArchiveSupply: (id, archived) => {
      const existing = get().supplies.find((x) => x.id === id);
      if (!existing) return { ok: false, error: 'Supply item not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        supplies: st.supplies.map((x) => (x.id === id ? { ...x, archived, updatedAt: now } : x)),
      }));
      return { ok: true };
    },

    // BACKUP / RESTORE / RESET
    restoreFromBackup: (rawJson) => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<TempleConnectState>;
        if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !parsed.settings || !Array.isArray(parsed.services) || !Array.isArray(parsed.bookings)) {
          return { ok: false, error: 'Invalid backup file or incompatible schema version.' };
        }
        const merged: TempleConnectState = {
          ...createSeedState(),
          ...parsed,
        };
        applyThemeClass(merged.settings.theme);
        commit(() => ({ ...merged }));
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },

    resetDemoData: () => {
      const fresh = createSeedState();
      applyThemeClass(fresh.settings.theme);
      commit(() => ({ ...fresh }));
      get().pushToast({
        title: 'Demo data restored',
        description: 'All modules have been reset to the initial Tamil Nadu temple dataset.',
        variant: 'success',
      });
    },
  };
});
