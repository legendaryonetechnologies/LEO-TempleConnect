export type RoleKey =
  | 'administrator'
  | 'booking_clerk'
  | 'priest_coordinator'
  | 'volunteer_lead'
  | 'accounts_user';

export interface RoleMeta {
  key: RoleKey;
  label: string;
  shortLabel: string;
  description: string;
  defaultUser: string;
  email: string;
}

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'archive'
  | 'export';

export type ModuleKey =
  | 'dashboard'
  | 'services'
  | 'bookings'
  | 'donations'
  | 'schedules'
  | 'festivals'
  | 'supplies'
  | 'reports'
  | 'settings';

export type PermissionsMatrix = Record<RoleKey, Record<ModuleKey, PermissionAction[]>>;

export interface TempleBranch {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  deity: string;
  address: string;
  phone: string;
  timingSummary: string;
  active: boolean;
}

export type ServiceCategory =
  | 'Archana'
  | 'Abhishekam'
  | 'Homam'
  | 'Darshan'
  | 'Prasadam'
  | 'Special Seva';

export interface ServiceItem {
  id: string;
  refId: string;
  templeId: string;
  name: string;
  category: ServiceCategory;
  description: string;
  timing: string;
  durationMinutes: number;
  slotCapacity: number;
  suggestedAmount: number;
  active: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus =
  | 'Requested'
  | 'Confirmed'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export interface Booking {
  id: string;
  refId: string;
  templeId: string;
  devoteeAlias: string;
  contact: string;
  serviceId: string;
  serviceNameSnapshot: string;
  scheduledAt: string; // ISO datetime string
  endAt: string; // ISO datetime string
  participants: number;
  unitRateSnapshot: number;
  amount: number;
  discount: number;
  taxAmount: number;
  totalPayable: number;
  paidAmount: number;
  paymentStatus: 'Unpaid' | 'Partial' | 'Paid' | 'Refunded';
  assignedStaffIds: string[];
  status: BookingStatus;
  notes: string;
  receiptId?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethodLabel =
  | 'Cash (Counter)'
  | 'UPI (Demo)'
  | 'Bank Transfer (Demo)'
  | 'Cheque (Demo)'
  | 'Card (Demo)';

export type DonationStatus = 'Draft' | 'Issued' | 'Voided';

export type DonationPurpose =
  | 'Annadanam'
  | 'Temple Maintenance'
  | 'Festival Fund'
  | 'Archana & Seva'
  | 'Veda Patashala'
  | 'Go Samrakshana'
  | 'General Hundi';

export interface Donation {
  id: string;
  refId: string;
  templeId: string;
  donorAlias: string;
  contact?: string;
  purpose: DonationPurpose;
  amount: number;
  paymentMethodLabel: PaymentMethodLabel;
  date: string; // YYYY-MM-DD
  receiptNumber: string;
  linkedBookingId?: string;
  linkedFestivalId?: string;
  status: DonationStatus;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StaffRole =
  | 'Chief Priest'
  | 'Priest'
  | 'Assistant Priest'
  | 'Volunteer Lead'
  | 'Volunteer'
  | 'Musician / Nadaswaram'
  | 'Prasadam Cook';

export interface StaffMember {
  id: string;
  alias: string;
  role: StaffRole;
  templeId: string;
  phone: string;
  availability: string;
  active: boolean;
}

export type ScheduleStatus =
  | 'Scheduled'
  | 'Confirmed'
  | 'Completed'
  | 'On Leave'
  | 'Cancelled';

export interface StaffSchedule {
  id: string;
  refId: string;
  templeId: string;
  staffId: string;
  personAlias: string;
  role: StaffRole;
  availability: string;
  assignment: string;
  linkedBookingId?: string;
  linkedFestivalId?: string;
  startAt: string; // ISO datetime
  endAt: string; // ISO datetime
  status: ScheduleStatus;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type FestivalStatus =
  | 'Planned'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Done';

export interface FestivalTask {
  id: string;
  title: string;
  assignee: string;
  dueDate: string;
  status: TaskStatus;
  priority: 'Low' | 'Medium' | 'High';
  budgetedCost: number;
}

export interface Festival {
  id: string;
  refId: string;
  templeId: string;
  name: string;
  date: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  programme: string;
  responsibleStaff: string;
  budget: number;
  actualExpense: number;
  primaryTask: string;
  tasks: FestivalTask[];
  status: FestivalStatus;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SupplyCategory =
  | 'Pooja Materials'
  | 'Flowers & Garlands'
  | 'Prasadam Ingredients'
  | 'Oil & Ghee'
  | 'Lighting & Decor'
  | 'Sound & Tent'
  | 'Cleaning & Utility'
  | 'Maintenance';

export type SupplyPaymentStatus =
  | 'Draft'
  | 'Pending'
  | 'Partial'
  | 'Paid'
  | 'Voided';

export interface SupplyMovement {
  id: string;
  supplyId: string;
  date: string;
  type: 'Receipt' | 'Issue' | 'Adjustment' | 'Return';
  quantity: number;
  unitCost: number;
  reference: string;
  note: string;
  actor: string;
}

export interface SupplyItem {
  id: string;
  refId: string;
  templeId: string;
  item: string;
  unit: string;
  stock: number;
  reorderLevel: number;
  issuedQty: number;
  unitRate: number;
  supplier: string;
  expenseLabel: string;
  expenseAmount: number;
  paidAmount: number;
  category: SupplyCategory;
  paymentStatus: SupplyPaymentStatus;
  linkedFestivalId?: string;
  lastMovementDate: string;
  status: 'Active' | 'Low Stock' | 'Out of Stock' | 'Settled';
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: RoleKey;
  module: ModuleKey;
  entityType: string;
  entityId: string;
  entityRef: string;
  action: string;
  summary: string;
}

export interface AppSettings {
  trustName: string;
  trustSubtitle: string;
  regNumberDemo: string;
  primaryEmail: string;
  primaryPhone: string;
  address: string;
  website: string;
  currencySymbol: string;
  dateFormat: 'dd/MM/yyyy' | 'dd MMM yyyy' | 'yyyy-MM-dd';
  taxEnabled: boolean;
  taxLabel: string;
  taxRatePercent: number;
  refPrefixes: {
    service: string;
    booking: string;
    donation: string;
    receipt: string;
    schedule: string;
    festival: string;
    supply: string;
  };
  operatingHours: string;
  weeklyHolidayNote: string;
  lowStockAlertEnabled: boolean;
  conflictWarningEnabled: boolean;
  theme: 'light' | 'dark';
  language: 'en' | 'ta-en';
  selectedBranchId: string; // 'all' or branch id
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success';
  module: ModuleKey;
  targetPath: string;
  timestamp: string;
  read: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

export interface TempleConnectState {
  schemaVersion: number;
  activeRole: RoleKey;
  activeBranchFilter: string;
  settings: AppSettings;
  branches: TempleBranch[];
  services: ServiceItem[];
  bookings: Booking[];
  donations: Donation[];
  staff: StaffMember[];
  schedules: StaffSchedule[];
  festivals: Festival[];
  supplies: SupplyItem[];
  supplyMovements: SupplyMovement[];
  activityLog: ActivityLogEntry[];
  notifications: AppNotification[];
}
