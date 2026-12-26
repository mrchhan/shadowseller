import type { OrderLine, OrderStatus, Product, StoreData } from '../lib/types';
import { darazCall, type DarazConfig } from './daraz';

/* Shapes of the parts of Daraz answers we read. Fields we don't use are left out. */
interface DarazSku {
  SellerSku?: string;
  price?: number | string;
  special_price?: number | string;
  quantity?: number | string;
  sellableStock?: number | string;
  Images?: string[];
}
interface DarazProduct {
  item_id?: number | string;
  primary_category?: number | string;
  attributes?: { name?: string };
  skus?: DarazSku[];
}
interface DarazOrder {
  order_id: number | string;
  created_at?: string;
}
interface DarazOrderItem {
  order_id: number | string;
  order_item_id?: number | string;
  sku?: string;
  name?: string;
  paid_price?: number | string;
  item_price?: number | string;
  status?: string;
  created_at?: string;
}

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

export function normaliseProducts(list: DarazProduct[]): Product[] {
  const out: Product[] = [];
  for (const p of list) {
    for (const s of p.skus ?? []) {
      const special = n(s.special_price);
      out.push({
        sku: s.SellerSku ?? String(p.item_id ?? ''),
        name: p.attributes?.name ?? s.SellerSku ?? 'Product',
        price: special > 0 ? special : n(s.price),
        stock: n(s.sellableStock ?? s.quantity),
        category: p.primary_category !== undefined ? String(p.primary_category) : undefined,
        imageCount: (s.Images ?? []).filter(Boolean).length,
      });
    }
  }
  return out;
}

export function mapDarazStatus(s: string | undefined): OrderStatus {
  const v = (s ?? '').toLowerCase();
  if (v.includes('cancel')) return 'cancelled';
  if (v.includes('return') || v.includes('failed')) return 'returned';
  if (v.includes('delivered')) return 'delivered';
  if (v.includes('shipped') || v.includes('ready_to_ship') || v.includes('packed')) return 'shipped';
  return 'pending';
}

/** Each Daraz order item is one unit. */
export function normaliseItems(items: DarazOrderItem[]): OrderLine[] {
  return items.map((i) => ({
    orderId: String(i.order_id),
    date: (i.created_at ?? '').slice(0, 10),
    sku: i.sku ?? '',
    name: i.name ?? i.sku ?? 'Item',
    qty: 1,
    unitPrice: n(i.paid_price ?? i.item_price),
    status: mapDarazStatus(i.status),
  }));
}

const MAX_PRODUCTS = 500;
const MAX_ORDERS = 1000;

export async function syncStore(cfg: DarazConfig, accessToken: string, account: string, now = new Date()): Promise<StoreData> {
  // Products, 50 a page.
  const products: DarazProduct[] = [];
  for (let offset = 0; offset < MAX_PRODUCTS; offset += 50) {
    const r = await darazCall<{ data?: { products?: DarazProduct[] } }>(cfg, '/products/get', { filter: 'all', offset, limit: 50 }, accessToken);
    const page = r.data?.products ?? [];
    products.push(...page);
    if (page.length < 50) break;
  }

  // Orders from the last 60 days, 100 a page.
  const after = new Date(now.getTime() - 60 * 86400_000).toISOString().replace(/\.\d{3}Z$/, '+00:00');
  const orders: DarazOrder[] = [];
  for (let offset = 0; offset < MAX_ORDERS; offset += 100) {
    const r = await darazCall<{ data?: { orders?: DarazOrder[] } }>(cfg, '/orders/get', { created_after: after, offset, limit: 100, sort_direction: 'DESC' }, accessToken);
    const page = r.data?.orders ?? [];
    orders.push(...page);
    if (page.length < 100) break;
  }

  // Items for those orders, 50 orders a call.
  const items: DarazOrderItem[] = [];
  for (let i = 0; i < orders.length; i += 50) {
    const ids = orders.slice(i, i + 50).map((o) => Number(o.order_id));
    const r = await darazCall<{ data?: { order_items?: DarazOrderItem[] }[] }>(cfg, '/orders/items/get', { order_ids: JSON.stringify(ids) }, accessToken);
    for (const o of r.data ?? []) items.push(...(o.order_items ?? []));
  }

  return {
    source: 'daraz',
    storeName: account,
    products: normaliseProducts(products),
    orders: normaliseItems(items),
    readAt: now.toISOString(),
  };
}
