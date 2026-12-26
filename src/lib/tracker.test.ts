import { describe, expect, it } from 'vitest';
import { productStats, salesByDay, summarise } from './tracker';
import type { OrderLine, Product } from './types';

const today = '2026-12-26';
const line = (orderId: string, date: string, sku: string, qty: number, unitPrice: number, status: OrderLine['status'] = 'delivered'): OrderLine => ({
  orderId, date, sku, name: sku, qty, unitPrice, status,
});
const orders: OrderLine[] = [
  line('1', '2026-12-26', 'A', 2, 100),
  line('1', '2026-12-26', 'B', 1, 500),
  line('2', '2026-12-25', 'A', 1, 100, 'cancelled'),
  line('3', '2026-12-20', 'A', 4, 100, 'returned'),
  line('4', '2026-12-20', 'A', 4, 100),
  line('5', '2026-11-01', 'A', 50, 100), // outside a 7-day window
];
const products: Product[] = [
  { sku: 'A', name: 'A', price: 100, stock: 3 },
  { sku: 'B', name: 'B', price: 500, stock: 40 },
  { sku: 'C', name: 'C', price: 50, stock: 10 },
  { sku: 'D', name: 'D', price: 50, stock: 0 },
];

describe('salesByDay', () => {
  it('fills every day and skips cancelled and returned lines', () => {
    const days = salesByDay(orders, 7, today);
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe('2026-12-20');
    expect(days[6]).toEqual({ date: today, revenue: 700, units: 3 });
    expect(days[0]).toEqual({ date: '2026-12-20', revenue: 400, units: 4 });
    expect(days[5].revenue).toBe(0);
  });
});

describe('summarise', () => {
  it('counts orders and rates inside the window', () => {
    const s = summarise(orders, 7, today);
    expect(s.revenue).toBe(1100);
    expect(s.units).toBe(7);
    expect(s.orders).toBe(2);
    expect(s.avgOrderValue).toBe(550);
    expect(s.cancelRatePct).toBe(25);
    expect(s.returnRatePct).toBe(25);
  });
});

describe('productStats', () => {
  const stats = productStats(products, orders, 7, today, { leadTimeDays: 7, coverDays: 14 });
  const bySku = Object.fromEntries(stats.map((s) => [s.product.sku, s]));
  it('flags low stock for reorder with a suggested quantity', () => {
    expect(bySku.A.unitsSold).toBe(6);
    expect(bySku.A.daysOfStock).toBe(3.5);
    expect(bySku.A.status).toBe('reorder');
    expect(bySku.A.suggestedReorder).toBe(15); // 6/7*21 = 18 - 3
  });
  it('marks healthy, unsold and empty products', () => {
    expect(bySku.B.status).toBe('ok');
    expect(bySku.C.status).toBe('no-sales');
    expect(bySku.C.daysOfStock).toBe(Infinity);
    expect(bySku.D.status).toBe('out');
  });
  it('sorts by revenue', () => {
    expect(stats[0].product.sku).toBe('A');
  });
});
