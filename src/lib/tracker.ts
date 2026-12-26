import type { OrderLine, Product } from './types';

/** Orders that count as sales. Cancelled and returned lines do not. */
export const isSale = (o: OrderLine) => o.status !== 'cancelled' && o.status !== 'returned';

function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Lines whose date falls in the `days` days ending on `today` (inclusive). */
export function inWindow(orders: OrderLine[], days: number, today: string): OrderLine[] {
  const from = addDays(today, -(days - 1));
  return orders.filter((o) => o.date >= from && o.date <= today);
}

export interface DayPoint {
  date: string;
  revenue: number;
  units: number;
}

export function salesByDay(orders: OrderLine[], days: number, today: string): DayPoint[] {
  const points: DayPoint[] = [];
  const index = new Map<string, DayPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const p = { date: addDays(today, -i), revenue: 0, units: 0 };
    points.push(p);
    index.set(p.date, p);
  }
  for (const o of orders) {
    const p = index.get(o.date);
    if (p && isSale(o)) {
      p.revenue += o.qty * o.unitPrice;
      p.units += o.qty;
    }
  }
  return points;
}

export interface SalesSummary {
  revenue: number;
  units: number;
  orders: number;
  avgOrderValue: number;
  cancelRatePct: number;
  returnRatePct: number;
}

export function summarise(orders: OrderLine[], days: number, today: string): SalesSummary {
  const lines = inWindow(orders, days, today);
  const sales = lines.filter(isSale);
  const revenue = sales.reduce((s, o) => s + o.qty * o.unitPrice, 0);
  const units = sales.reduce((s, o) => s + o.qty, 0);
  const orderIds = new Set(sales.map((o) => o.orderId));
  const allIds = new Set(lines.map((o) => o.orderId));
  const idsWith = (status: OrderLine['status']) => new Set(lines.filter((o) => o.status === status).map((o) => o.orderId)).size;
  const pct = (n: number) => (allIds.size ? Math.round((n / allIds.size) * 1000) / 10 : 0);
  return {
    revenue,
    units,
    orders: orderIds.size,
    avgOrderValue: orderIds.size ? Math.round(revenue / orderIds.size) : 0,
    cancelRatePct: pct(idsWith('cancelled')),
    returnRatePct: pct(idsWith('returned')),
  };
}

export type StockStatus = 'out' | 'reorder' | 'ok' | 'no-sales';

export interface ProductStat {
  product: Product;
  unitsSold: number;
  revenue: number;
  avgDailyUnits: number;
  /** Days until stock runs out at the current pace. Infinity when nothing sells. */
  daysOfStock: number;
  status: StockStatus;
  /** Units to order now to cover lead time plus cover days. */
  suggestedReorder: number;
}

export interface StockSettings {
  /** Days a new delivery from the supplier takes. */
  leadTimeDays: number;
  /** Days of stock to hold after a delivery arrives. */
  coverDays: number;
}

export function productStats(
  products: Product[],
  orders: OrderLine[],
  days: number,
  today: string,
  settings: StockSettings,
): ProductStat[] {
  const lines = inWindow(orders, days, today).filter(isSale);
  return products
    .map((product) => {
      const mine = lines.filter((o) => o.sku === product.sku);
      const unitsSold = mine.reduce((s, o) => s + o.qty, 0);
      const revenue = mine.reduce((s, o) => s + o.qty * o.unitPrice, 0);
      const avgDailyUnits = unitsSold / days;
      const daysOfStock = avgDailyUnits > 0 ? product.stock / avgDailyUnits : Infinity;
      let status: StockStatus = 'ok';
      if (product.stock <= 0) status = 'out';
      else if (avgDailyUnits === 0) status = 'no-sales';
      else if (daysOfStock <= settings.leadTimeDays) status = 'reorder';
      const need = avgDailyUnits * (settings.leadTimeDays + settings.coverDays) - product.stock;
      return {
        product,
        unitsSold,
        revenue,
        avgDailyUnits: Math.round(avgDailyUnits * 100) / 100,
        daysOfStock: Number.isFinite(daysOfStock) ? Math.round(daysOfStock * 10) / 10 : Infinity,
        status,
        suggestedReorder: Math.max(0, Math.ceil(need)),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
}
