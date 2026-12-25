import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';
import { ModuleKey, PermissionAction, RoleKey } from '../types';
import { PERMISSIONS } from './constants';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDisplayDate(
  isoOrDate: string | undefined,
  pattern: 'dd/MM/yyyy' | 'dd MMM yyyy' | 'yyyy-MM-dd' = 'dd MMM yyyy'
): string {
  if (!isoOrDate) return '—';
  const parsed = parseISO(isoOrDate);
  if (!isValid(parsed)) {
    const fallback = new Date(isoOrDate);
    if (!isValid(fallback)) return isoOrDate;
    return format(fallback, pattern);
  }
  return format(parsed, pattern);
}

export function formatDisplayDateTime(
  iso: string | undefined,
  datePattern: 'dd/MM/yyyy' | 'dd MMM yyyy' | 'yyyy-MM-dd' = 'dd MMM yyyy'
): string {
  if (!iso) return '—';
  const parsed = parseISO(iso);
  if (!isValid(parsed)) return iso;
  return `${format(parsed, datePattern)}, ${format(parsed, 'hh:mm a')}`;
}

export function formatTimeOnly(iso: string | undefined): string {
  if (!iso) return '—';
  const parsed = parseISO(iso);
  if (!isValid(parsed)) return iso;
  return format(parsed, 'hh:mm a');
}

export function toInputDateTime(iso: string): string {
  const d = parseISO(iso);
  if (!isValid(d)) return '';
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

export function canPerform(
  role: RoleKey,
  module: ModuleKey,
  action: PermissionAction
): boolean {
  const allowed = PERMISSIONS[role]?.[module] ?? [];
  return allowed.includes(action);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ts = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${ts}${rand}`;
}

export function nextRefId(prefix: string, existingRefs: string[]): string {
  const year = new Date().getFullYear();
  const fullPrefix = `${prefix}-${year}-`;
  let maxNum = 0;
  for (const ref of existingRefs) {
    if (ref.startsWith(fullPrefix)) {
      const n = parseInt(ref.slice(fullPrefix.length), 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `${fullPrefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export function isValidIndianPhone(value: string): boolean {
  const cleaned = value.replace(/[\s\-()]/g, '');
  return /^(\+91)?[6-9]\d{9}$/.test(cleaned) || /^\d{3,5}\d{6,8}$/.test(cleaned);
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isValidContact(value: string): boolean {
  if (!value.trim()) return false;
  return isValidIndianPhone(value) || isValidEmail(value);
}

export function timeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a0 = new Date(startA).getTime();
  const a1 = new Date(endA).getTime();
  const b0 = new Date(startB).getTime();
  const b1 = new Date(endB).getTime();
  if ([a0, a1, b0, b1].some((t) => Number.isNaN(t))) return false;
  return a0 < b1 && b0 < a1;
}

export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Confirmed':
    case 'Issued':
    case 'Completed':
    case 'Paid':
    case 'Settled':
    case 'Active':
    case 'Done':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60';
    case 'In Progress':
    case 'Scheduled':
    case 'Partial':
    case 'Review':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60';
    case 'Requested':
    case 'Planned':
    case 'Pending':
    case 'Draft':
    case 'To Do':
    case 'Low Stock':
      return 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60';
    case 'Cancelled':
    case 'Voided':
    case 'Out of Stock':
    case 'On Leave':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700';
  }
}
