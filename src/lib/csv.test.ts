import { describe, expect, it } from 'vitest';
import { importOrders, importProducts, mapStatus, parseCsv, toIsoDate, ORDER_TEMPLATE, PRODUCT_TEMPLATE } from './csv';

describe('parseCsv', () => {
  it('handles quotes, commas, doubled quotes and CRLF', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']]);
  });
});

describe('importProducts', () => {
  it('reads our template', () => {
    const r = importProducts(PRODUCT_TEMPLATE);
    expect(r.rows).toEqual([{ sku: 'EB-001', name: 'Wireless Earbuds Black', price: 2499, stock: 35, cost: 1200, category: 'Audio', imageCount: 6 }]);
  });
  it('accepts other header names and price formats', () => {
    const r = importProducts('Seller SKU,Product Name,Special Price,Quantity\nA1,"Mug, white","Rs. 1,250",4\n,skip me,1,1\n');
    expect(r.rows[0]).toMatchObject({ sku: 'A1', name: 'Mug, white', price: 1250, stock: 4 });
    expect(r.skipped).toBe(1);
  });
  it('reports missing columns', () => {
    expect(importProducts('name\nx\n').missingColumns).toEqual(['sku', 'price', 'stock']);
  });
});

describe('importOrders', () => {
  it('reads our template', () => {
    expect(importOrders(ORDER_TEMPLATE).rows[0]).toEqual({ orderId: '100001', date: '2026-12-26', sku: 'EB-001', name: 'Wireless Earbuds Black', qty: 1, unitPrice: 2499, status: 'delivered' });
  });
  it('maps dates and statuses from other layouts', () => {
    const r = importOrders('Order Number,Created at,Seller SKU,Paid Price,Order Item Status\n9,26/12/2026 10:00,A1,500,Canceled\n');
    expect(r.rows[0]).toMatchObject({ orderId: '9', date: '2026-12-26', qty: 1, unitPrice: 500, status: 'cancelled' });
  });
});

describe('helpers', () => {
  it('maps statuses', () => {
    expect(mapStatus('ready_to_ship')).toBe('shipped');
    expect(mapStatus('Failed delivery')).toBe('returned');
    expect(mapStatus('unpaid')).toBe('pending');
  });
  it('reads dates', () => {
    expect(toIsoDate('2026-1-5')).toBe('2026-01-05');
    expect(toIsoDate('5-1-2026')).toBe('2026-01-05');
    expect(toIsoDate('nonsense')).toBe('');
  });
});
