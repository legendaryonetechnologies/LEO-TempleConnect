import { Booking, ServiceItem, StaffSchedule, SupplyItem } from '../types';
import { roundCurrency, timeRangesOverlap } from './utils';

export interface BookingAmountResult {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  totalPayable: number;
  outstanding: number;
}

export function calculateBookingTotals(params: {
  unitRate: number;
  participants: number;
  discount?: number;
  taxEnabled: boolean;
  taxRatePercent: number;
  paidAmount?: number;
}): BookingAmountResult {
  const safeRate = Math.max(0, Number(params.unitRate) || 0);
  const safeQty = Math.max(1, Math.floor(Number(params.participants) || 1));
  const subtotal = roundCurrency(safeRate * safeQty);
  const rawDiscount = Math.max(0, Number(params.discount) || 0);
  const discount = roundCurrency(Math.min(rawDiscount, subtotal));
  const taxableAmount = roundCurrency(Math.max(0, subtotal - discount));
  const taxRate = params.taxEnabled ? Math.max(0, Number(params.taxRatePercent) || 0) : 0;
  const taxAmount = roundCurrency((taxableAmount * taxRate) / 100);
  const totalPayable = roundCurrency(taxableAmount + taxAmount);
  const paid = Math.max(0, Number(params.paidAmount) || 0);
  const outstanding = roundCurrency(Math.max(0, totalPayable - paid));

  return {
    subtotal,
    discount,
    taxableAmount,
    taxAmount,
    totalPayable,
    outstanding,
  };
}

export interface SlotCapacityCheck {
  capacity: number;
  bookedCount: number;
  remaining: number;
  exceeded: boolean;
}

export function checkSlotCapacity(params: {
  service: ServiceItem | undefined;
  scheduledAt: string;
  participants: number;
  bookings: Booking[];
  excludeBookingId?: string;
}): SlotCapacityCheck {
  const capacity = params.service?.slotCapacity ?? 0;
  const targetDay = params.scheduledAt.slice(0, 10);
  const targetHour = params.scheduledAt.slice(11, 13);

  const bookedCount = params.bookings
    .filter((b) => {
      if (b.archived) return false;
      if (b.status === 'Cancelled') return false;
      if (params.excludeBookingId && b.id === params.excludeBookingId) return false;
      if (!params.service || b.serviceId !== params.service.id) return false;
      return b.scheduledAt.slice(0, 10) === targetDay && b.scheduledAt.slice(11, 13) === targetHour;
    })
    .reduce((sum, b) => sum + (Number(b.participants) || 0), 0);

  const remaining = Math.max(0, capacity - bookedCount);
  const exceeded = params.participants > remaining;

  return { capacity, bookedCount, remaining, exceeded };
}

export function findScheduleConflicts(params: {
  staffId: string;
  startAt: string;
  endAt: string;
  schedules: StaffSchedule[];
  excludeScheduleId?: string;
}): StaffSchedule[] {
  return params.schedules.filter((s) => {
    if (s.archived) return false;
    if (s.status === 'Cancelled') return false;
    if (params.excludeScheduleId && s.id === params.excludeScheduleId) return false;
    if (s.staffId !== params.staffId) return false;
    return timeRangesOverlap(params.startAt, params.endAt, s.startAt, s.endAt);
  });
}

export function computeSupplyStatus(item: Pick<SupplyItem, 'stock' | 'reorderLevel' | 'paymentStatus'>): SupplyItem['status'] {
  if (item.stock <= 0) return 'Out of Stock';
  if (item.stock <= item.reorderLevel) return 'Low Stock';
  if (item.paymentStatus === 'Paid') return 'Settled';
  return 'Active';
}
