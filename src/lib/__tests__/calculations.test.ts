import { describe, it, expect } from 'vitest';
import {
  calculateBookingTotals,
  checkSlotCapacity,
  computeSupplyStatus,
  findScheduleConflicts,
} from '../calculations';
import { Booking, ServiceItem, StaffSchedule } from '../../types';

describe('LEO TempleConnect core calculations', () => {
  it('calculates booking totals accurately with discount and demo levy', () => {
    const res = calculateBookingTotals({
      unitRate: 750,
      participants: 4,
      discount: 200,
      taxEnabled: true,
      taxRatePercent: 5,
      paidAmount: 1000,
    });
    expect(res.subtotal).toBe(3000);
    expect(res.discount).toBe(200);
    expect(res.taxableAmount).toBe(2800);
    expect(res.taxAmount).toBe(140);
    expect(res.totalPayable).toBe(2940);
    expect(res.outstanding).toBe(1940);
  });

  it('caps discount at subtotal so total is never negative', () => {
    const res = calculateBookingTotals({
      unitRate: 500,
      participants: 1,
      discount: 900,
      taxEnabled: false,
      taxRatePercent: 0,
    });
    expect(res.discount).toBe(500);
    expect(res.totalPayable).toBe(0);
  });

  it('detects slot capacity overflow excluding cancelled bookings', () => {
    const service: ServiceItem = {
      id: 's1',
      refId: 'SRV-2026-0001',
      templeId: 'br-mylapore',
      name: 'Ganapathi Homam',
      category: 'Homam',
      description: 'Test',
      timing: '09:00 AM – 10:30 AM',
      durationMinutes: 90,
      slotCapacity: 6,
      suggestedAmount: 2500,
      active: true,
      archived: false,
      createdAt: '',
      updatedAt: '',
    };

    const existing: Booking[] = [
      {
        id: 'b1',
        refId: 'BKG-2026-0001',
        templeId: 'br-mylapore',
        devoteeAlias: 'Devotee A',
        contact: '+91 98400 00001',
        serviceId: 's1',
        serviceNameSnapshot: 'Ganapathi Homam',
        scheduledAt: '2026-12-26T09:00:00.000Z',
        endAt: '2026-12-26T10:30:00.000Z',
        participants: 4,
        unitRateSnapshot: 2500,
        amount: 10000,
        discount: 0,
        taxAmount: 0,
        totalPayable: 10000,
        paidAmount: 10000,
        paymentStatus: 'Paid',
        assignedStaffIds: [],
        status: 'Confirmed',
        notes: '',
        archived: false,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'b2',
        refId: 'BKG-2026-0002',
        templeId: 'br-mylapore',
        devoteeAlias: 'Cancelled Devotee',
        contact: '+91 98400 00002',
        serviceId: 's1',
        serviceNameSnapshot: 'Ganapathi Homam',
        scheduledAt: '2026-12-26T09:00:00.000Z',
        endAt: '2026-12-26T10:30:00.000Z',
        participants: 5,
        unitRateSnapshot: 2500,
        amount: 12500,
        discount: 0,
        taxAmount: 0,
        totalPayable: 12500,
        paidAmount: 0,
        paymentStatus: 'Refunded',
        assignedStaffIds: [],
        status: 'Cancelled',
        notes: '',
        archived: false,
        createdAt: '',
        updatedAt: '',
      },
    ];

    const okCheck = checkSlotCapacity({
      service,
      scheduledAt: '2026-12-26T09:00:00.000Z',
      participants: 2,
      bookings: existing,
    });
    expect(okCheck.bookedCount).toBe(4);
    expect(okCheck.remaining).toBe(2);
    expect(okCheck.exceeded).toBe(false);

    const failCheck = checkSlotCapacity({
      service,
      scheduledAt: '2026-12-26T09:00:00.000Z',
      participants: 3,
      bookings: existing,
    });
    expect(failCheck.exceeded).toBe(true);
  });

  it('detects overlapping priest schedule conflicts', () => {
    const schedules: StaffSchedule[] = [
      {
        id: 'sc1',
        refId: 'SCH-2026-0001',
        templeId: 'br-mylapore',
        staffId: 'stf-01',
        personAlias: 'Chief Priest',
        role: 'Chief Priest',
        availability: 'Morning',
        assignment: 'Abhishekam',
        startAt: '2026-12-26T07:30:00.000Z',
        endAt: '2026-12-26T08:30:00.000Z',
        status: 'Confirmed',
        notes: '',
        archived: false,
        createdAt: '',
        updatedAt: '',
      },
    ];

    const conflicts = findScheduleConflicts({
      staffId: 'stf-01',
      startAt: '2026-12-26T08:00:00.000Z',
      endAt: '2026-12-26T09:00:00.000Z',
      schedules,
    });
    expect(conflicts.length).toBe(1);

    const noConflicts = findScheduleConflicts({
      staffId: 'stf-01',
      startAt: '2026-12-26T08:30:00.000Z',
      endAt: '2026-12-26T09:30:00.000Z',
      schedules,
    });
    expect(noConflicts.length).toBe(0);
  });

  it('computes supply statuses properly', () => {
    expect(computeSupplyStatus({ stock: 0, reorderLevel: 10, paymentStatus: 'Pending' })).toBe('Out of Stock');
    expect(computeSupplyStatus({ stock: 5, reorderLevel: 10, paymentStatus: 'Paid' })).toBe('Low Stock');
    expect(computeSupplyStatus({ stock: 20, reorderLevel: 10, paymentStatus: 'Paid' })).toBe('Settled');
    expect(computeSupplyStatus({ stock: 20, reorderLevel: 10, paymentStatus: 'Pending' })).toBe('Active');
  });
});
