import type { OrderLine, Product, StoreData } from '../lib/types';

/** Made-up store used until a seller imports files or connects Daraz. */
const PRODUCTS: (Product & { perDay: number })[] = [
  { sku: 'EB-001', name: 'Wireless Earbuds Bluetooth 5.3, Black', price: 2499, cost: 1200, stock: 14, category: 'Audio', imageCount: 6, perDay: 2.2 },
  { sku: 'PB-010', name: 'Power Bank 10000mAh Fast Charging, White', price: 3299, cost: 1900, stock: 60, category: 'Mobile accessories', imageCount: 5, perDay: 1.4 },
  { sku: 'SW-220', name: 'Smart Watch Fitness Tracker, Black', price: 4999, cost: 2800, stock: 9, category: 'Wearables', imageCount: 4, perDay: 0.9 },
  { sku: 'CB-USC', name: 'USB-C Cable 1m Braided', price: 449, cost: 150, stock: 220, category: 'Mobile accessories', imageCount: 3, perDay: 4.5 },
  { sku: 'PH-CASE', name: 'Phone Case Clear Silicone', price: 599, cost: 180, stock: 0, category: 'Mobile accessories', imageCount: 2, perDay: 2.0 },
  { sku: 'LL-RGB', name: 'LED Strip Light 5m RGB with Remote', price: 1899, cost: 950, stock: 41, category: 'Home lighting', imageCount: 6, perDay: 1.1 },
  { sku: 'MS-WL', name: 'Wireless Mouse Silent, Grey', price: 1299, cost: 620, stock: 75, category: 'Computer accessories', imageCount: 5, perDay: 0.8 },
  { sku: 'KB-MINI', name: 'Mini Keyboard Bluetooth', price: 2199, cost: 1350, stock: 30, category: 'Computer accessories', imageCount: 3, perDay: 0.0 },
  { sku: 'TS-STD', name: 'Phone Tripod Stand 1.6m', price: 1699, cost: 800, stock: 18, category: 'Camera accessories', imageCount: 4, perDay: 0.7 },
  { sku: 'HB-4P', name: 'USB Hub 4 Port 3.0', price: 999, cost: 430, stock: 52, category: 'Computer accessories', imageCount: 4, perDay: 0.6 },
];

/** Small fixed random generator so the example looks the same every time. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function isoDaysAgo(today: Date, n: number): string {
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

export function exampleStore(today = new Date()): StoreData {
  const rand = rng(42);
  const orders: OrderLine[] = [];
  let id = 300001;
  for (let ago = 59; ago >= 0; ago--) {
    const weekendBoost = [5, 6].includes(new Date(isoDaysAgo(today, ago)).getUTCDay()) ? 1.3 : 1;
    for (const p of PRODUCTS) {
      const expected = p.perDay * weekendBoost * (ago < 14 ? 1.15 : 1);
      let units = Math.floor(expected);
      if (rand() < expected - units) units++;
      for (let u = 0; u < units; u++) {
        const r = rand();
        const status: OrderLine['status'] = ago < 2 ? (r < 0.5 ? 'pending' : 'shipped') : r < 0.05 ? 'cancelled' : r < 0.09 ? 'returned' : 'delivered';
        orders.push({ orderId: String(id++), date: isoDaysAgo(today, ago), sku: p.sku, name: p.name, qty: rand() < 0.1 ? 2 : 1, unitPrice: p.price, status });
      }
    }
  }
  return {
    source: 'example',
    storeName: 'Example store',
    products: PRODUCTS.map(({ perDay: _perDay, ...p }) => p),
    orders,
    readAt: today.toISOString(),
  };
}
