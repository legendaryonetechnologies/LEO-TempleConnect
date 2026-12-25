import { PermissionsMatrix, RoleKey, RoleMeta } from '../types';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'leo_templeconnect_state_v1';

export const BRAND = {
  company: 'Legendary One',
  product: 'LEO TempleConnect',
  logoUrl: 'https://www.legendaryone.in/logo.png',
  website: 'https://www.legendaryone.in',
  tagline: 'Where Innovation Meets Excellence',
  poweredBy: 'Powered by Legendary One',
};

export const ROLES: RoleMeta[] = [
  {
    key: 'administrator',
    label: 'Administrator',
    shortLabel: 'Admin',
    description: 'Full access to temple directory, operations, accounts, reports, and settings (demo).',
    defaultUser: 'S. Subramanian',
    email: 'admin@templeconnect.demo',
  },
  {
    key: 'booking_clerk',
    label: 'Booking Clerk',
    shortLabel: 'Clerk',
    description: 'Manages devotee bookings, counter receipts, and views service timetable.',
    defaultUser: 'K. Mahalakshmi',
    email: 'bookings@templeconnect.demo',
  },
  {
    key: 'priest_coordinator',
    label: 'Priest Coordinator',
    shortLabel: 'Priest Coord.',
    description: 'Coordinates priest schedules, service slots, conflict checks, and festival rituals.',
    defaultUser: 'R. Venkataraman',
    email: 'priests@templeconnect.demo',
  },
  {
    key: 'volunteer_lead',
    label: 'Volunteer Lead',
    shortLabel: 'Volunteer Lead',
    description: 'Leads volunteer rosters, festival tasks, and crowd/prasadam support.',
    defaultUser: 'P. Karthikeyan',
    email: 'volunteers@templeconnect.demo',
  },
  {
    key: 'accounts_user',
    label: 'Accounts User',
    shortLabel: 'Accounts',
    description: 'Handles donation ledger, receipts, supplies, expenses, and financial reports.',
    defaultUser: 'V. Narayanan',
    email: 'accounts@templeconnect.demo',
  },
];

export const ROLE_MAP: Record<RoleKey, RoleMeta> = ROLES.reduce((acc, r) => {
  acc[r.key] = r;
  return acc;
}, {} as Record<RoleKey, RoleMeta>);

export const PERMISSIONS: PermissionsMatrix = {
  administrator: {
    dashboard: ['view', 'export'],
    services: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    bookings: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    donations: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    schedules: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    festivals: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    supplies: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    reports: ['view', 'export'],
    settings: ['view', 'edit', 'export'],
  },
  booking_clerk: {
    dashboard: ['view'],
    services: ['view'],
    bookings: ['view', 'create', 'edit', 'approve', 'export'],
    donations: ['view', 'create', 'export'],
    schedules: ['view'],
    festivals: ['view'],
    supplies: ['view'],
    reports: ['view'],
    settings: ['view'],
  },
  priest_coordinator: {
    dashboard: ['view'],
    services: ['view', 'create', 'edit'],
    bookings: ['view', 'edit'],
    donations: ['view'],
    schedules: ['view', 'create', 'edit', 'approve', 'export'],
    festivals: ['view', 'create', 'edit'],
    supplies: ['view', 'create'],
    reports: ['view'],
    settings: ['view'],
  },
  volunteer_lead: {
    dashboard: ['view'],
    services: ['view'],
    bookings: ['view'],
    donations: ['view'],
    schedules: ['view', 'create', 'edit'],
    festivals: ['view', 'create', 'edit', 'approve'],
    supplies: ['view', 'edit'],
    reports: ['view'],
    settings: ['view'],
  },
  accounts_user: {
    dashboard: ['view', 'export'],
    services: ['view'],
    bookings: ['view', 'export'],
    donations: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    schedules: ['view'],
    festivals: ['view'],
    supplies: ['view', 'create', 'edit', 'approve', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
};

export const SERVICE_CATEGORIES = [
  'Archana',
  'Abhishekam',
  'Homam',
  'Darshan',
  'Prasadam',
  'Special Seva',
] as const;

export const BOOKING_STATUSES = [
  'Requested',
  'Confirmed',
  'In Progress',
  'Completed',
  'Cancelled',
] as const;

export const DONATION_PURPOSES = [
  'Annadanam',
  'Temple Maintenance',
  'Festival Fund',
  'Archana & Seva',
  'Veda Patashala',
  'Go Samrakshana',
  'General Hundi',
] as const;

export const PAYMENT_METHODS = [
  'Cash (Counter)',
  'UPI (Demo)',
  'Bank Transfer (Demo)',
  'Cheque (Demo)',
  'Card (Demo)',
] as const;

export const STAFF_ROLES = [
  'Chief Priest',
  'Priest',
  'Assistant Priest',
  'Volunteer Lead',
  'Volunteer',
  'Musician / Nadaswaram',
  'Prasadam Cook',
] as const;

export const SCHEDULE_STATUSES = [
  'Scheduled',
  'Confirmed',
  'Completed',
  'On Leave',
  'Cancelled',
] as const;

export const FESTIVAL_STATUSES = [
  'Planned',
  'In Progress',
  'Completed',
  'Cancelled',
] as const;

export const TASK_STATUSES = ['To Do', 'In Progress', 'Review', 'Done'] as const;

export const SUPPLY_CATEGORIES = [
  'Pooja Materials',
  'Flowers & Garlands',
  'Prasadam Ingredients',
  'Oil & Ghee',
  'Lighting & Decor',
  'Sound & Tent',
  'Cleaning & Utility',
  'Maintenance',
] as const;

export const SUPPLY_PAYMENT_STATUSES = [
  'Draft',
  'Pending',
  'Partial',
  'Paid',
  'Voided',
] as const;

export const BOOKING_TRANSITIONS: Record<string, string[]> = {
  Requested: ['Confirmed', 'Cancelled'],
  Confirmed: ['In Progress', 'Completed', 'Cancelled'],
  'In Progress': ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

export const DONATION_TRANSITIONS: Record<string, string[]> = {
  Draft: ['Issued', 'Voided'],
  Issued: ['Voided'],
  Voided: [],
};

export const FESTIVAL_TRANSITIONS: Record<string, string[]> = {
  Planned: ['In Progress', 'Completed', 'Cancelled'],
  'In Progress': ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: ['Planned'],
};
